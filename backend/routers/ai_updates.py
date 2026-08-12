"""AI Updates admin router — /api/admin/ai-updates"""
from __future__ import annotations

from datetime import datetime, timezone
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from core.auth import require_admin
from core.database import get_db
from models.models import AIUpdate, AIUpdateStatus, User
from schemas.schemas import AIUpdateOut, AIUpdatePatchIn

router = APIRouter(prefix="/api/admin/ai-updates", tags=["admin"])


@router.get("", response_model=list[AIUpdateOut])
async def list_ai_updates(
    status : Optional[str] = Query(None),
    admin  : User          = Depends(require_admin),
    db     : AsyncSession  = Depends(get_db),
):
    allowed = {s.value for s in AIUpdateStatus}
    query = select(AIUpdate).order_by(AIUpdate.created_at.desc())

    if status and status.upper() in allowed:
        query = query.where(AIUpdate.status == AIUpdateStatus(status.upper()))

    result = await db.execute(query)
    return result.scalars().all()


@router.patch("", response_model=AIUpdateOut)
async def review_ai_update(
    body  : AIUpdatePatchIn,
    admin : User            = Depends(require_admin),
    db    : AsyncSession    = Depends(get_db),
):
    result = await db.execute(select(AIUpdate).where(AIUpdate.id == body.id))
    update: Optional[AIUpdate] = result.scalar_one_or_none()
    if not update:
        raise HTTPException(status_code=404, detail="AI Update not found")

    update.status      = body.status
    update.admin_notes = body.admin_notes
    update.reviewed_at = datetime.now(timezone.utc)
    await db.commit()
    await db.refresh(update)
    return update
