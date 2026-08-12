"""SQLAlchemy models — mirrors Prisma schema 1:1, adds pgvector column for RAG."""
from __future__ import annotations

import enum
from datetime import datetime
from typing import Optional

from sqlalchemy import (
    BigInteger, Boolean, DateTime, Enum, Float, ForeignKey,
    Integer, String, Text, UniqueConstraint, func,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from core.database import Base

try:
    from pgvector.sqlalchemy import Vector  # type: ignore[import]
    _VECTOR_AVAILABLE = True
except ImportError:
    _VECTOR_AVAILABLE = False


# ─── Enums ────────────────────────────────────────────────────────────────────

class Role(str, enum.Enum):
    STUDENT = "STUDENT"
    TEACHER = "TEACHER"
    ADMIN   = "ADMIN"


class SourceMode(str, enum.Enum):
    WEB_SEARCH = "WEB_SEARCH"
    DOCUMENT   = "DOCUMENT"


class MockStatus(str, enum.Enum):
    DRAFT     = "DRAFT"
    PUBLISHED = "PUBLISHED"
    ARCHIVED  = "ARCHIVED"


class AssignmentStatus(str, enum.Enum):
    PENDING     = "PENDING"
    IN_PROGRESS = "IN_PROGRESS"
    COMPLETED   = "COMPLETED"


class AIUpdateStatus(str, enum.Enum):
    PENDING  = "PENDING"
    ACCEPTED = "ACCEPTED"
    REJECTED = "REJECTED"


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
    created_mocks    : Mapped[list["Mock"]]          = relationship("Mock", back_populates="created_by", foreign_keys="Mock.created_by_id")
    student_assigns  : Mapped[list["Assignment"]]    = relationship("Assignment", back_populates="student", foreign_keys="Assignment.student_id")
    teacher_assigns  : Mapped[list["Assignment"]]    = relationship("Assignment", back_populates="teacher", foreign_keys="Assignment.teacher_id")
    attempts         : Mapped[list["Attempt"]]       = relationship("Attempt", back_populates="student")
    enrollments      : Mapped[list["Enrollment"]]    = relationship("Enrollment", back_populates="student", foreign_keys="Enrollment.student_id")
    notifications    : Mapped[list["Notification"]]  = relationship("Notification", back_populates="user")
    personas         : Mapped[list["Persona"]]       = relationship("Persona", back_populates="user")
    study_room_members  : Mapped[list["StudyRoomMember"]]  = relationship("StudyRoomMember", back_populates="user")
    study_room_messages : Mapped[list["StudyRoomMessage"]] = relationship("StudyRoomMessage", back_populates="user")


class Mock(Base):
    __tablename__ = "mocks"

    id               : Mapped[str]              = mapped_column(String, primary_key=True)
    title            : Mapped[str]              = mapped_column(String, nullable=False)
    exam_type        : Mapped[str]              = mapped_column(String, nullable=False, index=True)
    subject          : Mapped[Optional[str]]    = mapped_column(String, nullable=True)
    source_mode      : Mapped[SourceMode]       = mapped_column(Enum(SourceMode), nullable=False)
    total_questions  : Mapped[int]              = mapped_column(Integer, default=0)
    duration_minutes : Mapped[int]              = mapped_column(Integer, default=60)
    status           : Mapped[MockStatus]       = mapped_column(Enum(MockStatus), default=MockStatus.DRAFT)
    created_by_id    : Mapped[str]              = mapped_column(String, ForeignKey("users.id"), nullable=False, index=True)
    created_at       : Mapped[datetime]         = mapped_column(DateTime(timezone=True), server_default=func.now())

    # Cost tracking
    ai_model         : Mapped[Optional[str]]    = mapped_column(String, nullable=True)
    input_tokens     : Mapped[Optional[int]]    = mapped_column(Integer, nullable=True)
    output_tokens    : Mapped[Optional[int]]    = mapped_column(Integer, nullable=True)
    total_cost_usd   : Mapped[Optional[float]]  = mapped_column(Float, nullable=True)

    # Relationships
    created_by  : Mapped["User"]            = relationship("User", back_populates="created_mocks", foreign_keys=[created_by_id])
    questions   : Mapped[list["Question"]]  = relationship("Question", back_populates="mock", cascade="all, delete-orphan", order_by="Question.order_index")
    assignments : Mapped[list["Assignment"]]= relationship("Assignment", back_populates="mock")
    documents   : Mapped[list["Document"]]  = relationship("Document", back_populates="mock", cascade="all, delete-orphan")


class Question(Base):
    __tablename__ = "questions"

    id            : Mapped[str]           = mapped_column(String, primary_key=True)
    mock_id       : Mapped[str]           = mapped_column(String, ForeignKey("mocks.id", ondelete="CASCADE"), nullable=False, index=True)
    question_text : Mapped[str]           = mapped_column(Text, nullable=False)
    options       : Mapped[str]           = mapped_column(Text, nullable=False)   # JSON array
    correct_answer: Mapped[int]           = mapped_column(Integer, nullable=False)
    question_type : Mapped[str]           = mapped_column(String, default="OBJECTIVE", nullable=False)
    difficulty    : Mapped[str]           = mapped_column(String, default="MEDIUM", nullable=False)
    diagram_svg   : Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    expected_answer: Mapped[Optional[str]]= mapped_column(Text, nullable=True)
    explanation   : Mapped[str]           = mapped_column(Text, nullable=False)
    hint          : Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    memory_tip    : Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    source        : Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    order_index   : Mapped[int]           = mapped_column(Integer, nullable=False)

    mock: Mapped["Mock"] = relationship("Mock", back_populates="questions")


class DocumentChunk(Base):
    """RAG: stores chunked text + pgvector embeddings from uploaded PDFs."""
    __tablename__ = "document_chunks"

    id         : Mapped[int]            = mapped_column(BigInteger, primary_key=True, autoincrement=True)
    document_id: Mapped[str]            = mapped_column(String, ForeignKey("documents.id", ondelete="CASCADE"), nullable=False, index=True)
    mock_id    : Mapped[str]            = mapped_column(String, ForeignKey("mocks.id",     ondelete="CASCADE"), nullable=False, index=True)
    content    : Mapped[str]            = mapped_column(Text, nullable=False)
    chunk_index: Mapped[int]            = mapped_column(Integer, nullable=False)
    page_number: Mapped[Optional[int]]  = mapped_column(Integer, nullable=True)
    # pgvector column — 384-dim (all-MiniLM-L6-v2) or 768-dim (larger model)
    embedding  : Mapped[Optional[list]] = mapped_column(
        Vector(384) if _VECTOR_AVAILABLE else Text,  # type: ignore[arg-type]
        nullable=True,
    )

    document: Mapped["Document"] = relationship("Document", back_populates="chunks")


class Document(Base):
    __tablename__ = "documents"

    id             : Mapped[str]      = mapped_column(String, primary_key=True)
    mock_id        : Mapped[str]      = mapped_column(String, ForeignKey("mocks.id", ondelete="CASCADE"), nullable=False, index=True)
    file_name      : Mapped[str]      = mapped_column(String, nullable=False)
    cloudinary_url : Mapped[str]      = mapped_column(String, nullable=False)
    public_id      : Mapped[str]      = mapped_column(String, nullable=False)
    uploaded_at    : Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    mock   : Mapped["Mock"]                = relationship("Mock", back_populates="documents")
    chunks : Mapped[list["DocumentChunk"]] = relationship("DocumentChunk", back_populates="document", cascade="all, delete-orphan")


class Enrollment(Base):
    __tablename__ = "enrollments"
    __table_args__ = (UniqueConstraint("student_id", "teacher_id", name="uq_enrollment"),)

    id         : Mapped[str]      = mapped_column(String, primary_key=True)
    student_id : Mapped[str]      = mapped_column(String, ForeignKey("users.id"), nullable=False, index=True)
    teacher_id : Mapped[str]      = mapped_column(String, ForeignKey("users.id"), nullable=False, index=True)
    created_at : Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    student: Mapped["User"] = relationship("User", back_populates="enrollments", foreign_keys=[student_id])


class Assignment(Base):
    __tablename__ = "assignments"

    id          : Mapped[str]               = mapped_column(String, primary_key=True)
    mock_id     : Mapped[str]               = mapped_column(String, ForeignKey("mocks.id"), nullable=False, index=True)
    student_id  : Mapped[str]               = mapped_column(String, ForeignKey("users.id"), nullable=False, index=True)
    teacher_id  : Mapped[str]               = mapped_column(String, ForeignKey("users.id"), nullable=False, index=True)
    status      : Mapped[AssignmentStatus]  = mapped_column(Enum(AssignmentStatus), default=AssignmentStatus.PENDING)
    due_date    : Mapped[Optional[datetime]]= mapped_column(DateTime(timezone=True), nullable=True)
    assigned_at : Mapped[datetime]          = mapped_column(DateTime(timezone=True), server_default=func.now())

    mock    : Mapped["Mock"]       = relationship("Mock", back_populates="assignments")
    student : Mapped["User"]       = relationship("User", back_populates="student_assigns", foreign_keys=[student_id])
    teacher : Mapped["User"]       = relationship("User", back_populates="teacher_assigns", foreign_keys=[teacher_id])
    attempt : Mapped[Optional["Attempt"]] = relationship("Attempt", back_populates="assignment", uselist=False)


class Attempt(Base):
    __tablename__ = "attempts"

    id             : Mapped[str]             = mapped_column(String, primary_key=True)
    assignment_id  : Mapped[str]             = mapped_column(String, ForeignKey("assignments.id"), unique=True, nullable=False, index=True)
    student_id     : Mapped[str]             = mapped_column(String, ForeignKey("users.id"), nullable=False, index=True)
    answers        : Mapped[str]             = mapped_column(Text, default="{}")   # JSON
    hints_used     : Mapped[str]             = mapped_column(Text, default="[]")   # JSON
    score          : Mapped[int]             = mapped_column(Integer, default=0)
    total_questions: Mapped[int]             = mapped_column(Integer, nullable=False)
    correct        : Mapped[int]             = mapped_column(Integer, default=0)
    incorrect      : Mapped[int]             = mapped_column(Integer, default=0)
    skipped        : Mapped[int]             = mapped_column(Integer, default=0)
    time_taken_secs: Mapped[int]             = mapped_column(Integer, default=0)
    started_at     : Mapped[datetime]        = mapped_column(DateTime(timezone=True), server_default=func.now())
    completed_at   : Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)

    assignment: Mapped["Assignment"] = relationship("Assignment", back_populates="attempt")
    student   : Mapped["User"]       = relationship("User", back_populates="attempts")


class AIUpdate(Base):
    __tablename__ = "ai_updates"

    id                    : Mapped[str]               = mapped_column(String, primary_key=True)
    exam_type             : Mapped[str]               = mapped_column(String, nullable=False, index=True)
    subject               : Mapped[Optional[str]]     = mapped_column(String, nullable=True)
    update_content        : Mapped[str]               = mapped_column(Text, nullable=False)
    proposed_prompt_change: Mapped[str]               = mapped_column(Text, nullable=False)
    status                : Mapped[AIUpdateStatus]    = mapped_column(Enum(AIUpdateStatus), default=AIUpdateStatus.PENDING, index=True)
    admin_notes           : Mapped[Optional[str]]     = mapped_column(Text, nullable=True)
    created_at            : Mapped[datetime]          = mapped_column(DateTime(timezone=True), server_default=func.now())
    reviewed_at           : Mapped[Optional[datetime]]= mapped_column(DateTime(timezone=True), nullable=True)


class Notification(Base):
    __tablename__ = "notifications"

    id         : Mapped[str]           = mapped_column(String, primary_key=True)
    user_id    : Mapped[str]           = mapped_column(String, ForeignKey("users.id"), nullable=False, index=True)
    title      : Mapped[str]           = mapped_column(String, nullable=False)
    message    : Mapped[str]           = mapped_column(Text, nullable=False)
    read       : Mapped[bool]          = mapped_column(Boolean, default=False)
    type       : Mapped[str]           = mapped_column(String, nullable=False)
    notif_meta : Mapped[Optional[str]] = mapped_column("metadata", Text, nullable=True)
    created_at : Mapped[datetime]      = mapped_column(DateTime(timezone=True), server_default=func.now())

    user: Mapped["User"] = relationship("User", back_populates="notifications")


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
