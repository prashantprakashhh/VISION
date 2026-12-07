"""Pydantic request/response schemas for the persona and study-room APIs."""
from __future__ import annotations

from datetime import datetime
from typing import Literal, Optional
from pydantic import BaseModel, Field, field_validator
from models.models import PersonaType, StudyRoomStatus


# ─── Persona ──────────────────────────────────────────────────────────────────

class PersonaCreateIn(BaseModel):
    type      : PersonaType
    input_text: str = Field(..., min_length=2, max_length=2_000)  # Famous name OR custom brief
    subject   : Optional[str] = Field(None, max_length=80)
    tone      : list[str] = Field(default_factory=list, max_length=4)

    @field_validator("input_text", "subject")
    @classmethod
    def _strip(cls, value: Optional[str]) -> Optional[str]:
        return value.strip() if isinstance(value, str) else value

    @field_validator("tone")
    @classmethod
    def _tone(cls, value: list[str]) -> list[str]:
        return [item.strip()[:24] for item in value if item.strip()]


class PersonaOut(BaseModel):
    id            : str
    name          : str
    type          : PersonaType
    description   : str
    image_url     : Optional[str]
    traits        : list[str]
    teaching_style: str
    famous_field  : Optional[str]
    session_count : int = 0
    last_active_at: Optional[datetime] = None
    created_at    : datetime
    model_config = {"from_attributes": True}


class PersonaSessionIn(BaseModel):
    topic: Optional[str] = Field(None, max_length=160)


class PersonaChatIn(BaseModel):
    session_id       : str
    message          : str = Field(..., min_length=1, max_length=2_000)
    knowledge_context: Optional[str] = Field(None, max_length=16_000)
    learner_context  : Optional[str] = Field(None, max_length=2_000)


class PersonaMessage(BaseModel):
    role     : Literal["user", "assistant"]
    content  : str
    timestamp: Optional[str] = None


class PersonaSessionOut(BaseModel):
    id           : str
    persona_id   : str
    persona_name : str
    persona_image: Optional[str]
    topic        : Optional[str]
    messages     : list[PersonaMessage]
    created_at   : datetime
    updated_at   : datetime


class PersonaSessionSummary(BaseModel):
    id           : str
    title        : str
    preview      : str
    message_count: int
    created_at   : datetime
    updated_at   : datetime


# ─── Study Rooms ──────────────────────────────────────────────────────────────

class StudyRoomCreateIn(BaseModel):
    name       : str
    description: Optional[str] = None
    exam_type  : str
    subject    : Optional[str] = None
    max_members: Optional[int] = 20
    is_public  : Optional[bool] = True


class StudyRoomOut(BaseModel):
    id           : str
    name         : str
    description  : Optional[str]
    exam_type    : str
    subject      : Optional[str]
    max_members  : int
    is_public    : bool
    status       : StudyRoomStatus
    created_by_id: str
    created_at   : datetime
    member_count : int
    is_member    : bool


class StudyRoomMessageIn(BaseModel):
    content : str
    type    : Optional[str] = "text"
    metadata: Optional[dict] = None


class StudyRoomAIMessageIn(BaseModel):
    content     : str
    query       : str
    requester_id: str


class StudyRoomMessageOut(BaseModel):
    id        : str
    room_id   : str
    user_id   : str
    user_name : str
    content   : str
    type      : str
    metadata  : Optional[dict]
    created_at: datetime


class StudyRoomDetailOut(StudyRoomOut):
    members : list[dict]
    messages: list[StudyRoomMessageOut]

class StudyRoomAIAskIn(BaseModel):
    question: str
    context : Optional[str] = None  # optional room context or topic
