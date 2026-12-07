"""
Persona tutors — /api/persona

Personas belong to their creator. Sessions are scoped to (persona, user) and hold a
bounded JSON transcript. Chat replies stream as NDJSON events:
  {"type": "delta", "text": "..."}            incremental reply text
  {"type": "done", "session": {...}}           persisted session after the turn
  {"type": "error", "message": "..."}          generation failed; nothing persisted
"""
from __future__ import annotations

import json
import logging
from datetime import datetime, timezone
from typing import Optional

from cuid2 import cuid_wrapper
from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.responses import StreamingResponse
from sqlalchemy import delete as sql_delete, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from core.auth import require_student_or_above
from core.database import get_db, get_session_factory
from models.models import Persona, PersonaSession, PersonaType, User
from schemas.schemas import (
    PersonaChatIn,
    PersonaCreateIn,
    PersonaOut,
    PersonaSessionIn,
    PersonaSessionOut,
    PersonaSessionSummary,
)
from services.persona_service import (
    PersonaNotRecognised,
    build_chat_system,
    generate_custom_persona,
    generate_famous_persona,
    generate_persona_avatar,
    opening_message,
    stream_persona_reply,
)

router = APIRouter(prefix="/api/persona", tags=["persona"])
cuid = cuid_wrapper()
log = logging.getLogger("vision.persona")

MAX_PERSONAS_PER_USER = 24
MAX_STORED_MESSAGES = 200
MAX_SESSIONS_LISTED = 50


# ─── Personas ────────────────────────────────────────────────────────────────

@router.post("/create", response_model=PersonaOut, status_code=status.HTTP_201_CREATED)
async def create_persona(
    body: PersonaCreateIn,
    user: User = Depends(require_student_or_above),
    db: AsyncSession = Depends(get_db),
):
    owned = await db.scalar(select(func.count()).select_from(Persona).where(Persona.user_id == user.id))
    if (owned or 0) >= MAX_PERSONAS_PER_USER:
        raise HTTPException(409, f"You can keep up to {MAX_PERSONAS_PER_USER} tutors. Delete one to create another.")

    if body.type == PersonaType.FAMOUS:
        if len(body.input_text) > 80:
            raise HTTPException(422, "Enter just the person's name (max 80 characters).")
    elif len(body.input_text) < 40:
        raise HTTPException(422, "Describe your tutor in at least 40 characters.")

    try:
        if body.type == PersonaType.FAMOUS:
            data = await generate_famous_persona(body.input_text, body.subject)
        else:
            data = await generate_custom_persona(body.input_text, body.subject, body.tone)
    except PersonaNotRecognised:
        raise HTTPException(422, f"We couldn't find a well-documented public figure called '{body.input_text}'. Try their full name.")
    except Exception as error:
        log.exception("persona generation failed: %s", error)
        raise HTTPException(502, "The tutor couldn't be generated right now. Please try again.")

    image_url, image_public_id = await generate_persona_avatar(
        persona_name=data["name"],
        traits=data["traits"],
        famous_field=data.get("famous_field"),
        description=data.get("visual_description") or data["description"][:500],
    )

    persona = Persona(
        id=cuid(),
        user_id=user.id,
        name=data["name"],
        type=body.type,
        description=data["description"],
        system_prompt=data["system_prompt"],
        image_url=image_url,
        image_public_id=image_public_id,
        traits=json.dumps(data["traits"]),
        teaching_style=data["teaching_style"],
        famous_field=data.get("famous_field"),
        input_text=body.input_text,
    )
    db.add(persona)
    await db.commit()
    await db.refresh(persona)
    return _persona_out(persona)


@router.get("/list", response_model=list[PersonaOut])
async def list_personas(
    user: User = Depends(require_student_or_above),
    db: AsyncSession = Depends(get_db),
):
    activity = (
        select(
            PersonaSession.persona_id,
            func.count(PersonaSession.id).label("sessions"),
            func.max(PersonaSession.updated_at).label("last_active"),
        )
        .where(PersonaSession.user_id == user.id)
        .group_by(PersonaSession.persona_id)
        .subquery()
    )
    rows = await db.execute(
        select(Persona, activity.c.sessions, activity.c.last_active)
        .outerjoin(activity, activity.c.persona_id == Persona.id)
        .where(Persona.user_id == user.id)
        .order_by(Persona.created_at.desc())
    )
    return [_persona_out(persona, sessions or 0, last_active) for persona, sessions, last_active in rows.all()]


@router.delete("/{persona_id}", status_code=204)
async def delete_persona(
    persona_id: str,
    user: User = Depends(require_student_or_above),
    db: AsyncSession = Depends(get_db),
):
    persona = await _owned_persona(db, persona_id, user.id)
    # Raw DELETE: async SQLAlchemy can't lazy-load `sessions` for ORM cascade.
    await db.execute(sql_delete(PersonaSession).where(PersonaSession.persona_id == persona.id))
    await db.delete(persona)
    await db.commit()


# ─── Sessions ────────────────────────────────────────────────────────────────

@router.get("/{persona_id}/sessions", response_model=list[PersonaSessionSummary])
async def list_sessions(
    persona_id: str,
    user: User = Depends(require_student_or_above),
    db: AsyncSession = Depends(get_db),
):
    await _owned_persona(db, persona_id, user.id)
    rows = await db.execute(
        select(PersonaSession)
        .where(PersonaSession.persona_id == persona_id, PersonaSession.user_id == user.id)
        .order_by(PersonaSession.updated_at.desc())
        .limit(MAX_SESSIONS_LISTED)
    )
    return [_session_summary(session) for session in rows.scalars().all()]


@router.post("/{persona_id}/session", response_model=PersonaSessionOut, status_code=status.HTTP_201_CREATED)
async def start_session(
    persona_id: str,
    body: Optional[PersonaSessionIn] = None,
    user: User = Depends(require_student_or_above),
    db: AsyncSession = Depends(get_db),
):
    persona = await _owned_persona(db, persona_id, user.id)
    topic = (body.topic.strip() if body and body.topic else None) or None
    session = PersonaSession(
        id=cuid(),
        persona_id=persona.id,
        user_id=user.id,
        topic=topic,
        messages=json.dumps([_message("assistant", opening_message(persona.name, persona.teaching_style, topic))]),
    )
    db.add(session)
    await db.commit()
    await db.refresh(session)
    return _session_out(session, persona)


@router.get("/{persona_id}/session/{session_id}", response_model=PersonaSessionOut)
async def get_session(
    persona_id: str,
    session_id: str,
    user: User = Depends(require_student_or_above),
    db: AsyncSession = Depends(get_db),
):
    persona = await _owned_persona(db, persona_id, user.id)
    return _session_out(await _owned_session(db, persona.id, session_id, user.id), persona)


@router.delete("/{persona_id}/session/{session_id}", status_code=204)
async def delete_session(
    persona_id: str,
    session_id: str,
    user: User = Depends(require_student_or_above),
    db: AsyncSession = Depends(get_db),
):
    session = await _owned_session(db, persona_id, session_id, user.id)
    await db.delete(session)
    await db.commit()


# ─── Chat (streamed) ─────────────────────────────────────────────────────────

@router.post("/{persona_id}/chat")
async def chat(
    persona_id: str,
    body: PersonaChatIn,
    user: User = Depends(require_student_or_above),
    db: AsyncSession = Depends(get_db),
):
    persona = await _owned_persona(db, persona_id, user.id)
    session = await _owned_session(db, persona.id, body.session_id, user.id)
    message = body.message.strip()
    if not message:
        raise HTTPException(422, "Message is empty.")

    history = _load_messages(session.messages)
    system_instruction = build_chat_system(
        persona_name=persona.name,
        persona_type=persona.type.value if isinstance(persona.type, PersonaType) else str(persona.type),
        system_prompt=persona.system_prompt,
        topic=session.topic,
        learner_context=body.learner_context,
        knowledge_context=body.knowledge_context,
    )
    persona_snapshot = {"id": persona.id, "name": persona.name, "image_url": persona.image_url}
    session_id, user_id = session.id, user.id

    async def events():
        reply = ""
        try:
            async for delta in stream_persona_reply(system_instruction=system_instruction, history=history, user_message=message):
                reply += delta
                yield _event({"type": "delta", "text": delta})
        except Exception as error:
            log.warning("persona chat failed (session=%s): %s", session_id, error)
            yield _event({"type": "error", "message": "The tutor couldn't respond just now. Please try again."})
            return

        reply = reply.strip()
        if not reply:
            yield _event({"type": "error", "message": "The tutor didn't produce a reply. Try rephrasing your question."})
            return

        # Request-scoped DB sessions are closed once streaming starts; persist with a fresh one.
        async with get_session_factory()() as write_db:
            stored = await _owned_session(write_db, persona_snapshot["id"], session_id, user_id)
            transcript = _load_messages(stored.messages)
            transcript += [_message("user", message), _message("assistant", reply)]
            stored.messages = json.dumps(transcript[-MAX_STORED_MESSAGES:])
            stored.updated_at = datetime.now(timezone.utc)
            await write_db.commit()
            await write_db.refresh(stored)
            out = _session_out(stored, persona_snapshot)
        yield _event({"type": "done", "session": out.model_dump(mode="json")})

    return StreamingResponse(
        events(),
        media_type="application/x-ndjson",
        headers={"Cache-Control": "no-store", "X-Accel-Buffering": "no"},
    )


# ─── Helpers ─────────────────────────────────────────────────────────────────

async def _owned_persona(db: AsyncSession, persona_id: str, user_id: str) -> Persona:
    persona = await db.scalar(select(Persona).where(Persona.id == persona_id, Persona.user_id == user_id))
    if not persona:
        raise HTTPException(404, "Tutor not found")
    return persona


async def _owned_session(db: AsyncSession, persona_id: str, session_id: str, user_id: str) -> PersonaSession:
    session = await db.scalar(
        select(PersonaSession).where(
            PersonaSession.id == session_id,
            PersonaSession.persona_id == persona_id,
            PersonaSession.user_id == user_id,
        )
    )
    if not session:
        raise HTTPException(404, "Conversation not found")
    return session


def _event(payload: dict) -> str:
    return json.dumps(payload, ensure_ascii=False) + "\n"


def _message(role: str, content: str) -> dict:
    return {"role": role, "content": content, "timestamp": datetime.now(timezone.utc).isoformat()}


def _load_messages(raw: Optional[str]) -> list[dict]:
    try:
        messages = json.loads(raw or "[]")
    except json.JSONDecodeError:
        return []
    return [
        {"role": m.get("role"), "content": str(m.get("content") or ""), "timestamp": m.get("timestamp")}
        for m in messages
        if isinstance(m, dict) and m.get("role") in ("user", "assistant")
    ]


def _persona_out(p: Persona, session_count: int = 0, last_active_at: Optional[datetime] = None) -> PersonaOut:
    try:
        traits = json.loads(p.traits) if p.traits else []
    except json.JSONDecodeError:
        traits = []
    return PersonaOut(
        id=p.id,
        name=p.name,
        type=p.type,
        description=p.description,
        image_url=p.image_url,
        traits=traits,
        teaching_style=p.teaching_style,
        famous_field=p.famous_field,
        session_count=session_count,
        last_active_at=last_active_at,
        created_at=p.created_at,
    )


def _session_out(s: PersonaSession, persona: Persona | dict) -> PersonaSessionOut:
    name = persona["name"] if isinstance(persona, dict) else persona.name
    image = persona["image_url"] if isinstance(persona, dict) else persona.image_url
    return PersonaSessionOut(
        id=s.id,
        persona_id=s.persona_id,
        persona_name=name,
        persona_image=image,
        topic=s.topic,
        messages=_load_messages(s.messages),
        created_at=s.created_at,
        updated_at=s.updated_at,
    )


def _session_summary(s: PersonaSession) -> PersonaSessionSummary:
    messages = _load_messages(s.messages)
    first_question = next((m["content"] for m in messages if m["role"] == "user"), "")
    last = messages[-1]["content"] if messages else ""
    title = s.topic or first_question or "New conversation"
    return PersonaSessionSummary(
        id=s.id,
        title=_clip(title, 64),
        preview=_clip(last, 90),
        message_count=sum(1 for m in messages if m["role"] == "user"),
        created_at=s.created_at,
        updated_at=s.updated_at,
    )


def _clip(text: str, limit: int) -> str:
    flat = " ".join(text.replace("*", "").replace("$", "").split())
    return flat if len(flat) <= limit else flat[: limit - 1].rstrip() + "…"
