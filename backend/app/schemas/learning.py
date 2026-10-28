from datetime import datetime
from enum import Enum
from typing import Any, Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field


class LearningStage(str, Enum):
    intro = "intro"
    mcq = "mcq"
    rmcq = "rmcq"
    listen = "listen"
    type = "type"


class LearningSessionStartIn(BaseModel):
    level: str = Field(..., pattern=r"^N[1-5]$")
    lesson_id: str = Field(..., min_length=1, max_length=100)
    batch_size: int = Field(default=8, ge=1, le=8)
    client_key: str | None = Field(default=None, min_length=1, max_length=100)


class LearningMnemonicIn(BaseModel):
    level: str = Field(..., pattern=r"^N[1-5]$")
    lesson_id: str = Field(..., min_length=1, max_length=100)
    word_id: str = Field(..., min_length=1, max_length=255)
    mnemonic: str = Field(default="", max_length=1000)


class LearningItemOut(BaseModel):
    id: str
    level: str
    group_id: str
    source: str
    word: str
    furigana: str | None = None
    romaji: str | None = None
    meaning_vi: str
    examples: list[dict[str, Any]] = Field(default_factory=list)
    tips: str | None = None
    mnemonic_tip: str | None = None
    audio_url: str | None = None


class LearningSessionItemOut(BaseModel):
    session_item_id: UUID
    word_id: str
    item_order: int
    stage: LearningStage
    status: str
    known_before: bool
    item: LearningItemOut


class LearningQuestionOut(BaseModel):
    session_item_id: UUID
    word_id: str
    stage: LearningStage
    item: LearningItemOut
    options: list[str] = Field(default_factory=list, max_length=4)
    position: int
    total: int


class LearningStepOut(BaseModel):
    step_id: str
    session_item_id: UUID
    word_id: str
    phase: int
    batch_index: int | None = None
    stage: LearningStage
    status: str
    item: LearningItemOut
    options: list[str] = Field(default_factory=list, max_length=4)
    position: int
    total: int


class LearningSummaryOut(BaseModel):
    xp_earned: int
    known_count: int
    learning_count: int
    known_before_count: int
    max_combo: int
    review_count: int = 0


class LearningLessonProgressOut(BaseModel):
    lesson_id: str
    status: Literal["completed", "current", "locked"]
    total_items: int
    known_items: int
    known_word_ids: list[str] = Field(default_factory=list)
    learning_word_ids: list[str] = Field(default_factory=list)
    is_unlocked: bool
    is_completed: bool
    sessions_completed: int = 0
    sessions_per_chunk: int = 1
    current_chunk: int = 0
    chunk_count: int = 1
    chunk_session_index: int = 0
    streak: int = 0


class LearningSessionOut(BaseModel):
    id: UUID
    level: str
    lesson_id: str
    batch_size: int
    status: str
    xp_earned: int
    current_combo: int
    max_combo: int
    total_steps: int
    completed_steps: int
    chunk_index: int
    chunk_session_index: int
    chunk_session_count: int = 1
    started_at: datetime
    items: list[LearningSessionItemOut]
    current_question: LearningQuestionOut | None = None
    steps: list[LearningStepOut] = Field(default_factory=list)
    summary: LearningSummaryOut | None = None


class LearningAnswerIn(BaseModel):
    session_item_id: UUID
    stage: LearningStage
    action: Literal["answer", "continue", "known"] = "answer"
    answer: str = Field(default="", max_length=500)
    client_event_id: str = Field(..., min_length=1, max_length=100)


class LearningAnswerOut(BaseModel):
    correct: bool | None
    xp_awarded: int
    combo: int
    session_status: str
    completed_items: int
    total_items: int
    next_question: LearningQuestionOut | None = None
    summary: LearningSummaryOut | None = None
    next_step: LearningStepOut | None = None
    session_progress: float = 0
    chunk_progress: float = 0

