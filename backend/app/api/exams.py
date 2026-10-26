from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session, joinedload

from app.core.database import get_db
from app.api.auth import get_current_user
from app.models.database import Exam, ExamSubmission, Question, User
from app.services.daily_activity import record_daily_task
from app.services.weakness_service import record_item_result
from app.schemas.exam import (
    ExamGenerateRequest,
    ExamGenerateResponse,
    ExamSubmitRequest,
    ExamSubmitResponse,
    PracticeSubmitRequest,
    PracticeSubmitResponse,
    EvidenceSpan,
)
from app.services.exam_composer import compose_exam
from app.services.evidence_service import resolve_question_evidence
from app.ml.rank_evidence import ranker_instance

router = APIRouter(prefix="/api/exams", tags=["exams"])
LOCAL_TZ = timezone(timedelta(hours=7))


def _local_date(utc_naive: datetime):
    return utc_naive.replace(tzinfo=timezone.utc).astimezone(LOCAL_TZ).date()


def _weakness_type(question_type: str | None, exam_type: str) -> str:
    qt = (question_type or "").upper()
    if "KANJI" in qt:
        return "KANJI"
    if qt.startswith("VOCAB"):
        return "VOCAB"
    if qt.startswith("GRAMMAR") or qt == "SENTENCE_ORDER":
        return "GRAMMAR"
    if qt.startswith("READING"):
        return "READING"
    return {"reading": "READING", "grammar": "GRAMMAR", "vocab": "VOCAB"}.get(
        exam_type, "VOCAB"
    )


def _short_label(text: str | None) -> str:
    # Chỉ giữ phần câu hỏi, bỏ đoạn văn, cắt cho an toàn
    return (text or "").split("【Câu hỏi】:")[-1].strip()[:250]


@router.post("/generate", response_model=ExamGenerateResponse)
async def generate_exam(request: ExamGenerateRequest, db: Session = Depends(get_db)):
    return await compose_exam(db, request)


@router.post(
    "/submit-practice",
    response_model=PracticeSubmitResponse,
    status_code=status.HTTP_201_CREATED,
)
def submit_practice(
    request: PracticeSubmitRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Persist a completed ad-hoc grammar or vocabulary practice session."""
    if request.correct_count > request.total_questions:
        raise HTTPException(
            status_code=422, detail="correct_count không được lớn hơn total_questions."
        )

    calculated_score = round(request.correct_count / request.total_questions * 100, 2)
    if abs(request.score_percentage - calculated_score) > 0.01:
        raise HTTPException(
            status_code=422, detail="score_percentage không khớp với kết quả bài làm."
        )

    practice_exam = Exam(
        title=f"Luyện {request.exam_type} {request.level}",
        skill_type=request.exam_type.upper(),
        jlpt_level=request.level,
        is_generated_by_ai=True,
    )
    db.add(practice_exam)
    db.flush()

    submission = ExamSubmission(
        user_id=current_user.id,
        exam_id=practice_exam.id,
        exam_type=request.exam_type.lower(),
        total_questions=request.total_questions,
        correct_count=request.correct_count,
        score=calculated_score,
        duration_seconds=request.time_spent_seconds,
        submitted_at=datetime.utcnow(),
    )
    db.add(submission)
    record_daily_task(
        db,
        current_user.id,
        "practice",
        target=1,
        task_date=_local_date(submission.submitted_at),
    )
    db.commit()
    db.refresh(submission)

    return {
        "submission_id": submission.id,
        "exam_type": submission.exam_type,
        "total_questions": submission.total_questions,
        "correct_count": submission.correct_count,
        "score": float(submission.score),
        "duration_seconds": submission.duration_seconds,
        "submitted_at": submission.submitted_at,
    }


@router.post(
    "/submit", response_model=ExamSubmitResponse, status_code=status.HTTP_200_OK
)
def submit_exam(
    request: ExamSubmitRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    exam = (
        db.query(Exam)
        .options(
            joinedload(Exam.passage),
            joinedload(Exam.questions).joinedload(Question.options),
        )
        .filter(Exam.id == request.exam_id)
        .first()
    )
    if exam is None:
        raise HTTPException(status_code=404, detail="Không tìm thấy đề thi.")

    # 👈 Chuẩn hóa về chữ thường xuyên suốt
    exam_type = request.exam_type.lower()
    if exam.skill_type.lower() != exam_type:
        raise HTTPException(
            status_code=400,
            detail="exam_type không khớp với loại đề thi.",
        )

    answer_ids = [answer.question_id for answer in request.answers]
    if len(answer_ids) != len(set(answer_ids)):
        raise HTTPException(
            status_code=400, detail="Mỗi câu hỏi chỉ được gửi một đáp án."
        )

    questions_by_id = {question.id: question for question in exam.questions}
    invalid_ids = [
        question_id for question_id in answer_ids if question_id not in questions_by_id
    ]
    if invalid_ids:
        raise HTTPException(
            status_code=400,
            detail="Có answer_id không thuộc đề thi này hoặc không tồn tại.",
        )

    answers_by_id = {
        answer.question_id: answer.selected_option for answer in request.answers
    }
    submitted_at = datetime.utcnow()
    duration_seconds = 0
    if request.started_at is not None:
        started_at = request.started_at
        if started_at.tzinfo is not None:
            started_at = started_at.astimezone(timezone.utc).replace(tzinfo=None)
        if started_at > submitted_at:
            raise HTTPException(
                status_code=400, detail="started_at không được ở tương lai."
            )
        duration_seconds = max(0, int((submitted_at - started_at).total_seconds()))

    passage_content = ""
    if exam.passage:
        passage_content = exam.passage.clean_content or exam.passage.clean_text or ""

    results = []
    correct_count = 0
    for question in sorted(exam.questions, key=lambda item: str(item.id)):
        correct_option_obj = next(
            (option for option in question.options if option.is_correct),
            None,
        )
        if correct_option_obj is None:
            raise HTTPException(
                status_code=500,
                detail=f"Câu hỏi {question.id} chưa có đáp án đúng trong DB.",
            )

        correct_option = correct_option_obj.option_key
        correct_option_text = correct_option_obj.option_text or ""

        selected_option = answers_by_id.get(question.id)
        is_correct = selected_option is not None and selected_option == correct_option
        if is_correct:
            correct_count += 1

        evidence_str = resolve_question_evidence(
            question.question_text,
            question.evidence,
            passage_content if passage_content else None,
        )

        evidence_spans_list = []
        if exam_type == "reading" and passage_content:
            try:
                bert_res = ranker_instance.rank_evidence(
                    context=passage_content,
                    question=question.question_text,
                    correct_answer=correct_option_text,
                    top_k=3,
                )
                evidence_spans_list = [
                    EvidenceSpan(
                        start=item["start"],
                        end=item["end"],
                        text=item["text"],
                        score=item["score"],
                    )
                    for item in bert_res.get("evidence_spans", [])
                ]
                if not evidence_str and evidence_spans_list:
                    evidence_str = " ／ ".join(sp.text for sp in evidence_spans_list)
            except Exception as e:
                print(f"[BERT Evidence Error] {e}")

        results.append(
            {
                "question_id": question.id,
                "selected_option": selected_option,
                "correct_option": correct_option,
                "is_correct": is_correct,
                "explanation": question.explanation,
                "evidence": evidence_str,
                "evidence_spans": evidence_spans_list,
            }
        )

        # 👈 Phân loại điểm yếu chuẩn từng câu trong đề MIXED
        weakness_type = _weakness_type(question.question_type, exam_type)
        record_item_result(
            db=db,
            user_id=current_user.id,
            item_type=weakness_type,
            item_id=question.id,
            item_label=_short_label(question.question_text),
            is_correct=is_correct,
        )

    total_questions = len(results)
    score = round(correct_count / total_questions * 100, 2) if total_questions else 0.0

    # 👈 Lưu chữ thường exam_type ('mixed')
    submission = ExamSubmission(
        user_id=current_user.id,
        exam_id=exam.id,
        exam_type=exam_type,
        total_questions=total_questions,
        correct_count=correct_count,
        score=score,
        duration_seconds=duration_seconds,
        submitted_at=submitted_at,
    )
    db.add(submission)

    if exam_type == "reading":
        record_daily_task(
            db,
            current_user.id,
            "reading",
            target=1,
            task_date=_local_date(submitted_at),
        )
    elif exam_type in {"grammar", "vocab", "mixed"}:
        record_daily_task(
            db,
            current_user.id,
            "practice",
            target=1,
            task_date=_local_date(submitted_at),
        )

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
