from pydantic import BaseModel, Field, ConfigDict
from uuid import UUID
from datetime import datetime
from typing import Optional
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
    num_questions: int = Field(default=5, ge=1, le=20)
    topic: str | None = Field(default=None, examples=["Văn hóa công sở"])


class ExamGenerateResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: UUID
    title: str
    jlpt_level: str
    skill_type: str
    created_at: datetime
    questions: list[QuestionOut]
    passage: Optional[ReadingPassageOut] = None