"""Generate router — /api/generate/web and /api/generate/docs"""
from __future__ import annotations

import json
import math
from typing import Optional

import httpx
from cuid2 import cuid_wrapper
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from core.auth import require_teacher_or_admin
from core.database import get_db
from models.models import AIUpdate, AIUpdateStatus, Mock, Notification, Question, SourceMode, User
from schemas.schemas import GenerateDocsIn, GenerateOut, GenerateWebIn
from services.ai_service import generate_from_document, generate_from_web
from services.exam_catalog import EXAM_CATALOG
from services.rag_service import embed_and_store_document, retrieve_relevant_chunks
from services.prompt_service import build_document_prompt

router = APIRouter(prefix="/api/generate", tags=["generate"])
cuid = cuid_wrapper()


# ─── Web Search Generation ────────────────────────────────────────────────────

@router.post("/web", response_model=GenerateOut, status_code=status.HTTP_201_CREATED)
async def generate_web(
    body    : GenerateWebIn,
    user    : User          = Depends(require_teacher_or_admin),
    db      : AsyncSession  = Depends(get_db),
):
    exam = EXAM_CATALOG.get(body.exam_type)
    if not exam:
        raise HTTPException(status_code=400, detail="Unknown exam type")

    # Load accepted AI intelligence for this exam type
    result = await db.execute(
        select(AIUpdate.proposed_prompt_change)
        .where(AIUpdate.exam_type == body.exam_type, AIUpdate.status == AIUpdateStatus.ACCEPTED)
    )
    accepted_intelligence = [row[0] for row in result.fetchall()]

    # Generate — instructor enforces schema, no JSON parsing needed
    quiz, input_tokens, output_tokens, cost = await generate_from_web(
        exam=exam,
        subjects=body.subjects,
        question_count=body.question_count,
        accepted_intelligence=accepted_intelligence,
    )

    if not quiz.mcqs:
        raise HTTPException(status_code=500, detail="AI returned no questions. Please try again.")

    subjects_str = ", ".join(body.subjects)
    duration = math.ceil((len(quiz.mcqs) / exam.default_questions) * exam.default_duration_minutes)
    title = body.mock_title or (
        f"{exam.name} — {len(body.subjects)} Topics" if len(body.subjects) > 1 else f"{exam.name} — {body.subjects[0]}"
    )

    mock = Mock(
        id               = cuid(),
        title            = title,
        exam_type        = body.exam_type,
        subject          = subjects_str,
        source_mode      = SourceMode.WEB_SEARCH,
        total_questions  = len(quiz.mcqs),
        duration_minutes = duration,
        created_by_id    = user.id,
        ai_model         = "gemini-3.5-flash",
        input_tokens     = input_tokens,
        output_tokens    = output_tokens,
        total_cost_usd   = cost,
    )
    db.add(mock)
    await db.flush()  # get mock.id

    questions = [
        Question(
            id             = cuid(),
            mock_id        = mock.id,
            question_text  = q.question,
            options        = json.dumps(q.options),
            correct_answer = q.correct_answer,
            question_type  = q.question_type,
            difficulty     = q.difficulty,
            diagram_svg    = q.diagram_svg,
            expected_answer= q.expected_answer,
            explanation    = q.explanation,
            hint           = q.hint,
            memory_tip     = q.memory_tip,
            source         = q.source,
            order_index    = i,
        )
        for i, q in enumerate(quiz.mcqs)
    ]
    db.add_all(questions)

    # Store AI learning if present
    if quiz.ai_learning:
        ai_update = AIUpdate(
            id                     = cuid(),
            exam_type              = body.exam_type,
            subject                = subjects_str,
            update_content         = quiz.ai_learning.new_trends,
            proposed_prompt_change = quiz.ai_learning.proposed_prompt_addition,
        )
        db.add(ai_update)
        await db.flush()

        # Notify all admins
        admins_result = await db.execute(
            select(User).where(User.role == "ADMIN")  # type: ignore[arg-type]
        )
        admins = admins_result.scalars().all()
        for admin in admins:
            db.add(Notification(
                id       = cuid(),
                user_id  = admin.id,
                title    = "New AI Learning Available",
                message  = f"AI learned something new about {exam.name} — {subjects_str}. Review in AI Updates.",
                type     = "ai_update",
                metadata = json.dumps({"aiUpdateId": ai_update.id}),
            ))

    await db.commit()
    await db.refresh(mock)
    return GenerateOut(mock=mock, question_count=len(quiz.mcqs))  # type: ignore[arg-type]


# ─── Document (RAG) Generation ────────────────────────────────────────────────

@router.post("/docs", response_model=GenerateOut, status_code=status.HTTP_201_CREATED)
async def generate_docs(
    body    : GenerateDocsIn,
    user    : User           = Depends(require_teacher_or_admin),
    db      : AsyncSession   = Depends(get_db),
):
    from models.models import Document

    result = await db.execute(
        select(Mock).where(Mock.id == body.mock_id)
    )
    mock: Optional[Mock] = result.scalar_one_or_none()

    if not mock:
        raise HTTPException(status_code=404, detail="Mock not found")
    if mock.created_by_id != user.id and user.role.value != "ADMIN":
        raise HTTPException(status_code=403, detail="Forbidden")

    docs_result = await db.execute(select(Document).where(Document.mock_id == body.mock_id))
    documents = docs_result.scalars().all()

    if not documents:
        raise HTTPException(status_code=400, detail="No documents uploaded to this mock")

    all_questions: list[Question] = []
    total_input_tokens  = 0
    total_output_tokens = 0
    total_cost          = 0.0

    for doc in documents:
        # Use RAG: retrieve top relevant chunks instead of full text dump
        # This is better than the old approach of slicing text[:15000]
        per_doc_count = math.ceil(body.question_count / len(documents))
        query = f"Generate {per_doc_count} exam MCQs"

        # Check if embeddings exist for this document
        from sqlalchemy import func
        chunk_count_result = await db.execute(
            select(func.count()).where(
                __import__("models.models", fromlist=["DocumentChunk"]).DocumentChunk.document_id == doc.id
            )
        )
        chunk_count = chunk_count_result.scalar() or 0

        if chunk_count > 0:
            # RAG path: semantic retrieval
            relevant_chunks = await retrieve_relevant_chunks(db, body.mock_id, query, top_k=15)
            extracted_text = "\n\n".join(relevant_chunks)
        else:
            # Fallback: fetch PDF and extract text directly
            async with httpx.AsyncClient(timeout=30) as client:
                resp = await client.get(doc.cloudinary_url)
                resp.raise_for_status()
            import pdfplumber, io
            with pdfplumber.open(io.BytesIO(resp.content)) as pdf:
                extracted_text = "\n".join(p.extract_text() or "" for p in pdf.pages)

        quiz, input_tok, output_tok, cost = await generate_from_document(
            extracted_text=extracted_text,
            question_count=per_doc_count,
            file_name=doc.file_name,
        )
        total_input_tokens  += input_tok
        total_output_tokens += output_tok
        total_cost          += cost

        for q in quiz.mcqs:
            all_questions.append(Question(
                id             = cuid(),
                mock_id        = body.mock_id,
                question_text  = q.question,
                options        = json.dumps(q.options),
                correct_answer = q.correct_answer,
                question_type  = q.question_type,
                difficulty     = q.difficulty,
                diagram_svg    = q.diagram_svg,
                expected_answer= q.expected_answer,
                explanation    = q.explanation,
                hint           = q.hint,
                memory_tip     = q.memory_tip,
                source         = q.source,
                order_index    = len(all_questions),
            ))

    if not all_questions:
        raise HTTPException(status_code=500, detail="No questions could be generated from documents")

    db.add_all(all_questions)
    mock.total_questions = len(all_questions)
    mock.ai_model        = "gemini-2.5-flash"
    mock.input_tokens    = total_input_tokens
    mock.output_tokens   = total_output_tokens
    mock.total_cost_usd  = total_cost
    db.add(mock)

    await db.commit()
    await db.refresh(mock)
    return GenerateOut(mock=mock, question_count=len(all_questions))  # type: ignore[arg-type]
