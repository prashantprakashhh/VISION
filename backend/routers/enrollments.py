"""Enrollments router — /api/enrollments"""
from __future__ import annotations

from cuid2 import cuid_wrapper
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from core.auth import get_current_user
from core.database import get_db
from models.models import Enrollment, Role, User
from schemas.schemas import EnrollIn, EnrollmentOut

router = APIRouter(prefix="/api/enrollments", tags=["enrollments"])
cuid = cuid_wrapper()


@router.get("", response_model=list[dict])
async def list_enrollments(
    user: User         = Depends(get_current_user),
    db  : AsyncSession = Depends(get_db),
):
    if user.role not in (Role.TEACHER, Role.ADMIN):
        raise HTTPException(status_code=403, detail="Teacher or Admin role required")

    result = await db.execute(
        select(Enrollment)
        .where(Enrollment.teacher_id == user.id)
        .options(selectinload(Enrollment.student))
        .order_by(Enrollment.created_at.desc())
    )
    enrollments = result.scalars().all()
    return [
        {
            "id"        : e.id,
            "student_id": e.student_id,
            "teacher_id": e.teacher_id,
            "created_at": e.created_at.isoformat(),
            "student"   : {"id": e.student.id, "name": e.student.name, "email": e.student.email}
            if e.student else None,
        }
        for e in enrollments
    ]


@router.post("", response_model=dict, status_code=status.HTTP_201_CREATED)
async def enroll_student(
    body: EnrollIn,
    user: User         = Depends(get_current_user),
    db  : AsyncSession = Depends(get_db),
):
    if user.role not in (Role.TEACHER, Role.ADMIN):
        raise HTTPException(status_code=403, detail="Teacher or Admin role required")

    student_result = await db.execute(select(User).where(User.email == body.student_email))
    student: User | None = student_result.scalar_one_or_none()

    if not student or student.role != Role.STUDENT:
        raise HTTPException(status_code=404, detail="Student not found")

    existing = await db.execute(
        select(Enrollment).where(
            Enrollment.student_id == student.id,
            Enrollment.teacher_id == user.id,
        )
    )
    if existing.scalar_one_or_none():
        raise HTTPException(status_code=409, detail="Student already enrolled")

    enrollment = Enrollment(
        id         = cuid(),
        student_id = student.id,
        teacher_id = user.id,
    )
    db.add(enrollment)
    await db.commit()
    await db.refresh(enrollment)

    return {
        "id"        : enrollment.id,
        "student_id": enrollment.student_id,
        "teacher_id": enrollment.teacher_id,
        "created_at": enrollment.created_at.isoformat(),
        "student"   : {"id": student.id, "name": student.name, "email": student.email},
    }


@router.delete("/{enrollment_id}", status_code=status.HTTP_204_NO_CONTENT)
async def remove_enrollment(
    enrollment_id: str,
    user         : User         = Depends(get_current_user),
    db           : AsyncSession = Depends(get_db),
):
    result = await db.execute(select(Enrollment).where(Enrollment.id == enrollment_id))
    enrollment = result.scalar_one_or_none()
    if not enrollment or enrollment.teacher_id != user.id:
        raise HTTPException(status_code=404, detail="Enrollment not found")
    await db.delete(enrollment)
    await db.commit()
