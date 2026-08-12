"""Mocks router — /api/mocks"""
from __future__ import annotations

from typing import Optional
import json
from cuid2 import cuid_wrapper
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select, func
from sqlalchemy.ext.asyncio import AsyncSession

from core.auth import get_current_user, require_teacher_or_admin
from core.database import get_db
from models.models import Mock, MockStatus, Question, Role, User
from schemas.schemas import MockDetailOut, MockOut, MockPatchIn

router = APIRouter(prefix="/api/mocks", tags=["mocks"])
cuid = cuid_wrapper()


@router.get("", response_model=list[MockOut])
async def list_mocks(
    user: User         = Depends(get_current_user),
    db  : AsyncSession = Depends(get_db),
):
    if user.role == Role.ADMIN:
        result = await db.execute(select(Mock).order_by(Mock.created_at.desc()))
    else:
        result = await db.execute(
            select(Mock).where(Mock.created_by_id == user.id).order_by(Mock.created_at.desc())
        )
    return result.scalars().all()


@router.get("/{mock_id}", response_model=MockDetailOut)
async def get_mock(
    mock_id : str,
    user    : User         = Depends(get_current_user),
    db      : AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(Mock).where(Mock.id == mock_id)
    )
    mock: Optional[Mock] = result.scalar_one_or_none()
    if not mock:
        raise HTTPException(status_code=404, detail="Mock not found")

    # Students can only see published mocks they're assigned to
    if user.role == Role.STUDENT and mock.status != MockStatus.PUBLISHED:
        raise HTTPException(status_code=403, detail="Forbidden")

    return mock


@router.patch("/{mock_id}", response_model=MockOut)
async def patch_mock(
    mock_id : str,
    body    : MockPatchIn,
    user    : User         = Depends(require_teacher_or_admin),
    db      : AsyncSession = Depends(get_db),
):
    result = await db.execute(select(Mock).where(Mock.id == mock_id))
    mock: Optional[Mock] = result.scalar_one_or_none()
    if not mock:
        raise HTTPException(status_code=404, detail="Mock not found")
    if mock.created_by_id != user.id and user.role != Role.ADMIN:
        raise HTTPException(status_code=403, detail="Forbidden")

    if body.title is not None:
        mock.title = body.title
    if body.status is not None:
        mock.status = body.status
    if body.duration_minutes is not None:
        mock.duration_minutes = body.duration_minutes

    db.add(mock)
    await db.commit()
    await db.refresh(mock)
    return mock


@router.delete("/{mock_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_mock(
    mock_id : str,
    user    : User         = Depends(require_teacher_or_admin),
    db      : AsyncSession = Depends(get_db),
):
    result = await db.execute(select(Mock).where(Mock.id == mock_id))
    mock: Optional[Mock] = result.scalar_one_or_none()
    if not mock:
        raise HTTPException(status_code=404, detail="Mock not found")
    if mock.created_by_id != user.id and user.role != Role.ADMIN:
        raise HTTPException(status_code=403, detail="Forbidden")
    await db.delete(mock)
    await db.commit()
