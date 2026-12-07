"""SQLAlchemy models for the services owned by this API: persona tutors and study rooms."""
from __future__ import annotations

import enum
from datetime import datetime
from typing import Optional

from sqlalchemy import Boolean, DateTime, Enum, ForeignKey, Integer, String, Text, UniqueConstraint, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from core.database import Base


# ─── Enums ────────────────────────────────────────────────────────────────────

class Role(str, enum.Enum):
    STUDENT = "STUDENT"
    TEACHER = "TEACHER"
    ADMIN   = "ADMIN"


class PersonaType(str, enum.Enum):
    FAMOUS = "FAMOUS"
    CUSTOM = "CUSTOM"


class StudyRoomStatus(str, enum.Enum):
    ACTIVE   = "ACTIVE"
    ARCHIVED = "ARCHIVED"


# ─── Models ───────────────────────────────────────────────────────────────────

class User(Base):
    __tablename__ = "users"

    id              : Mapped[str]            = mapped_column(String, primary_key=True)
    email           : Mapped[str]            = mapped_column(String, unique=True, nullable=False, index=True)
    name            : Mapped[str]            = mapped_column(String, nullable=False)
    role            : Mapped[Role]           = mapped_column(Enum(Role), default=Role.STUDENT, nullable=False)
    active_session_id: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    created_at      : Mapped[datetime]       = mapped_column(DateTime(timezone=True), server_default=func.now())

    # Relationships
    personas         : Mapped[list["Persona"]]       = relationship("Persona", back_populates="user")
    study_room_members  : Mapped[list["StudyRoomMember"]]  = relationship("StudyRoomMember", back_populates="user")
    study_room_messages : Mapped[list["StudyRoomMessage"]] = relationship("StudyRoomMessage", back_populates="user")


# ─── Persona ──────────────────────────────────────────────────────────────────

class Persona(Base):
    __tablename__ = "personas"

    id             : Mapped[str]           = mapped_column(String, primary_key=True)
    user_id        : Mapped[str]           = mapped_column(String, ForeignKey("users.id"), nullable=False, index=True)
    name           : Mapped[str]           = mapped_column(String, nullable=False)
    type           : Mapped[PersonaType]   = mapped_column(Enum(PersonaType), nullable=False)
    description    : Mapped[str]           = mapped_column(Text, nullable=False)
    system_prompt  : Mapped[str]           = mapped_column(Text, nullable=False)
    image_url      : Mapped[Optional[str]] = mapped_column(String, nullable=True)
    image_public_id: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    traits         : Mapped[str]           = mapped_column(Text, nullable=False, default="[]")
    teaching_style : Mapped[str]           = mapped_column(String, nullable=False)
    famous_field   : Mapped[Optional[str]] = mapped_column(String, nullable=True)
    input_text     : Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    created_at     : Mapped[datetime]      = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at     : Mapped[datetime]      = mapped_column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())

    user    : Mapped["User"]             = relationship("User", back_populates="personas")
    sessions: Mapped[list["PersonaSession"]] = relationship("PersonaSession", back_populates="persona", cascade="all, delete-orphan")


class PersonaSession(Base):
    __tablename__ = "persona_sessions"

    id         : Mapped[str]           = mapped_column(String, primary_key=True)
    persona_id : Mapped[str]           = mapped_column(String, ForeignKey("personas.id", ondelete="CASCADE"), nullable=False, index=True)
    user_id    : Mapped[str]           = mapped_column(String, ForeignKey("users.id"), nullable=False, index=True)
    messages   : Mapped[str]           = mapped_column(Text, default="[]")
    topic      : Mapped[Optional[str]] = mapped_column(String, nullable=True)
    created_at : Mapped[datetime]      = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at : Mapped[datetime]      = mapped_column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())

    persona: Mapped["Persona"] = relationship("Persona", back_populates="sessions")


# ─── Study Rooms ──────────────────────────────────────────────────────────────

class StudyRoom(Base):
    __tablename__ = "study_rooms"

    id           : Mapped[str]             = mapped_column(String, primary_key=True)
    name         : Mapped[str]             = mapped_column(String, nullable=False)
    description  : Mapped[Optional[str]]   = mapped_column(Text, nullable=True)
    exam_type    : Mapped[str]             = mapped_column(String, nullable=False, index=True)
    subject      : Mapped[Optional[str]]   = mapped_column(String, nullable=True)
    max_members  : Mapped[int]             = mapped_column(Integer, default=20)
    is_public    : Mapped[bool]            = mapped_column(Boolean, default=True)
    status       : Mapped[StudyRoomStatus] = mapped_column(Enum(StudyRoomStatus), default=StudyRoomStatus.ACTIVE)
    created_by_id: Mapped[str]             = mapped_column(String, ForeignKey("users.id"), nullable=False, index=True)
    created_at   : Mapped[datetime]        = mapped_column(DateTime(timezone=True), server_default=func.now())

    members  : Mapped[list["StudyRoomMember"]]  = relationship("StudyRoomMember", back_populates="room", cascade="all, delete-orphan")
    messages : Mapped[list["StudyRoomMessage"]] = relationship("StudyRoomMessage", back_populates="room", cascade="all, delete-orphan")


class StudyRoomMember(Base):
    __tablename__ = "study_room_members"
    __table_args__ = (UniqueConstraint("room_id", "user_id", name="uq_room_member"),)

    id        : Mapped[str]      = mapped_column(String, primary_key=True)
    room_id   : Mapped[str]      = mapped_column(String, ForeignKey("study_rooms.id", ondelete="CASCADE"), nullable=False, index=True)
    user_id   : Mapped[str]      = mapped_column(String, ForeignKey("users.id"), nullable=False, index=True)
    joined_at : Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    is_online : Mapped[bool]     = mapped_column(Boolean, default=False)

    room: Mapped["StudyRoom"] = relationship("StudyRoom", back_populates="members")
    user: Mapped["User"]      = relationship("User", back_populates="study_room_members")


class StudyRoomMessage(Base):
    __tablename__ = "study_room_messages"

    id         : Mapped[str]           = mapped_column(String, primary_key=True)
    room_id    : Mapped[str]           = mapped_column(String, ForeignKey("study_rooms.id", ondelete="CASCADE"), nullable=False, index=True)
    user_id    : Mapped[str]           = mapped_column(String, ForeignKey("users.id"), nullable=False, index=True)
    content    : Mapped[str]           = mapped_column(Text, nullable=False)
    type       : Mapped[str]           = mapped_column(String, default="text")
    msg_meta   : Mapped[Optional[str]] = mapped_column("metadata", Text, nullable=True)
    created_at : Mapped[datetime]      = mapped_column(DateTime(timezone=True), server_default=func.now())

    room: Mapped["StudyRoom"] = relationship("StudyRoom", back_populates="messages")
    user: Mapped["User"]      = relationship("User", back_populates="study_room_messages")
