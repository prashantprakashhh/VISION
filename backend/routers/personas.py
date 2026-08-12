"""
Persona Generator router — /api/persona
Supports: famous personality & custom persona creation with AI image generation.
"""
from __future__ import annotations

import json
from typing import Optional

from cuid2 import cuid_wrapper
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import delete as sql_delete, select
from sqlalchemy.ext.asyncio import AsyncSession

from core.auth import require_student_or_above
from core.database import get_db
from models.models import Persona, PersonaSession, PersonaType, User
from schemas.schemas import (
    PersonaCreateIn,
    PersonaChatIn,
    PersonaOut,
    PersonaSessionOut,
)
from services.persona_service import (
    generate_famous_persona,
    generate_custom_persona,
    generate_persona_avatar,
    chat_with_persona,
)

router = APIRouter(prefix="/api/persona", tags=["persona"])
cuid = cuid_wrapper()


# ─── Create Persona ────────────────────────────────────────────────────────────

@router.post("/create", response_model=PersonaOut, status_code=status.HTTP_201_CREATED)
async def create_persona(
    body: PersonaCreateIn,
    user: User       = Depends(require_student_or_above),
    db  : AsyncSession = Depends(get_db),
):
    """Generate a full AI persona (famous or custom) with avatar image."""
    if body.type == PersonaType.FAMOUS:
        if not body.input_text:
            raise HTTPException(400, "Famous personality name is required")
        persona_data = await generate_famous_persona(body.input_text)
    else:
        if not body.input_text or len(body.input_text.strip()) < 30:
            raise HTTPException(400, "Custom description must be at least 30 characters")
        persona_data = await generate_custom_persona(body.input_text)

    # Generate AI avatar image
    image_url, image_public_id = await generate_persona_avatar(
        persona_name=persona_data["name"],
        traits=persona_data["traits"],
        famous_field=persona_data.get("famous_field"),
        description=persona_data.get("visual_description") or persona_data["description"][:500],
    )

    persona = Persona(
        id             = cuid(),
        user_id        = user.id,
        name           = persona_data["name"],
        type           = body.type,
        description    = persona_data["description"],
        system_prompt  = persona_data["system_prompt"],
        image_url      = image_url,
        image_public_id= image_public_id,
        traits         = json.dumps(persona_data["traits"]),
        teaching_style = persona_data["teaching_style"],
        famous_field   = persona_data.get("famous_field"),
        input_text     = body.input_text,
    )
    db.add(persona)
    await db.commit()
    await db.refresh(persona)
    return _persona_to_out(persona)


# ─── List My Personas ──────────────────────────────────────────────────────────

@router.get("/list", response_model=list[PersonaOut])
async def list_personas(
    user: User       = Depends(require_student_or_above),
    db  : AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(Persona).where(Persona.user_id == user.id).order_by(Persona.created_at.desc())
    )
    return [_persona_to_out(p) for p in result.scalars().all()]


# ─── Delete Persona ────────────────────────────────────────────────────────────

@router.delete("/{persona_id}", status_code=204)
async def delete_persona(
    persona_id: str,
    user: User       = Depends(require_student_or_above),
    db  : AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(Persona).where(Persona.id == persona_id, Persona.user_id == user.id)
    )
    persona = result.scalar_one_or_none()
    if not persona:
        raise HTTPException(404, "Persona not found")

    # Explicitly delete child sessions first — async SQLAlchemy cannot lazy-load
    # the `sessions` relationship inside a coroutine, so ORM cascade would raise
    # MissingGreenlet. Using a raw DELETE statement avoids loading rows into memory.
    await db.execute(sql_delete(PersonaSession).where(PersonaSession.persona_id == persona_id))
    await db.delete(persona)
    await db.commit()


# ─── Start / Get Session ───────────────────────────────────────────────────────

@router.post("/{persona_id}/session", response_model=PersonaSessionOut)
async def start_session(
    persona_id: str,
    topic: Optional[str] = None,
    user: User       = Depends(require_student_or_above),
    db  : AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(Persona).where(Persona.id == persona_id, Persona.user_id == user.id)
    )
    persona = result.scalar_one_or_none()
    if not persona:
        raise HTTPException(404, "Persona not found")

    session = PersonaSession(
        id         = cuid(),
        persona_id = persona_id,
        user_id    = user.id,
        topic      = topic,
        messages   = json.dumps([{
            "role"     : "assistant",
            "content"  : _opening_message(persona, topic),
            "timestamp": None,
        }]),
    )
    db.add(session)
    await db.commit()
    await db.refresh(session)
    return _session_to_out(session, persona)


# ─── Chat With Persona ─────────────────────────────────────────────────────────

@router.post("/{persona_id}/chat", response_model=PersonaSessionOut)
async def chat(
    persona_id: str,
    body: PersonaChatIn,
    user: User       = Depends(require_student_or_above),
    db  : AsyncSession = Depends(get_db),
):
    # Load persona
    p_res = await db.execute(
        select(Persona).where(Persona.id == persona_id, Persona.user_id == user.id)
    )
    persona = p_res.scalar_one_or_none()
    if not persona:
        raise HTTPException(404, "Persona not found")

    # Load session
    s_res = await db.execute(
        select(PersonaSession).where(
            PersonaSession.id == body.session_id,
            PersonaSession.user_id == user.id,
        )
    )
    session = s_res.scalar_one_or_none()
    if not session:
        raise HTTPException(404, "Session not found")

    # Get current messages
    messages = json.loads(session.messages)

    # Add user message
    messages.append({"role": "user", "content": body.message})

    # Get AI response from persona
    reply = await chat_with_persona(
        system_prompt=persona.system_prompt,
        history=messages[:-1],  # exclude the just-added user msg for history
        user_message=body.message,
        topic=session.topic,
        knowledge_context=body.knowledge_context,
    )

    messages.append({"role": "assistant", "content": reply})

    # Persist
    session.messages = json.dumps(messages)
    await db.commit()
    await db.refresh(session)
    return _session_to_out(session, persona)


# ─── Get Session ───────────────────────────────────────────────────────────────

@router.get("/{persona_id}/session/{session_id}", response_model=PersonaSessionOut)
async def get_session(
    persona_id: str,
    session_id: str,
    user: User       = Depends(require_student_or_above),
    db  : AsyncSession = Depends(get_db),
):
    p_res = await db.execute(
        select(Persona).where(Persona.id == persona_id, Persona.user_id == user.id)
    )
    persona = p_res.scalar_one_or_none()
    if not persona:
        raise HTTPException(404, "Persona not found")

    s_res = await db.execute(
        select(PersonaSession).where(
            PersonaSession.id == session_id,
            PersonaSession.user_id == user.id,
        )
    )
    session = s_res.scalar_one_or_none()
    if not session:
        raise HTTPException(404, "Session not found")
    return _session_to_out(session, persona)


# ─── Helpers ───────────────────────────────────────────────────────────────────

def _opening_message(persona: Persona, topic: Optional[str]) -> str:
    traits = json.loads(persona.traits)
    trait_str = ", ".join(traits[:3]) if traits else "curious, methodical"
    base = (
        f"Greetings! I am {persona.name}. "
        f"My approach to teaching is {persona.teaching_style.lower()} — "
        f"I am known to be {trait_str}. "
    )
    if topic:
        base += f"I understand you want to explore '{topic}' today. Excellent choice. Let us begin."
    else:
        base += "What would you like to explore or learn today? Ask me anything."
    return base


def _persona_to_out(p: Persona) -> PersonaOut:
    return PersonaOut(
        id            = p.id,
        name          = p.name,
        type          = p.type,
        description   = p.description,
        image_url     = p.image_url,
        traits        = json.loads(p.traits) if p.traits else [],
        teaching_style= p.teaching_style,
        famous_field  = p.famous_field,
        created_at    = p.created_at,
    )


def _session_to_out(s: PersonaSession, p: Persona) -> PersonaSessionOut:
    return PersonaSessionOut(
        id         = s.id,
        persona_id = s.persona_id,
        persona_name = p.name,
        persona_image= p.image_url,
        topic      = s.topic,
        messages   = json.loads(s.messages),
        created_at = s.created_at,
        updated_at = s.updated_at,
    )
