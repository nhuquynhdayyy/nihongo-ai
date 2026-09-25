from datetime import datetime
from typing import Optional
from uuid import UUID
from pydantic import BaseModel, Field, ConfigDict


class NotebookAddRequest(BaseModel):
    vocab_word: str = Field(..., min_length=1, description="Từ vựng (dictionary_form)")
    vocab_reading: Optional[str] = Field(default=None, description="Cách đọc (furigana/kana)")
    vocab_meaning: Optional[str] = Field(default=None, description="Ý nghĩa")
    jlpt_level: Optional[str] = Field(default=None, pattern=r"^N[1-5]$", description="Cấp độ JLPT (N1-N5)")


class NotebookEntryOut(BaseModel):
    id: UUID
    vocab_word: str
    vocab_reading: Optional[str] = None
    vocab_meaning: Optional[str] = None
    jlpt_level: Optional[str] = None
    is_memorized: bool
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class NotebookListResponse(BaseModel):
    items: list[NotebookEntryOut]
    total: int
    page: int
    page_size: int
