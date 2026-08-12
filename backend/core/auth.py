"""Verification for short-lived bearer tokens issued by the Next.js OAuth app."""
from __future__ import annotations

from fastapi import Depends, Header, HTTPException, status
from jose import JWTError, jwt
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from core.config import get_settings
from core.database import get_db
from models.models import User, Role

settings = get_settings()


def _verify_app_token(token: str) -> dict:
    """Verify a short-lived JWT minted by the Next.js server."""
    try:
        return jwt.decode(
            token,
            settings.AUTH_SECRET,
            algorithms=["HS256"],
            issuer=settings.AUTH_TOKEN_ISSUER,
            audience=settings.AUTH_TOKEN_AUDIENCE,
        )
    except JWTError as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=f"Invalid token: {exc}",
        )


async def get_current_user(
    authorization: str = Header(..., description="Bearer <vision_api_jwt>"),
    db: AsyncSession = Depends(get_db),
) -> User:
    """Dependency: returns the authenticated User from DB."""
    claims = get_current_claims(authorization)
    user_id: str = claims.get("sub", "")

    result = await db.execute(select(User).where(User.id == user_id))
    user = result.scalar_one_or_none()

    if not user:
        email = str(claims.get("email") or "").strip().lower()
        name = str(claims.get("name") or email).strip()
        if not email:
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Authenticated user has no email")
        user = User(id=user_id, email=email, name=name or email, role=Role.STUDENT)
        db.add(user)
        await db.commit()
        await db.refresh(user)

    return user


def get_current_claims(
    authorization: str = Header(..., description="Bearer <vision_api_jwt>"),
) -> dict:
    """Dependency: verifies an app JWT and returns its claims."""
    if not authorization.startswith("Bearer "):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Bearer token required")

    token = authorization.removeprefix("Bearer ").strip()
    claims = _verify_app_token(token)
    user_id: str = claims.get("sub", "")

    if not user_id:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="No user ID in token")

    return claims


async def require_teacher_or_admin(user: User = Depends(get_current_user)) -> User:
    if user.role not in (Role.TEACHER, Role.ADMIN):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Teacher or Admin role required")
    return user


async def require_student_or_above(user: User = Depends(get_current_user)) -> User:
    """Any authenticated user (student, teacher, admin) can access."""
    return user


async def require_admin(user: User = Depends(get_current_user)) -> User:
    if user.role != Role.ADMIN:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Admin role required")
    return user
