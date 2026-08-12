"""Attempts router — /api/attempts"""
from __future__ import annotations

import json
from datetime import datetime, timezone
from typing import Optional

from cuid2 import cuid_wrapper
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from core.auth import get_current_user
from core.database import get_db
from models.models import Assignment, AssignmentStatus, Attempt, Question, Role, User
from schemas.schemas import AttemptOut, AttemptStartIn

router = APIRouter(prefix="/api/attempts", tags=["attempts"])
cuid = cuid_wrapper()


@router.get("/{attempt_id}", response_model=dict)
async def get_attempt(
    attempt_id : str,
    user       : User         = Depends(get_current_user),
    db         : AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(Attempt)
        .where(Attempt.id == attempt_id)
        .options(
            selectinload(Attempt.assignment).selectinload(Assignment.mock).selectinload(
                __import__("models.models", fromlist=["Mock"]).Mock.questions
            )
        )
    )
    attempt: Optional[Attempt] = result.scalar_one_or_none()

    if not attempt or attempt.student_id != user.id:
        raise HTTPException(status_code=404, detail="Attempt not found")

    return {
        "id"             : attempt.id,
        "assignment_id"  : attempt.assignment_id,
        "student_id"     : attempt.student_id,
        "answers"        : json.loads(attempt.answers),
        "hints_used"     : json.loads(attempt.hints_used),
        "score"          : attempt.score,
        "total_questions": attempt.total_questions,
        "correct"        : attempt.correct,
        "incorrect"      : attempt.incorrect,
        "skipped"        : attempt.skipped,
        "time_taken_secs": attempt.time_taken_secs,
        "started_at"     : attempt.started_at.isoformat(),
        "completed_at"   : attempt.completed_at.isoformat() if attempt.completed_at else None,
        "assignment"     : {
            "mock": {
                "id"       : attempt.assignment.mock.id,
                "title"    : attempt.assignment.mock.title,
                "questions": [
                    {
                        "id"            : q.id,
                        "question_text" : q.question_text,
                        "options"       : json.loads(q.options),
                        "correct_answer": q.correct_answer,
                        "question_type" : q.question_type,
                        "difficulty"    : q.difficulty,
                        "diagram_svg"   : q.diagram_svg,
                        "expected_answer": q.expected_answer,
                        "explanation"   : q.explanation,
                        "hint"          : q.hint,
                        "memory_tip"    : q.memory_tip,
                        "source"        : q.source,
                        "order_index"   : q.order_index,
                    }
                    for q in sorted(attempt.assignment.mock.questions, key=lambda q: q.order_index)
                ],
            }
        },
    }


@router.post("", response_model=dict, status_code=status.HTTP_201_CREATED)
async def attempt_action(
    body : AttemptStartIn,
    user : User           = Depends(get_current_user),
    db   : AsyncSession   = Depends(get_db),
):
    result = await db.execute(
        select(Assignment)
        .where(Assignment.id == body.assignment_id)
        .options(selectinload(Assignment.mock).selectinload(
            __import__("models.models", fromlist=["Mock"]).Mock.questions
        ))
    )
    assignment: Optional[Assignment] = result.scalar_one_or_none()

    if not assignment or assignment.student_id != user.id:
        raise HTTPException(status_code=404, detail="Assignment not found")

    # ── Start ──────────────────────────────────────────────────────────────
    if body.action == "start":
        existing_result = await db.execute(
            select(Attempt).where(Attempt.assignment_id == body.assignment_id)
        )
        existing = existing_result.scalar_one_or_none()
        if existing:
            return {"attempt": _serialize_attempt(existing)}

        attempt = Attempt(
            id              = cuid(),
            assignment_id   = body.assignment_id,
            student_id      = user.id,
            total_questions = assignment.mock.total_questions,
        )
        db.add(attempt)
        assignment.status = AssignmentStatus.IN_PROGRESS
        await db.commit()
        await db.refresh(attempt)
        return {"attempt": _serialize_attempt(attempt)}

    # ── Submit ─────────────────────────────────────────────────────────────
    if body.action == "submit":
        existing_result = await db.execute(
            select(Attempt).where(Attempt.assignment_id == body.assignment_id)
        )
        attempt: Optional[Attempt] = existing_result.scalar_one_or_none()
        if not attempt:
            raise HTTPException(status_code=404, detail="Attempt not started")

        questions = assignment.mock.questions
        answers: dict[str, int] = body.answers or {}
        correct = incorrect = skipped = 0

        for q in questions:
            sel = answers.get(q.id)
            if sel is None:
                skipped += 1
            elif sel == q.correct_answer:
                correct += 1
            else:
                incorrect += 1

        score = round((correct / len(questions)) * 100) if questions else 0

        attempt.answers         = json.dumps(answers)
        attempt.score           = score
        attempt.correct         = correct
        attempt.incorrect       = incorrect
        attempt.skipped         = skipped
        attempt.time_taken_secs = body.time_taken_secs or 0
        attempt.completed_at    = datetime.now(timezone.utc)
        assignment.status       = AssignmentStatus.COMPLETED

        await db.commit()
        await db.refresh(attempt)
        return {"attempt": _serialize_attempt(attempt)}

    raise HTTPException(status_code=400, detail="Invalid action. Use 'start' or 'submit'")


def _serialize_attempt(a: Attempt) -> dict:
    return {
        "id"             : a.id,
        "assignment_id"  : a.assignment_id,
        "student_id"     : a.student_id,
        "score"          : a.score,
        "correct"        : a.correct,
        "incorrect"      : a.incorrect,
        "skipped"        : a.skipped,
        "total_questions": a.total_questions,
        "time_taken_secs": a.time_taken_secs,
        "started_at"     : a.started_at.isoformat(),
        "completed_at"   : a.completed_at.isoformat() if a.completed_at else None,
    }
