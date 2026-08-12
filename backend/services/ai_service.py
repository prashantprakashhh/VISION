"""
AI service — uses `instructor` to enforce structured Pydantic output from Gemini/Anthropic.
No JSON parsing, no brace-walking, no jsonrepair. Ever.
"""
from __future__ import annotations

import math
from typing import Optional
import google.generativeai as genai
import anthropic
import instructor
from pydantic import BaseModel, Field, field_validator
from tenacity import retry, stop_after_attempt, wait_exponential

from core.config import get_settings
from services.exam_catalog import ExamInfo

settings = get_settings()


# ─── Structured output schemas (what the AI MUST return) ─────────────────────

class MCQSchema(BaseModel):
    question   : str
    options    : list[str] = Field(..., min_length=4, max_length=4)
    correct_answer: int    = Field(..., ge=0, le=3, alias="correctAnswer")
    question_type: str     = Field("OBJECTIVE", alias="questionType")
    difficulty : str       = "MEDIUM"
    diagram_svg: Optional[str] = Field(None, alias="diagramSvg")
    expected_answer: Optional[str] = Field(None, alias="expectedAnswer")
    explanation: str
    hint       : Optional[str] = None
    memory_tip : Optional[str] = Field(None, alias="memoryTip")
    source     : Optional[str] = None

    model_config = {"populate_by_name": True}

    @field_validator("question_type")
    @classmethod
    def valid_question_type(cls, v: str) -> str:
        value = v.upper().replace("-", "_").strip()
        return "SUBJECTIVE" if value == "SUBJECTIVE" else "OBJECTIVE"

    @field_validator("difficulty")
    @classmethod
    def valid_difficulty(cls, v: str) -> str:
        value = v.upper().strip()
        return value if value in {"MEDIUM", "TOUGH"} else "MEDIUM"

    @field_validator("options")
    @classmethod
    def must_have_4_options(cls, v: list[str]) -> list[str]:
        if len(v) != 4:
            raise ValueError("Exactly 4 options required")
        return v


class AILearningSchema(BaseModel):
    new_trends             : str = Field(..., alias="newTrends")
    proposed_prompt_addition: str = Field(..., alias="proposedPromptAddition")
    model_config = {"populate_by_name": True}


class GeneratedQuizSchema(BaseModel):
    mcqs       : list[MCQSchema]
    ai_learning: Optional[AILearningSchema] = Field(None, alias="aiLearning")
    model_config = {"populate_by_name": True}


class DocumentQuizSchema(BaseModel):
    mcqs: list[MCQSchema]


# ─── Cost constants ───────────────────────────────────────────────────────────

GEMINI_INPUT_COST_PER_1M  = 0.075   # $0.075 per 1M input tokens
GEMINI_OUTPUT_COST_PER_1M = 0.30    # $0.30  per 1M output tokens
CLAUDE_INPUT_COST_PER_1M  = 3.0     # $3.00  per 1M input tokens
CLAUDE_OUTPUT_COST_PER_1M = 15.0    # $15.00 per 1M output tokens


def _calc_cost(input_tokens: int, output_tokens: int, input_rate: float, output_rate: float) -> float:
    return (input_tokens / 1_000_000) * input_rate + (output_tokens / 1_000_000) * output_rate


# ─── Gemini client (instructor-patched) ──────────────────────────────────────

def _get_gemini_client() -> instructor.Instructor:
    genai.configure(api_key=settings.GEMINI_API_KEY)
    raw_client = genai.GenerativeModel("gemini-2.5-flash")
    return instructor.from_gemini(raw_client, mode=instructor.Mode.GEMINI_JSON)


# ─── Web-search generation (Gemini 3.5 Flash + grounding) ────────────────────

@retry(stop=stop_after_attempt(3), wait=wait_exponential(min=2, max=10))
async def generate_from_web(
    exam       : ExamInfo,
    subjects   : list[str],
    question_count: int,
    accepted_intelligence: list[str],
) -> tuple[GeneratedQuizSchema, int, int, float]:
    """
    Returns (quiz, input_tokens, output_tokens, cost_usd).
    instructor enforces the schema — no JSON parsing needed.
    """
    from services.prompt_service import build_web_search_system_prompt, build_web_search_prompt

    system = build_web_search_system_prompt(accepted_intelligence)
    user_msg = build_web_search_prompt(exam, subjects, question_count)

    # Use instructor with Gemini — structured output enforced by Pydantic
    client = _get_gemini_client()
    quiz, completion = client.chat.completions.create_with_completion(
        response_model=GeneratedQuizSchema,
        messages=[
            {"role": "system", "content": system},
            {"role": "user",   "content": user_msg},
        ],
        generation_config={
            "max_output_tokens": 32768,
            "temperature": 0.7,
        },
        tools=[{"google_search": {}}],  # grounding
    )

    # Extract token usage
    input_tokens  = getattr(completion.usage_metadata, "prompt_token_count",     0) or 0
    output_tokens = getattr(completion.usage_metadata, "candidates_token_count", 0) or 0
    cost = _calc_cost(input_tokens, output_tokens, GEMINI_INPUT_COST_PER_1M, GEMINI_OUTPUT_COST_PER_1M)

    return quiz, input_tokens, output_tokens, cost


# ─── Document-based generation (Gemini + grounding for latest pattern) ───────

@retry(stop=stop_after_attempt(3), wait=wait_exponential(min=2, max=10))
async def generate_from_document(
    extracted_text: str,
    question_count: int,
    file_name     : str,
) -> tuple[DocumentQuizSchema, int, int, float]:
    """
    Returns (quiz, input_tokens, output_tokens, cost_usd).
    """
    from services.prompt_service import DOCUMENT_SYSTEM_PROMPT, build_document_prompt

    user_msg = build_document_prompt(extracted_text, question_count, file_name)

    client = _get_gemini_client()
    quiz, completion = client.chat.completions.create_with_completion(
        response_model=DocumentQuizSchema,
        messages=[
            {"role": "system", "content": DOCUMENT_SYSTEM_PROMPT},
            {"role": "user", "content": user_msg},
        ],
        generation_config={
            "max_output_tokens": 32768,
            "temperature": 0.65,
        },
        tools=[{"google_search": {}}],
    )

    input_tokens  = getattr(completion.usage_metadata, "prompt_token_count", 0) or 0
    output_tokens = getattr(completion.usage_metadata, "candidates_token_count", 0) or 0
    cost = _calc_cost(input_tokens, output_tokens, GEMINI_INPUT_COST_PER_1M, GEMINI_OUTPUT_COST_PER_1M)

    return quiz, input_tokens, output_tokens, cost
