from uuid import UUID
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session, joinedload
from sqlalchemy.sql.expression import func
from app.core.database import get_db
from app.models.database import Question, ReadingPassage
from app.schemas.reading import ReadingGenerateRequest, ReadingPassageOut
from app.schemas.question import QuestionOut
from app.services.reading_service import generate_reading_questions

router = APIRouter(prefix="/api/reading", tags=["reading"])


class ReadingAnswerIn(BaseModel):
    question_id: UUID
    selected_option: str = Field(..., pattern="^[ABCD]$")


class ReadingSubmitIn(BaseModel):
    exam_id: UUID | None = None
    answers: list[ReadingAnswerIn] = Field(..., min_length=1)


class ReadingReviewOut(BaseModel):
    question_id: UUID
    is_correct: bool
    correct_option: str
    explanation: str | None = None
    evidence: str | None = None


class ReadingSubmitOut(BaseModel):
    total: int
    correct: int
    percentage: int
    results: list[ReadingReviewOut]


@router.get("/passages", response_model=list[ReadingPassageOut])
def get_sample_passages(db: Session = Depends(get_db)):
    return db.query(ReadingPassage).order_by(func.random()).limit(10).all()


@router.post("/generate-questions", response_model=list[QuestionOut])
async def generate(request: ReadingGenerateRequest, db: Session = Depends(get_db)):
    try:
        return await generate_reading_questions(db, request)
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))


@router.post("/submit", response_model=ReadingSubmitOut)
def submit(request: ReadingSubmitIn, db: Session = Depends(get_db)):
    question_ids = [answer.question_id for answer in request.answers]
    if len(set(question_ids)) != len(question_ids):
        raise HTTPException(status_code=400, detail="Mỗi câu hỏi chỉ được nộp một đáp án.")

    # Dùng joinedload để load sẵn toàn bộ options kèm theo câu hỏi
    questions = (
        db.query(Question)
        .options(joinedload(Question.options))
        .filter(Question.id.in_(question_ids))
        .all()
    )
    
    questions_by_id = {question.id: question for question in questions}
    missing_ids = [question_id for question_id in question_ids if question_id not in questions_by_id]
    if missing_ids:
        raise HTTPException(status_code=404, detail="Không tìm thấy câu hỏi trong bài đọc.")

    results = []
    for answer in request.answers:
        question = questions_by_id[answer.question_id]
        
        # Tìm key của option có is_correct == True
        correct = next((option.option_key for option in question.options if option.is_correct), None)
        if correct is None:
            raise HTTPException(status_code=500, detail=f"Câu hỏi {question.id} chưa có đáp án đúng trong DB.")

        results.append(ReadingReviewOut(
            question_id=question.id,
            is_correct=(answer.selected_option == correct),
            correct_option=correct,
            explanation=question.explanation,
            evidence=question.evidence,
        ))

    correct_count = sum(result.is_correct for result in results)
    return ReadingSubmitOut(
        total=len(results),
        correct=correct_count,
        percentage=round(correct_count / len(results) * 100),
        results=results,
    )