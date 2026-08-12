"""Hints router — /api/hints/{attempt_id}"""
from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
import json

from core.auth import get_current_user
from core.database import get_db
from models.models import Attempt, Question, User
from schemas.schemas import HintIn, HintOut

router = APIRouter(prefix="/api/hints", tags=["hints"])


@router.post("/{attempt_id}", response_model=HintOut)
async def use_hint(
    attempt_id: str,
    body      : HintIn,
    user      : User         = Depends(get_current_user),
    db        : AsyncSession = Depends(get_db),
):
    result = await db.execute(select(Attempt).where(Attempt.id == attempt_id))
    attempt = result.scalar_one_or_none()

    if not attempt or attempt.student_id != user.id:
        raise HTTPException(status_code=404, detail="Attempt not found")
    if attempt.completed_at:
        raise HTTPException(status_code=400, detail="Attempt already completed")

    hints_used: list[str] = json.loads(attempt.hints_used)
    max_hints = max(1, attempt.total_questions // 10)

    # Already used this hint — return cached
    if body.question_id in hints_used:
        q_result = await db.execute(select(Question).where(Question.id == body.question_id))
        question = q_result.scalar_one_or_none()
        return HintOut(
            hint=question.hint or "Think carefully about the key terms in the question.",
            hints_remaining=max_hints - len(hints_used),
            hints_used=len(hints_used),
            max_hints=max_hints,
        )

    if len(hints_used) >= max_hints:
        raise HTTPException(status_code=400, detail=f"No hints remaining (max {max_hints})")

    q_result = await db.execute(select(Question).where(Question.id == body.question_id))
    question = q_result.scalar_one_or_none()
    if not question:
        raise HTTPException(status_code=404, detail="Question not found")

    hints_used.append(body.question_id)
    attempt.hints_used = json.dumps(hints_used)
    await db.commit()

    return HintOut(
        hint=question.hint or "Think carefully about the key terms in the question.",
        hints_remaining=max_hints - len(hints_used),
        hints_used=len(hints_used),
        max_hints=max_hints,
    )
