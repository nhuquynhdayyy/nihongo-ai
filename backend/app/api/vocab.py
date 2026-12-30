from typing import Literal
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel
from sqlalchemy.orm import Session, joinedload
from sqlalchemy.sql.expression import func

from app.core.database import get_db
from app.models.database import Exam, Question, QuestionOption
from app.schemas.question import QuestionOptionOut, QuestionOut
from app.schemas.vocab import (
    VocabEnrichRequest,
    VocabEnrichSchema,
    VocabGenerateRequest,
)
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
    # Đọc an toàn các trường dù schema dùng jlpt_level hay level, num_questions hay count
    req_level = getattr(request, "jlpt_level", None) or getattr(request, "level", "N5")
    req_count = getattr(request, "num_questions", None) or getattr(request, "count", 5)
    req_type = getattr(request, "question_type", "ALL")

    # 1. Ưu tiên lấy câu hỏi trực tiếp từ Database đã import
    query = (
        db.query(Question)
        .join(Exam, Question.exam_id == Exam.id)
        .options(joinedload(Question.options))
        .filter(
            Exam.skill_type == "VOCAB",
            Exam.jlpt_level == req_level.upper(),
            Exam.is_composite.is_(False),
            Exam.is_generated_by_ai.isnot(True),
        )
    )

    if req_type and req_type != "ALL":
        query = query.filter(Question.question_type == req_type)

    # Bỏ các câu gắn dạng không có trong đề của cấp này (vd. N5 không có WORD_FORMATION)
    if req_level.upper() != "N2":
        query = query.filter(Question.question_type != "WORD_FORMATION")
    if req_level.upper() == "N5":
        query = query.filter(Question.question_type != "VOCAB_USAGE")
    if req_level.upper() == "N1":
        query = query.filter(Question.question_type != "KANJI_IDENTIFY")

    db_questions = query.order_by(func.random()).limit(req_count).all()

    # Nếu tìm thấy câu hỏi trong Database, trả về trực tiếp ngay lập tức
    if db_questions:
        result = []
        for q in db_questions:
            result.append(
                QuestionOut(
                    id=q.id,
                    question_text=q.question_text,
                    question_type=q.question_type,
                    explanation=q.explanation,
                    options=[
                        QuestionOptionOut(
                            id=opt.id,
                            option_key=opt.option_key,
                            option_text=opt.option_text,
                        )
                        for opt in sorted(q.options, key=lambda x: x.option_key)
                    ],
                )
            )
        return result

    # 2. Nếu Database chưa có câu hỏi nào thỏa mãn, fallback sang AI tự sinh
    # AI hiện chỉ sinh đúng 2 dạng này, dạng khác sẽ bị gắn nhãn sai
    if req_type not in {"VOCAB_READING", "KANJI_IDENTIFY"} or (
        req_type == "KANJI_IDENTIFY" and req_level.upper() == "N1"
    ):
        raise HTTPException(status_code=404, detail="Chưa có câu hỏi cho dạng bài này.")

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

    # Cho phép kiểm tra đáp án cho toàn bộ 6 dạng bài Vocab
    valid_vocab_types = {
        "VOCAB_READING",
        "KANJI_IDENTIFY",
        "WORD_FORMATION",
        "VOCAB_CONTEXT",
        "SYNONYM_REPLACE",
        "VOCAB_USAGE",
    }
    if question is None or question.question_type not in valid_vocab_types:
        raise HTTPException(status_code=404, detail="Vocabulary question was not found")

    options = (
        db.query(QuestionOption).filter(QuestionOption.question_id == question.id).all()
    )
    correct_option = next(
        (option.option_key for option in options if option.is_correct), None
    )
    if correct_option not in {"A", "B", "C", "D"}:
        raise HTTPException(
            status_code=500, detail="Vocabulary question has no valid correct answer"
        )

    return VocabAnswerResponse(
        is_correct=request.selected_option == correct_option,
        correct_option=correct_option,
        explanation=question.explanation or "",
    )
