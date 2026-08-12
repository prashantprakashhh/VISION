"""Pydantic schemas for all request/response payloads."""
from __future__ import annotations

from datetime import datetime
from typing import Any, Optional
from pydantic import BaseModel, EmailStr, field_validator, model_validator
from models.models import AIUpdateStatus, AssignmentStatus, MockStatus, PersonaType, Role, SourceMode, StudyRoomStatus


# ─── Shared ───────────────────────────────────────────────────────────────────

class OKResponse(BaseModel):
    ok: bool = True
    message: str = "success"


# ─── User ─────────────────────────────────────────────────────────────────────

class UserOut(BaseModel):
    id: str
    email: str
    name: str
    role: Role
    created_at: datetime
    model_config = {"from_attributes": True}


class UserSyncIn(BaseModel):
    """Called from onboarding to create/update user in DB."""
    email: EmailStr
    name: str
    role: Role


class UserRoleUpdateIn(BaseModel):
    target_user_id: str
    role: Role


# ─── Mock ─────────────────────────────────────────────────────────────────────

class QuestionOut(BaseModel):
    id: str
    mock_id: str
    question_text: str
    options: list[str]
    correct_answer: int
    question_type: str = "OBJECTIVE"
    difficulty: str = "MEDIUM"
    diagram_svg: Optional[str] = None
    expected_answer: Optional[str] = None
    explanation: str
    hint: Optional[str]
    memory_tip: Optional[str]
    source: Optional[str]
    order_index: int

    @field_validator("options", mode="before")
    @classmethod
    def parse_options(cls, v: Any) -> list[str]:
        import json
        if isinstance(v, str):
            return json.loads(v)
        return v

    model_config = {"from_attributes": True}


class MockOut(BaseModel):
    id: str
    title: str
    exam_type: str
    subject: Optional[str]
    source_mode: SourceMode
    total_questions: int
    duration_minutes: int
    status: MockStatus
    created_by_id: str
    created_at: datetime
    ai_model: Optional[str]
    input_tokens: Optional[int]
    output_tokens: Optional[int]
    total_cost_usd: Optional[float]
    model_config = {"from_attributes": True}


class MockDetailOut(MockOut):
    questions: list[QuestionOut] = []


class MockPatchIn(BaseModel):
    title: Optional[str] = None
    status: Optional[MockStatus] = None
    duration_minutes: Optional[int] = None


# ─── Generate ─────────────────────────────────────────────────────────────────

class GenerateWebIn(BaseModel):
    exam_type: str
    subjects: list[str]
    question_count: int = 10
    mock_title: Optional[str] = None

    @model_validator(mode="after")
    def validate_fields(self) -> "GenerateWebIn":
        self.question_count = max(1, min(100, self.question_count))
        if not self.subjects:
            raise ValueError("At least one subject is required")
        if any(len(s) > 500 for s in self.subjects):
            raise ValueError("Each subject must be 500 characters or fewer")
        return self


class GenerateDocsIn(BaseModel):
    mock_id: str
    question_count: int = 10

    @model_validator(mode="after")
    def validate_fields(self) -> "GenerateDocsIn":
        self.question_count = max(1, min(100, self.question_count))
        return self


class GenerateOut(BaseModel):
    mock: MockOut
    question_count: int


# ─── Assignment ────────────────────────────────────────────────────────────────

class AssignmentOut(BaseModel):
    id: str
    mock_id: str
    student_id: str
    teacher_id: str
    status: AssignmentStatus
    due_date: Optional[datetime]
    assigned_at: datetime
    model_config = {"from_attributes": True}


class AssignIn(BaseModel):
    mock_id: str
    student_ids: list[str]
    due_date: Optional[datetime] = None


# ─── Attempt ──────────────────────────────────────────────────────────────────

class AttemptOut(BaseModel):
    id: str
    assignment_id: str
    student_id: str
    answers: dict[str, int]
    hints_used: list[str]
    score: int
    total_questions: int
    correct: int
    incorrect: int
    skipped: int
    time_taken_secs: int
    started_at: datetime
    completed_at: Optional[datetime]

    @field_validator("answers", mode="before")
    @classmethod
    def parse_answers(cls, v: Any) -> dict:
        import json
        if isinstance(v, str):
            return json.loads(v)
        return v

    @field_validator("hints_used", mode="before")
    @classmethod
    def parse_hints(cls, v: Any) -> list:
        import json
        if isinstance(v, str):
            return json.loads(v)
        return v

    model_config = {"from_attributes": True}


class AttemptStartIn(BaseModel):
    assignment_id: str
    action: str  # "start" | "submit"
    answers: Optional[dict[str, int]] = None
    time_taken_secs: Optional[int] = None


# ─── Enrollment ───────────────────────────────────────────────────────────────

class EnrollmentOut(BaseModel):
    id: str
    student_id: str
    teacher_id: str
    created_at: datetime
    student: Optional[UserOut] = None
    model_config = {"from_attributes": True}


class EnrollIn(BaseModel):
    student_email: EmailStr


# ─── Notifications ────────────────────────────────────────────────────────────

class NotificationOut(BaseModel):
    id: str
    user_id: str
    title: str
    message: str
    read: bool
    type: str
    metadata: Optional[dict] = None
    created_at: datetime

    @field_validator("metadata", mode="before")
    @classmethod
    def parse_meta(cls, v: Any) -> Optional[dict]:
        import json
        if isinstance(v, str):
            return json.loads(v)
        return v

    model_config = {"from_attributes": True}


class NotificationPatchIn(BaseModel):
    id: Optional[str] = None
    mark_all_read: bool = False


# ─── AI Updates ───────────────────────────────────────────────────────────────

class AIUpdateOut(BaseModel):
    id: str
    exam_type: str
    subject: Optional[str]
    update_content: str
    proposed_prompt_change: str
    status: AIUpdateStatus
    admin_notes: Optional[str]
    created_at: datetime
    reviewed_at: Optional[datetime]
    model_config = {"from_attributes": True}


class AIUpdatePatchIn(BaseModel):
    id: str
    status: AIUpdateStatus
    admin_notes: Optional[str] = None


# ─── Hints ────────────────────────────────────────────────────────────────────

class HintIn(BaseModel):
    question_id: str


class HintOut(BaseModel):
    hint: str
    hints_remaining: int
    hints_used: int
    max_hints: int


# ─── Upload ───────────────────────────────────────────────────────────────────

class DocumentOut(BaseModel):
    id: str
    mock_id: str
    file_name: str
    cloudinary_url: str
    public_id: str
    uploaded_at: datetime
    model_config = {"from_attributes": True}


# ─── Persona ──────────────────────────────────────────────────────────────────

class PersonaCreateIn(BaseModel):
    type      : PersonaType
    input_text: str  # Famous name OR custom description (5-10 lines)


class PersonaOut(BaseModel):
    id            : str
    name          : str
    type          : PersonaType
    description   : str
    image_url     : Optional[str]
    traits        : list[str]
    teaching_style: str
    famous_field  : Optional[str]
    created_at    : datetime
    model_config = {"from_attributes": True}


class PersonaChatIn(BaseModel):
    session_id: str
    message   : str
    knowledge_context: Optional[str] = None


class PersonaSessionOut(BaseModel):
    id           : str
    persona_id   : str
    persona_name : str
    persona_image: Optional[str]
    topic        : Optional[str]
    messages     : list[dict]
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
