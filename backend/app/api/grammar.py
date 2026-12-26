from typing import Literal, Optional
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field, field_validator
from sqlalchemy.orm import Session, joinedload
from sqlalchemy.sql.expression import func

from app.core.database import get_db
from app.models.database import Exam, Question, QuestionOption
from app.schemas.question import QuestionOptionOut, QuestionOut
from app.services.grammar_ai import check_grammar_answer, generate_grammar_questions_batch

router = APIRouter(prefix="/api/grammar", tags=["grammar"])


class GrammarQuestionRequest(BaseModel):
    level: str = Field(default="N3", description="Cấp độ JLPT: N1, N2, N3, N4, N5")
    count: int = Field(default=5, gt=0, le=50)

    @field_validator("level")
    @classmethod
    def validate_catalog_level(cls, value: str) -> str:
        if value not in {"N3", "N4", "N5"}:
            raise ValueError("Grammar catalog supports N3, N4 and N5")
        return value
    question_type: Optional[str] = Field(default="ALL", description="Dạng bài ngữ pháp")


class GrammarAnswerRequest(BaseModel):
    question_id: UUID
    selected_option: Literal["A", "B", "C", "D"]


class GrammarAnswerResponse(BaseModel):
    is_correct: bool
    correct_option: Literal["A", "B", "C", "D"]
    explanation: str


@router.post("/generate-questions", response_model=list[QuestionOut])
async def generate_questions(request: GrammarQuestionRequest, db: Session = Depends(get_db)):
    req_level = request.level.upper()
    req_type = request.question_type or "ALL"

    # 1. Ưu tiên lấy câu hỏi ngữ pháp từ Database
    query = (
        db.query(Question)
        .join(Exam, Question.exam_id == Exam.id)
        .options(
            joinedload(Question.options),
            joinedload(Question.exam).joinedload(Exam.passage),
        )
        .filter(
            Exam.skill_type == "GRAMMAR",
            Exam.jlpt_level == req_level,
            Exam.is_composite.is_(False),
        )
    )

    if req_type != "ALL":
        query = query.filter(Question.question_type == req_type)

    db_questions = query.order_by(func.random()).limit(request.count).all()

    if db_questions:
        result = []
        for q in db_questions:
            # Nếu câu hỏi có gắn đoạn văn (GRAMMAR_PASSAGE), ghép nội dung đoạn văn lên đầu để học viên đọc bài
            display_text = q.question_text
            passage = q.exam.passage if (q.exam and q.exam.passage) else None
            if passage and passage.clean_content and q.question_type == "GRAMMAR_PASSAGE":
                display_text = (
                    f"<div class='mb-3 p-3 bg-amber-50 border-2 border-bauhaus-foreground text-xs leading-relaxed whitespace-pre-line font-normal'>"
                    f"<strong class='block font-bold mb-1 text-bauhaus-blue'>【Đoạn văn đọc hiểu ngữ pháp】</strong>"
                    f"{passage.clean_content}</div>"
                    f"<div>{q.question_text}</div>"
                )

            result.append(
                QuestionOut(
                    id=q.id,
                    question_text=display_text,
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

    # 2. Nếu Database chưa có câu hỏi nào thỏa mãn, fallback sang AI
    try:
        legacy_type = req_type.lower() if req_type in ["PARTICLE", "VERB_FORM"] else "particle"
        return await generate_grammar_questions_batch(req_level, request.count, legacy_type)
    except Exception as exc:
        raise HTTPException(
            status_code=500,
            detail=f"Could not generate grammar questions: {exc}",
        )


@router.post("/check-answer", response_model=GrammarAnswerResponse)
def check_answer(request: GrammarAnswerRequest, db: Session = Depends(get_db)):
    # 1. Kiểm tra câu hỏi trong Database trước
    question = db.query(Question).filter(Question.id == request.question_id).first()
    if question is not None:
        options = db.query(QuestionOption).filter(QuestionOption.question_id == question.id).all()
        correct_option = next((opt.option_key for opt in options if opt.is_correct), None)
        if correct_option in {"A", "B", "C", "D"}:
            return GrammarAnswerResponse(
                is_correct=request.selected_option == correct_option,
                correct_option=correct_option,
                explanation=question.explanation or "Không có giải thích chi tiết.",
            )

    # 2. Fallback sang logic in-memory / AI cũ nếu câu hỏi sinh bởi AI
    result = check_grammar_answer(request.question_id, request.selected_option)
    if result is None:
        raise HTTPException(status_code=404, detail="Grammar question was not found or has expired")

    is_correct, correct_option, explanation = result
    return GrammarAnswerResponse(
        is_correct=is_correct,
        correct_option=correct_option,
        explanation=explanation,
    )
