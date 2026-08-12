"""
Study Rooms router — /api/study-rooms
Discord-style focused study channels grouped by exam/subject.
"""
from __future__ import annotations

import json
import hashlib
import hmac
from typing import Optional

from cuid2 import cuid_wrapper
from fastapi import APIRouter, Depends, Header, HTTPException, Query, status
from sqlalchemy import and_, func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from core.auth import require_student_or_above
from core.config import get_settings
from core.database import get_db
from models.models import StudyRoom, StudyRoomMember, StudyRoomMessage, User, StudyRoomStatus
from schemas.schemas import (
    StudyRoomCreateIn,
    StudyRoomOut,
    StudyRoomMessageIn,
    StudyRoomMessageOut,
    StudyRoomDetailOut,
    StudyRoomAIMessageIn,
)

router = APIRouter(prefix="/api/study-rooms", tags=["study-rooms"])
cuid = cuid_wrapper()
settings = get_settings()


# ─── List public rooms ─────────────────────────────────────────────────────────

@router.get("/", response_model=list[StudyRoomOut])
async def list_rooms(
    exam_type : Optional[str] = Query(None),
    user      : User          = Depends(require_student_or_above),
    db        : AsyncSession  = Depends(get_db),
):
    q = (
        select(StudyRoom)
        .outerjoin(
            StudyRoomMember,
            and_(StudyRoomMember.room_id == StudyRoom.id, StudyRoomMember.user_id == user.id),
        )
        .where(
            StudyRoom.status == StudyRoomStatus.ACTIVE,
            or_(StudyRoom.is_public == True, StudyRoom.created_by_id == user.id, StudyRoomMember.user_id == user.id),
        )
        .distinct()
    )
    if exam_type:
        q = q.where(StudyRoom.exam_type == exam_type)
    q = q.order_by(StudyRoom.created_at.desc())
    result = await db.execute(q)
    rooms = result.scalars().all()

    out = []
    for r in rooms:
        member_count = (await db.execute(
            select(func.count()).select_from(StudyRoomMember).where(StudyRoomMember.room_id == r.id)
        )).scalar_one()
        is_member = (await db.execute(
            select(StudyRoomMember).where(
                StudyRoomMember.room_id == r.id,
                StudyRoomMember.user_id == user.id,
            )
        )).scalar_one_or_none() is not None
        out.append(_room_to_out(r, member_count, is_member))
    return out


# ─── Create room ──────────────────────────────────────────────────────────────

@router.post("/", response_model=StudyRoomOut, status_code=status.HTTP_201_CREATED)
async def create_room(
    body: StudyRoomCreateIn,
    user: User          = Depends(require_student_or_above),
    db  : AsyncSession  = Depends(get_db),
):
    room = StudyRoom(
        id           = cuid(),
        name         = body.name,
        description  = body.description,
        exam_type    = body.exam_type,
        subject      = body.subject,
        max_members  = body.max_members or 20,
        is_public    = body.is_public if body.is_public is not None else True,
        created_by_id= user.id,
    )
    db.add(room)
    await db.flush()

    # Auto-join creator
    member = StudyRoomMember(id=cuid(), room_id=room.id, user_id=user.id, is_online=True)
    db.add(member)

    # Welcome message
    welcome = StudyRoomMessage(
        id      = cuid(),
        room_id = room.id,
        user_id = user.id,
        content = f"📚 Welcome to **{room.name}**! Let's study together. Share resources, ask questions, and help each other.",
        type    = "system",
    )
    db.add(welcome)
    await db.commit()
    await db.refresh(room)
    return _room_to_out(room, 1, True)


# ─── Get room detail + messages ───────────────────────────────────────────────

@router.get("/{room_id}", response_model=StudyRoomDetailOut)
async def get_room(
    room_id: str,
    user   : User          = Depends(require_student_or_above),
    db     : AsyncSession  = Depends(get_db),
):
    room = await _get_room_or_404(room_id, db)
    membership = (await db.execute(
        select(StudyRoomMember).where(
            StudyRoomMember.room_id == room_id,
            StudyRoomMember.user_id == user.id,
        )
    )).scalar_one_or_none()
    if not membership and room.created_by_id != user.id:
        raise HTTPException(403, "Join the room to view members and messages")
    members = (await db.execute(
        select(StudyRoomMember, User)
        .join(User, User.id == StudyRoomMember.user_id)
        .where(StudyRoomMember.room_id == room_id)
    )).all()

    messages = (await db.execute(
        select(StudyRoomMessage, User)
        .join(User, User.id == StudyRoomMessage.user_id)
        .where(StudyRoomMessage.room_id == room_id)
        .order_by(StudyRoomMessage.created_at.desc())
        .limit(100)
    )).all()

    is_member = any(m.StudyRoomMember.user_id == user.id for m in members)

    return StudyRoomDetailOut(
        id          = room.id,
        name        = room.name,
        description = room.description,
        exam_type   = room.exam_type,
        subject     = room.subject,
        max_members = room.max_members,
        is_public   = room.is_public,
        status      = room.status,
        created_by_id = room.created_by_id,
        created_at  = room.created_at,
        member_count= len(members),
        is_member   = is_member,
        members     = [
            {"id": m.User.id, "name": m.User.name, "is_online": m.StudyRoomMember.is_online}
            for m in members
        ],
        messages    = [
            StudyRoomMessageOut(
                id         = msg.StudyRoomMessage.id,
                room_id    = room_id,
                user_id    = "__ai_tutor__" if msg.StudyRoomMessage.type == "ai" else msg.StudyRoomMessage.user_id,
                user_name  = "AI Tutor" if msg.StudyRoomMessage.type == "ai" else msg.User.name,
                content    = msg.StudyRoomMessage.content,
                type       = msg.StudyRoomMessage.type,
                metadata   = json.loads(msg.StudyRoomMessage.msg_meta) if msg.StudyRoomMessage.msg_meta else None,
                created_at = msg.StudyRoomMessage.created_at,
            )
            for msg in reversed(messages)  # oldest first for display
        ],
    )


# ─── Join room ────────────────────────────────────────────────────────────────

@router.post("/{room_id}/join", response_model=StudyRoomOut)
async def join_room(
    room_id: str,
    user   : User          = Depends(require_student_or_above),
    db     : AsyncSession  = Depends(get_db),
):
    room = await _get_room_or_404(room_id, db)

    # Check capacity
    member_count = (await db.execute(
        select(func.count()).select_from(StudyRoomMember).where(StudyRoomMember.room_id == room_id)
    )).scalar_one()

    if member_count >= room.max_members:
        raise HTTPException(400, "Room is full")

    existing = (await db.execute(
        select(StudyRoomMember).where(
            StudyRoomMember.room_id == room_id,
            StudyRoomMember.user_id == user.id,
        )
    )).scalar_one_or_none()

    if not existing:
        member = StudyRoomMember(id=cuid(), room_id=room_id, user_id=user.id, is_online=True)
        db.add(member)

        join_msg = StudyRoomMessage(
            id      = cuid(),
            room_id = room_id,
            user_id = user.id,
            content = f"👋 **{user.name}** joined the room",
            type    = "system",
        )
        db.add(join_msg)
        await db.commit()

    return _room_to_out(room, member_count + (0 if existing else 1), True)


# ─── Leave room ───────────────────────────────────────────────────────────────

@router.post("/{room_id}/leave", status_code=204)
async def leave_room(
    room_id: str,
    user   : User          = Depends(require_student_or_above),
    db     : AsyncSession  = Depends(get_db),
):
    await _get_room_or_404(room_id, db)
    result = await db.execute(
        select(StudyRoomMember).where(
            StudyRoomMember.room_id == room_id,
            StudyRoomMember.user_id == user.id,
        )
    )
    member = result.scalar_one_or_none()
    if member:
        await db.delete(member)
        await db.commit()


# ─── Send message ─────────────────────────────────────────────────────────────

@router.post("/{room_id}/messages", response_model=StudyRoomMessageOut, status_code=status.HTTP_201_CREATED)
async def send_message(
    room_id: str,
    body   : StudyRoomMessageIn,
    user   : User          = Depends(require_student_or_above),
    db     : AsyncSession  = Depends(get_db),
):
    await _get_room_or_404(room_id, db)

    # Verify membership
    member = (await db.execute(
        select(StudyRoomMember).where(
            StudyRoomMember.room_id == room_id,
            StudyRoomMember.user_id == user.id,
        )
    )).scalar_one_or_none()
    if not member:
        raise HTTPException(403, "Join the room to send messages")

    message_type = body.type or "text"
    if message_type not in {"text", "resource", "question"}:
        raise HTTPException(400, "Unsupported message type")
    content = body.content.strip()
    if not content or len(content) > 4000:
        raise HTTPException(400, "Message must be between 1 and 4000 characters")

    msg = StudyRoomMessage(
        id       = cuid(),
        room_id  = room_id,
        user_id  = user.id,
        content  = content,
        type     = message_type,
        msg_meta  = json.dumps(body.metadata) if body.metadata else None,
    )
    db.add(msg)
    await db.commit()
    await db.refresh(msg)

    return StudyRoomMessageOut(
        id         = msg.id,
        room_id    = room_id,
        user_id    = user.id,
        user_name  = user.name,
        content    = msg.content,
        type       = msg.type,
        metadata   = body.metadata,
        created_at = msg.created_at,
    )


@router.post("/{room_id}/ai-message", response_model=StudyRoomMessageOut, status_code=status.HTTP_201_CREATED)
async def persist_ai_message(
    room_id: str,
    body: StudyRoomAIMessageIn,
    x_vision_signature: str = Header(...),
    user: User = Depends(require_student_or_above),
    db: AsyncSession = Depends(get_db),
):
    await _get_room_or_404(room_id, db)
    if body.requester_id != user.id:
        raise HTTPException(403, "Requester mismatch")
    member = (await db.execute(select(StudyRoomMember).where(
        StudyRoomMember.room_id == room_id,
        StudyRoomMember.user_id == user.id,
    ))).scalar_one_or_none()
    if not member:
        raise HTTPException(403, "Join the room first")
    content = body.content.strip()[:6000]
    payload = f"{room_id}:{user.id}:{content}".encode()
    signing_key = settings.AI_MESSAGE_SIGNING_KEY or settings.AUTH_SECRET
    expected = hmac.new(signing_key.encode(), payload, hashlib.sha256).hexdigest()
    if not hmac.compare_digest(expected, x_vision_signature):
        raise HTTPException(403, "Invalid AI message signature")
    msg = StudyRoomMessage(
        id=cuid(), room_id=room_id, user_id=user.id, content=content, type="ai",
        msg_meta=json.dumps({"query": body.query[:1000]}),
    )
    db.add(msg)
    await db.commit()
    await db.refresh(msg)
    return StudyRoomMessageOut(
        id=msg.id, room_id=room_id, user_id="__ai_tutor__", user_name="AI Tutor",
        content=msg.content, type="ai", metadata={"query": body.query[:1000]}, created_at=msg.created_at,
    )


# ─── Get messages (polling) ───────────────────────────────────────────────────

@router.get("/{room_id}/messages", response_model=list[StudyRoomMessageOut])
async def get_messages(
    room_id : str,
    after   : Optional[str] = Query(None, description="Message ID — get messages after this ID"),
    limit   : int           = Query(50, le=100),
    user    : User          = Depends(require_student_or_above),
    db      : AsyncSession  = Depends(get_db),
):
    await _get_room_or_404(room_id, db)
    member = (await db.execute(
        select(StudyRoomMember).where(
            StudyRoomMember.room_id == room_id,
            StudyRoomMember.user_id == user.id,
        )
    )).scalar_one_or_none()
    if not member:
        raise HTTPException(403, "Join the room to view messages")

    q = (
        select(StudyRoomMessage, User)
        .join(User, User.id == StudyRoomMessage.user_id)
        .where(StudyRoomMessage.room_id == room_id)
        .order_by(StudyRoomMessage.created_at.asc())
        .limit(limit)
    )

    if after:
        ref = (await db.execute(
            select(StudyRoomMessage.created_at).where(StudyRoomMessage.id == after)
        )).scalar_one_or_none()
        if ref:
            q = q.where(StudyRoomMessage.created_at > ref)

    rows = (await db.execute(q)).all()
    return [
        StudyRoomMessageOut(
            id         = row.StudyRoomMessage.id,
            room_id    = room_id,
            user_id    = "__ai_tutor__" if row.StudyRoomMessage.type == "ai" else row.StudyRoomMessage.user_id,
            user_name  = "AI Tutor" if row.StudyRoomMessage.type == "ai" else row.User.name,
            content    = row.StudyRoomMessage.content,
            type       = row.StudyRoomMessage.type,
            metadata   = json.loads(row.StudyRoomMessage.msg_meta) if row.StudyRoomMessage.msg_meta else None,
            created_at = row.StudyRoomMessage.created_at,
        )
        for row in rows
    ]


# ─── Helpers ──────────────────────────────────────────────────────────────────

async def _get_room_or_404(room_id: str, db: AsyncSession) -> StudyRoom:
    result = await db.execute(select(StudyRoom).where(StudyRoom.id == room_id))
    room = result.scalar_one_or_none()
    if not room:
        raise HTTPException(404, "Study room not found")
    return room


def _room_to_out(room: StudyRoom, member_count: int, is_member: bool) -> StudyRoomOut:
    return StudyRoomOut(
        id           = room.id,
        name         = room.name,
        description  = room.description,
        exam_type    = room.exam_type,
        subject      = room.subject,
        max_members  = room.max_members,
        is_public    = room.is_public,
        status       = room.status,
        created_by_id= room.created_by_id,
        created_at   = room.created_at,
        member_count = member_count,
        is_member    = is_member,
    )
