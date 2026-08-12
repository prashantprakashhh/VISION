"""Users + Auth router — /api/auth and /api/admin/users"""
from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from core.auth import get_current_claims, get_current_user, require_admin
from core.database import get_db
from models.models import Role, User
from schemas.schemas import UserOut, UserRoleUpdateIn, UserSyncIn

router = APIRouter(tags=["users"])


# ─── Onboarding — create/update user after Google OAuth ──────────────────────

@router.post("/api/auth/sync-user", response_model=UserOut)
async def sync_user(
    body: UserSyncIn,
    claims: dict = Depends(get_current_claims),
    db  : AsyncSession = Depends(get_db),
):
    """Called by the trusted frontend to upsert the OAuth user in this DB."""
    user_id = claims["sub"]
    result = await db.execute(select(User).where(User.id == user_id))
    existing = result.scalar_one_or_none()

    if existing:
        existing.email = body.email
        existing.name  = body.name
        if existing.role == Role.STUDENT:
            existing.role = body.role
        await db.commit()
        await db.refresh(existing)
        return existing

    new_user = User(
        id    = user_id,
        email = str(body.email),
        name  = body.name,
        role  = body.role,
    )
    db.add(new_user)
    await db.commit()
    await db.refresh(new_user)
    return new_user


@router.post("/api/auth/set-role", response_model=UserOut)
async def set_role(
    body: UserSyncIn,
    claims: dict       = Depends(get_current_claims),
    db  : AsyncSession = Depends(get_db),
):
    """Onboarding role selection."""
    if body.role not in (Role.STUDENT, Role.TEACHER):
        raise HTTPException(status_code=400, detail="Role must be STUDENT or TEACHER")

    user_id = claims["sub"]
    result = await db.execute(select(User).where(User.id == user_id))
    existing = result.scalar_one_or_none()

    if existing:
        existing.role = body.role
        db.add(existing)
    else:
        existing = User(id=user_id, email=str(body.email), name=body.name, role=body.role)
        db.add(existing)

    await db.commit()
    await db.refresh(existing)
    return existing


# ─── Admin: list + update users ───────────────────────────────────────────────

@router.get("/api/admin/users", response_model=list[UserOut])
async def list_users(
    admin: User        = Depends(require_admin),
    db   : AsyncSession = Depends(get_db),
):
    result = await db.execute(select(User).order_by(User.created_at.desc()))
    return result.scalars().all()


@router.patch("/api/admin/users", response_model=UserOut)
async def update_user_role(
    body : UserRoleUpdateIn,
    admin: User         = Depends(require_admin),
    db   : AsyncSession = Depends(get_db),
):
    result = await db.execute(select(User).where(User.id == body.target_user_id))
    target: User | None = result.scalar_one_or_none()
    if not target:
        raise HTTPException(status_code=404, detail="User not found")

    target.role = body.role
    await db.commit()
    await db.refresh(target)
    return target

