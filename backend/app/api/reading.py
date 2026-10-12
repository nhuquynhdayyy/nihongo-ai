from typing import Optional
from uuid import UUID
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session, joinedload
from sqlalchemy.sql.expression import func

from app.core.database import get_db
from app.models.database import Exam, Question, ReadingPassage
from app.schemas.reading import ReadingGenerateRequest, ReadingPassageOut
from app.schemas.question import QuestionOut
from app.services.reading_service import generate_reading_questions
from app.services.evidence_service import resolve_question_evidence
from app.ml.rank_evidence import ranker_instance

router = APIRouter(prefix="/api/reading", tags=["reading"])


class ReadingAnswerIn(BaseModel):
    question_id: UUID
    selected_option: str = Field(..., pattern="^[ABCD]$")


class ReadingSubmitIn(BaseModel):
    exam_id: UUID | None = None
    answers: list[ReadingAnswerIn] = Field(..., min_length=1)


class EvidenceSpan(BaseModel):
    start: int
    end: int
    text: str
    score: float


class ReadingReviewOut(BaseModel):
    question_id: UUID
    is_correct: bool
    correct_option: str
    explanation: str | None = None
    evidence: str | None = None
    evidence_spans: list[EvidenceSpan] = []


class ReadingSubmitOut(BaseModel):
    total: int
    correct: int
    percentage: int
    results: list[ReadingReviewOut]


class ReadingPracticeRequest(BaseModel):
    level: str = Field(default="N3", description="Cấp độ JLPT: N1, N2, N3, N4, N5")
    question_type: Optional[str] = Field(default="ALL", description="Dạng bài đọc hiểu")


class DirectEvidenceRequest(BaseModel):
    passage_text: str
    question_text: str
    correct_option: str
    top_k: Optional[int] = 3


class DirectEvidenceResponse(BaseModel):
    evidence_spans: list[EvidenceSpan]
    ranked_sentences: list[dict]


@router.post("/practice-exam")
def get_practice_exam(request: ReadingPracticeRequest, db: Session = Depends(get_db)):
    """Lấy ngẫu nhiên 1 bài đọc hiểu kèm câu hỏi từ database theo Level và Dạng bài"""
    req_level = request.level.upper()
    req_type = request.question_type or "ALL"

    query = (
        db.query(Exam)
        .options(
            joinedload(Exam.passage),
            joinedload(Exam.questions).joinedload(Question.options),
        )
        .filter(
            Exam.skill_type == "READING",
            Exam.jlpt_level == req_level,
            Exam.passage_id.isnot(None),
        )
    )

    if req_type != "ALL":
        query = query.join(Question, Question.exam_id == Exam.id).filter(
            Question.question_type == req_type
        )

    # Lấy ngẫu nhiên 1 bài đọc phù hợp
    exam = query.order_by(func.random()).first()

    if not exam or not exam.passage:
        raise HTTPException(
            status_code=404,
            detail=f"Chưa có bài đọc nào cho cấp độ {req_level} với dạng bài đã chọn trong database.",
        )

    # Chuyển đổi dữ liệu chuẩn giao diện frontend
    questions_data = []
    for q in sorted(exam.questions, key=lambda x: str(x.id)):
        correct_opt = next((opt.option_key for opt in q.options if opt.is_correct), None)
        questions_data.append({
            "id": str(q.id),
            "question_text": q.question_text,
            "question_type": q.question_type,
            "explanation": q.explanation,
            "evidence": resolve_question_evidence(q.question_text, q.evidence, exam.passage.clean_content),
            "correct_option": correct_opt,
            "options": [
                {
                    "id": str(opt.id),
                    "option_key": opt.option_key,
                    "option_text": opt.option_text,
                }
                for opt in sorted(q.options, key=lambda x: x.option_key)
            ],
        })

    return {
        "exam_id": str(exam.id),
        "passage": {
            "id": str(exam.passage.id),
            "title": exam.passage.title,
            "clean_text": exam.passage.clean_content,
            "clean_content": exam.passage.clean_content,
            "raw_html": exam.passage.raw_html,
        },
        "questions": questions_data,
    }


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

    questions = (
        db.query(Question)
        .options(joinedload(Question.options), joinedload(Question.exam).joinedload(Exam.passage))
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
        
        # Lấy option_key (A, B, C, D) và nội dung chữ của đáp án đúng
        correct_key = next((option.option_key for option in question.options if option.is_correct), None)
        correct_text = next((option.option_text for option in question.options if option.is_correct), "")

        if correct_key is None:
            raise HTTPException(status_code=500, detail=f"Câu hỏi {question.id} chưa có đáp án đúng trong DB.")

        passage_content = (
            question.exam.passage.clean_content
            if question.exam and question.exam.passage
            else ""
        )

        # Trích xuất dẫn chứng bằng mô hình BERT vừa train
        evidence_spans_data = []
        if passage_content:
            try:
                bert_res = ranker_instance.rank_evidence(
                    context=passage_content,
                    question=question.question_text,
                    correct_answer=correct_text,
                    top_k=3,
                )
                evidence_spans_data = [
                    EvidenceSpan(
                        start=item["start"],
                        end=item["end"],
                        text=item["text"],
                        score=item["score"],
                    )
                    for item in bert_res.get("evidence_spans", [])
                ]
            except Exception:
                evidence_spans_data = []

        # Ghép dẫn chứng text trả về
        evidence_str = resolve_question_evidence(
            question.question_text,
            question.evidence,
            passage_content if passage_content else None,
        )
        if not evidence_str and evidence_spans_data:
            evidence_str = " ／ ".join(sp.text for sp in evidence_spans_data)

        results.append(
            ReadingReviewOut(
                question_id=question.id,
                is_correct=(answer.selected_option == correct_key),
                correct_option=correct_key,
                explanation=question.explanation,
                evidence=evidence_str,
                evidence_spans=evidence_spans_data,
            )
        )

    correct_count = sum(result.is_correct for result in results)
    return ReadingSubmitOut(
        total=len(results),
        correct=correct_count,
        percentage=round(correct_count / len(results) * 100),
        results=results,
    )


@router.post("/extract-evidence", response_model=DirectEvidenceResponse)
def extract_evidence_direct(payload: DirectEvidenceRequest):
    """Endpoint trực tiếp cho phép truyền đoạn văn, câu hỏi và đáp án để BERT trích xuất dẫn chứng tức thì."""
    if not payload.passage_text or not payload.question_text:
        raise HTTPException(status_code=400, detail="passage_text và question_text không được để trống.")

    result = ranker_instance.rank_evidence(
        context=payload.passage_text,
        question=payload.question_text,
        correct_answer=payload.correct_option,
        top_k=payload.top_k or 3,
    )
    return result