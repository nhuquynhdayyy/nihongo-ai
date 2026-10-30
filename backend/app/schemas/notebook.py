from datetime import datetime
from typing import Optional
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator


class NotebookAddRequest(BaseModel):
    word_id: Optional[UUID] = None
    vocab_word: Optional[str] = Field(default=None, min_length=1)
    vocab_reading: Optional[str] = None
    vocab_meaning: Optional[str] = None
    jlpt_level: Optional[str] = None

    @field_validator("jlpt_level", mode="before")
    @classmethod
    def normalize_jlpt(cls, value):
        if not value or not isinstance(value, str):
            return None
        upper = value.strip().upper()
        return upper if upper in {"N1", "N2", "N3", "N4", "N5"} else None

    @model_validator(mode="after")
    def require_word_or_id(self):
        if not self.vocab_word and not self.word_id:
            raise ValueError("Cần word_id hoặc vocab_word")
        return self


class NotebookEntryOut(BaseModel):
    id: UUID
    vocabulary_id: Optional[UUID] = None
    vocab_word: str
    vocab_reading: Optional[str] = None
    vocab_meaning: Optional[str] = None
    jlpt_level: Optional[str] = None
    is_memorized: bool
    is_hard: bool
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class NotebookListResponse(BaseModel):
    items: list[NotebookEntryOut]
    total: int
    page: int
    page_size: int
    counts: dict[str, int]
