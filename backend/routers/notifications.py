"""Notifications router — /api/notifications"""
from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from core.auth import get_current_user
from core.database import get_db
from models.models import Notification, User
from schemas.schemas import NotificationOut, NotificationPatchIn

router = APIRouter(prefix="/api/notifications", tags=["notifications"])


@router.get("", response_model=dict)
async def list_notifications(
    unread_only: bool = Query(False, alias="unreadOnly"),
    user       : User          = Depends(get_current_user),
    db         : AsyncSession  = Depends(get_db),
):
    query = select(Notification).where(Notification.user_id == user.id)
    if unread_only:
        query = query.where(Notification.read == False)  # noqa: E712

    result = await db.execute(query.order_by(Notification.created_at.desc()).limit(50))
    notifications = result.scalars().all()

    unread_count_result = await db.execute(
        select(Notification)
        .where(Notification.user_id == user.id, Notification.read == False)  # noqa: E712
    )
    count = len(unread_count_result.scalars().all())

    return {
        "notifications": [NotificationOut.model_validate(n) for n in notifications],
        "count"        : count,
    }


@router.patch("", response_model=dict)
async def update_notifications(
    body: NotificationPatchIn,
    user: User         = Depends(get_current_user),
    db  : AsyncSession = Depends(get_db),
):
    if body.mark_all_read:
        result = await db.execute(
            select(Notification).where(Notification.user_id == user.id, Notification.read == False)  # noqa: E712
        )
        for n in result.scalars().all():
            n.read = True
        await db.commit()
    elif body.id:
        result = await db.execute(
            select(Notification).where(Notification.id == body.id, Notification.user_id == user.id)
        )
        n = result.scalar_one_or_none()
        if not n:
            raise HTTPException(status_code=404, detail="Notification not found")
        n.read = True
        await db.commit()

    return {"ok": True}
