from typing import Any, Literal
from pydantic import BaseModel, ConfigDict


class CurriculumItem(BaseModel):
    model_config = ConfigDict(extra="allow")
    id: str
    kind: Literal["vocab", "grammar", "kana"]
    level: str | None = None
    source: str
    source_file: str
    source_index: int
    group_id: str
    group_title: str
    lesson_raw: str | int | None = None
    lesson_number: int | None = None
    word: str | None = None
    furigana: str | None = None
    romaji: str | None = None
    meaning_vi: str | None = None
    examples: list[dict[str, Any]] = []
    tips: str | None = None
    grammar_point: str | None = None
    structure: str | None = None
    alphabet_type: str | None = None
    character: str | None = None
    category: str | None = None
    subcategory: str | None = None
    audio_url: str | None = None
    mnemonic_tip: str | None = None
    homograph_group: str | None = None
    siblings: list[str] = []
    confusable_ids: list[str] = []
    blank_ok: bool = False
    blank_sentence_indices: list[int] = []
    raw: dict[str, Any] = {}
