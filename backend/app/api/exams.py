from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session, joinedload

from app.core.database import get_db
from app.api.auth import get_current_user
from app.models.database import Exam, ExamSubmission, Question, User
from app.schemas.exam import (
    ExamGenerateRequest,
    ExamGenerateResponse,
    ExamSubmitRequest,
    ExamSubmitResponse,
)
from app.services.exam_composer import compose_exam
from app.services.evidence_service import resolve_question_evidence

router = APIRouter(prefix="/api/exams", tags=["exams"])

@router.post("/generate", response_model=ExamGenerateResponse)
async def generate_exam(request: ExamGenerateRequest, db: Session = Depends(get_db)):
    return await compose_exam(db, request)


@router.post("/submit", response_model=ExamSubmitResponse, status_code=status.HTTP_200_OK)
def submit_exam(
    request: ExamSubmitRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Grade an exam from database truth and persist one immutable submission."""
    exam = (
        db.query(Exam)
        .options(joinedload(Exam.passage), joinedload(Exam.questions).joinedload(Question.options))
        .filter(Exam.id == request.exam_id)
        .first()
    )
    if exam is None:
        raise HTTPException(status_code=404, detail="Không tìm thấy đề thi.")

    expected_exam_type = exam.skill_type.lower()
    if expected_exam_type != request.exam_type:
        raise HTTPException(
            status_code=400,
            detail="exam_type không khớp với loại đề thi.",
        )

    answer_ids = [answer.question_id for answer in request.answers]
    if len(answer_ids) != len(set(answer_ids)):
        raise HTTPException(status_code=400, detail="Mỗi câu hỏi chỉ được gửi một đáp án.")

    questions_by_id = {question.id: question for question in exam.questions}
    invalid_ids = [question_id for question_id in answer_ids if question_id not in questions_by_id]
    if invalid_ids:
        raise HTTPException(
            status_code=400,
            detail="Có answer_id không thuộc đề thi này hoặc không tồn tại.",
        )

    answers_by_id = {answer.question_id: answer.selected_option for answer in request.answers}
    submitted_at = datetime.utcnow()
    duration_seconds = 0
    if request.started_at is not None:
        started_at = request.started_at
        if started_at.tzinfo is not None:
            started_at = started_at.astimezone(timezone.utc).replace(tzinfo=None)
        if started_at > submitted_at:
            raise HTTPException(status_code=400, detail="started_at không được ở tương lai.")
        duration_seconds = max(0, int((submitted_at - started_at).total_seconds()))

    results = []
    correct_count = 0
    for question in sorted(exam.questions, key=lambda item: str(item.id)):
        correct_option = next(
            (option.option_key for option in question.options if option.is_correct),
            None,
        )
        if correct_option is None:
            raise HTTPException(
                status_code=500,
                detail=f"Câu hỏi {question.id} chưa có đáp án đúng trong DB.",
            )

        selected_option = answers_by_id.get(question.id)
        is_correct = selected_option is not None and selected_option == correct_option
        if is_correct:
            correct_count += 1
        results.append(
            {
                "question_id": question.id,
                "selected_option": selected_option,
                "correct_option": correct_option,
                "is_correct": is_correct,
                "explanation": question.explanation,
                "evidence": resolve_question_evidence(
                    question.question_text,
                    question.evidence,
                    exam.passage.clean_content if exam.passage else None,
                ),
            }
        )

    total_questions = len(results)
    score = round(correct_count / total_questions * 100, 2) if total_questions else 0.0
    submission = ExamSubmission(
        user_id=current_user.id,
        exam_id=exam.id,
        exam_type=request.exam_type,
        total_questions=total_questions,
        correct_count=correct_count,
        score=score,
        duration_seconds=duration_seconds,
        submitted_at=submitted_at,
    )
    db.add(submission)
    db.commit()
    db.refresh(submission)

    return {
        "submission_id": submission.id,
        "exam_id": exam.id,
        "exam_type": submission.exam_type,
        "total_questions": total_questions,
        "correct_count": correct_count,
        "score": float(submission.score),
        "duration_seconds": duration_seconds,
        "submitted_at": submission.submitted_at,
        "results": results,
        "total": total_questions,
        "correct": correct_count,
        "percentage": round(score),
    }
