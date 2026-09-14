from typing import Literal
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.models.database import Question, QuestionOption
from app.schemas.question import QuestionOut
from app.schemas.vocab import VocabEnrichRequest, VocabEnrichSchema, VocabGenerateRequest
from app.services.vocab_ai import generate_vocab_questions
from app.services.vocab_service import annotate_furigana, enrich_word, lookup_word

router = APIRouter(prefix="/api/vocab", tags=["vocab"])


class VocabAnswerRequest(BaseModel):
    question_id: UUID
    selected_option: Literal["A", "B", "C", "D"]


class VocabAnswerResponse(BaseModel):
    is_correct: bool
    correct_option: Literal["A", "B", "C", "D"]
    explanation: str


@router.post("/generate-questions", response_model=list[QuestionOut])
async def generate(request: VocabGenerateRequest, db: Session = Depends(get_db)):
    try:
        return await generate_vocab_questions(db, request)
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))


@router.get("/lookup")
def lookup(q: str = Query(..., min_length=1)):
    results = lookup_word(q)
    if not results:
        raise HTTPException(status_code=404, detail=f"Không tìm thấy '{q}'")
    return results


@router.get("/furigana")
def furigana(text: str = Query(..., min_length=1, max_length=500)):
    """
    Tokenize câu tiếng Nhật và trả về list segment với ruby annotation.
    Mỗi segment: {"text": str, "ruby": str | null}
    """
    return annotate_furigana(text)


@router.post("/ai-enrich", response_model=VocabEnrichSchema)
async def ai_enrich(request: VocabEnrichRequest):
    return await enrich_word(request)


@router.post("/check-answer", response_model=VocabAnswerResponse)
def check_answer(request: VocabAnswerRequest, db: Session = Depends(get_db)):
    question = db.query(Question).filter(Question.id == request.question_id).first()
    if question is None or question.question_type not in {"VOCAB_READING", "KANJI_IDENTIFY"}:
        raise HTTPException(status_code=404, detail="Vocabulary question was not found")

    options = db.query(QuestionOption).filter(QuestionOption.question_id == question.id).all()
    correct_option = next((option.option_key for option in options if option.is_correct), None)
    if correct_option not in {"A", "B", "C", "D"}:
        raise HTTPException(status_code=500, detail="Vocabulary question has no valid correct answer")

    return VocabAnswerResponse(
        is_correct=request.selected_option == correct_option,
        correct_option=correct_option,
        explanation=question.explanation or "",
    )