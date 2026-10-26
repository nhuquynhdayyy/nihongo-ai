from pydantic import BaseModel, Field, ConfigDict
from uuid import UUID
from datetime import datetime
from typing import Literal, Optional, List
from app.schemas.question import QuestionOut


class ReadingPassageOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: Optional[UUID] = None
    title: str
    clean_text: Optional[str] = None
    clean_content: Optional[str] = None
    raw_html: Optional[str] = None
    jlpt_level: Optional[str] = None


class ExamGenerateRequest(BaseModel):
    jlpt_level: str = Field(..., pattern="^N[1-5]$", examples=["N3"])
    skill_type: str = Field(..., examples=["VOCAB", "GRAMMAR", "READING", "MIXED"])
    num_questions: int = Field(default=5, ge=1, le=100)
    topic: str | None = Field(default=None, examples=["Văn hóa công sở"])
    preset: Literal["mini", "half", "full"] | None = None


class ExamGenerateResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: UUID
    title: str
    jlpt_level: str
    skill_type: str
    created_at: datetime
    questions: list[QuestionOut]
    passage: Optional[ReadingPassageOut] = None


class ExamAnswerIn(BaseModel):
    question_id: UUID
    selected_option: Optional[Literal["A", "B", "C", "D"]] = None


class ExamSubmitRequest(BaseModel):
    exam_id: UUID
    exam_type: Literal[
        "vocab", "grammar", "reading", "mixed", "VOCAB", "GRAMMAR", "READING", "MIXED"
    ]
    answers: list[ExamAnswerIn] = Field(default_factory=list)
    started_at: Optional[datetime] = None


class PracticeSubmitRequest(BaseModel):
    """A persisted summary for the ad-hoc vocabulary/grammar practice flow."""

    exam_type: Literal["vocab", "grammar"]
    level: str = Field(..., pattern="^N[1-5]$")
    total_questions: int = Field(..., ge=1)
    correct_count: int = Field(..., ge=0)
    score_percentage: float = Field(..., ge=0, le=100)
    time_spent_seconds: int = Field(..., ge=0)


class PracticeSubmitResponse(BaseModel):
    submission_id: UUID
    exam_type: Literal["vocab", "grammar"]
    total_questions: int
    correct_count: int
    score: float
    duration_seconds: int
    submitted_at: datetime


class EvidenceSpan(BaseModel):
    start: int
    end: int
    text: str
    score: float


class ExamAnswerResult(BaseModel):
    question_id: UUID
    selected_option: Optional[Literal["A", "B", "C", "D"]] = None
    correct_option: Literal["A", "B", "C", "D"]
    is_correct: bool
    explanation: Optional[str] = None
    evidence: Optional[str] = None
    evidence_spans: Optional[List[EvidenceSpan]] = Field(default_factory=list)


class ExamSubmitResponse(BaseModel):
    submission_id: UUID
    exam_id: UUID
    exam_type: Literal["vocab", "grammar", "reading", "mixed"]
    total_questions: int
    correct_count: int
    score: float
    duration_seconds: int
    submitted_at: datetime
    results: list[ExamAnswerResult]
    # Backward-compatible aliases used by the existing reading result UI.
    total: int
    correct: int
    percentage: int
