"""Assignments router — /api/assignments"""
from __future__ import annotations

import json
from datetime import datetime
from typing import Optional

from cuid2 import cuid_wrapper
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from core.auth import get_current_user
from core.database import get_db
from models.models import Assignment, AssignmentStatus, Attempt, Mock, Notification, Role, User
from schemas.schemas import AssignIn, AssignmentOut

router = APIRouter(prefix="/api/assignments", tags=["assignments"])
cuid = cuid_wrapper()


@router.get("", response_model=list[dict])
async def list_assignments(
    user: User         = Depends(get_current_user),
    db  : AsyncSession = Depends(get_db),
):
    if user.role == Role.STUDENT:
        result = await db.execute(
            select(Assignment)
            .where(Assignment.student_id == user.id)
            .options(
                selectinload(Assignment.mock),
                selectinload(Assignment.attempt),
            )
            .order_by(Assignment.assigned_at.desc())
        )
    else:
        result = await db.execute(
            select(Assignment)
            .where(Assignment.teacher_id == user.id)
            .options(
                selectinload(Assignment.mock),
                selectinload(Assignment.student),
                selectinload(Assignment.attempt),
            )
            .order_by(Assignment.assigned_at.desc())
        )

    assignments = result.scalars().all()
    return [_serialize_assignment(a, user.role) for a in assignments]


def _serialize_assignment(a: Assignment, role: Role) -> dict:
    base = {
        "id": a.id,
        "mock_id": a.mock_id,
        "student_id": a.student_id,
        "teacher_id": a.teacher_id,
        "status": a.status.value,
        "due_date": a.due_date.isoformat() if a.due_date else None,
        "assigned_at": a.assigned_at.isoformat(),
    }
    if a.mock:
        base["mock"] = {
            "id": a.mock.id,
            "title": a.mock.title,
            "exam_type": a.mock.exam_type,
            "total_questions": a.mock.total_questions,
            "duration_minutes": a.mock.duration_minutes,
        }
    if a.attempt:
        base["attempt"] = {
            "score": a.attempt.score,
            "completed_at": a.attempt.completed_at.isoformat() if a.attempt.completed_at else None,
        }
    if role == Role.TEACHER and a.student:
        base["student"] = {
            "id": a.student.id,
            "name": a.student.name,
            "email": a.student.email,
        }
    return base


@router.post("", response_model=list[AssignmentOut], status_code=status.HTTP_201_CREATED)
async def create_assignments(
    body: AssignIn,
    user: User         = Depends(get_current_user),
    db  : AsyncSession = Depends(get_db),
):
    if user.role not in (Role.TEACHER, Role.ADMIN):
        raise HTTPException(status_code=403, detail="Teacher or Admin role required")

    result = await db.execute(select(Mock).where(Mock.id == body.mock_id))
    mock: Optional[Mock] = result.scalar_one_or_none()
    if not mock or (mock.created_by_id != user.id and user.role != Role.ADMIN):
        raise HTTPException(status_code=404, detail="Mock not found")

    created = []
    for student_id in body.student_ids:
        assignment = Assignment(
            id         = cuid(),
            mock_id    = body.mock_id,
            student_id = student_id,
            teacher_id = user.id,
            due_date   = body.due_date,
        )
        db.add(assignment)
        created.append(assignment)

        due_str = f'Due: {body.due_date.strftime("%b %d, %Y")}' if body.due_date else ""
        db.add(Notification(
            id       = cuid(),
            user_id  = student_id,
            title    = "New Mock Assigned",
            message  = f'You have been assigned: "{mock.title}". {due_str}',
            type     = "assignment",
            metadata = json.dumps({"mockId": body.mock_id}),
        ))

    await db.commit()
    for a in created:
        await db.refresh(a)
    return created
