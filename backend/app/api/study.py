from typing import Optional

import romkan
from fastapi import APIRouter, Depends, Query
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.models.database import Vocabulary
from app.services.vocab_service import lookup_word


router = APIRouter(prefix="/api/study", tags=["study"])


class StudyExample(BaseModel):
    jp: str
    vi: str


class StudyVocabItem(BaseModel):
    id: str
    word: str
    furigana: str
    romaji: str
    meaning: str
    meaning_vi: str
    tips: Optional[str] = None
    examples: list[StudyExample] = []
    jlpt_level: str
    kanji: list[str] = []
    pos: Optional[str] = None
    hanviet: Optional[str] = None
    kanji_details: Optional[dict] = None


def _romaji(reading: str) -> str:
    try:
        return romkan.to_roma(reading or "")
    except Exception:
        return ""


def _to_study_item(item: Vocabulary) -> StudyVocabItem:
    matches = lookup_word(item.word)
    match = matches[0] if matches else {}
    examples = [
        StudyExample(jp=str(example.get("jp", "")), vi=str(example.get("vi", "")))
        for example in (item.examples or [])
        if isinstance(example, dict) and example.get("jp")
    ]
    if not examples and match.get("example_sentence"):
        examples.append(StudyExample(jp=match["example_sentence"], vi=""))

    return StudyVocabItem(
        id=str(item.id),
        word=item.word,
        furigana=item.furigana,
        romaji=item.romaji or _romaji(item.furigana),
        meaning=item.meaning_vi,
        meaning_vi=item.meaning_vi,
        tips=item.tips,
        examples=examples,
        jlpt_level=item.jlpt_level,
        kanji=match.get("kanji") or [],
        pos=item.part_of_speech or match.get("pos"),
        hanviet=match.get("hanviet"),
        kanji_details=match.get("kanji_details"),
    )


@router.get("/vocab", response_model=list[StudyVocabItem])
def get_study_vocab(
    level: str = Query(default="N5", pattern=r"^N[1-5]$"),
    lesson_id: Optional[str] = Query(default=None),
    limit: int = Query(default=30, ge=1, le=100),
    db: Session = Depends(get_db),
):
    query = db.query(Vocabulary).filter(Vocabulary.jlpt_level == level.upper())
    if lesson_id:
        query = query.filter(Vocabulary.lesson_id == lesson_id)
    return [_to_study_item(item) for item in query.order_by(Vocabulary.word).limit(limit).all()]
