import uuid

from sqlalchemy import func
from sqlalchemy.orm import Session, joinedload

from app.models.database import Exam, Question, QuestionOption
from app.schemas.exam import ExamGenerateRequest, ExamGenerateResponse
from app.schemas.question import QuestionOut, QuestionOptionOut


def _pick_questions(db, level, skill_type, n, exclude_ids=(), no_passage=False):
    if n <= 0:
        return []
    q = (
        db.query(Question)
        .join(Exam, Question.exam_id == Exam.id)
        .options(
            joinedload(Question.options),
            joinedload(Question.exam).joinedload(Exam.passage),
        )
        .filter(
            Exam.jlpt_level == level.upper(),
            Exam.skill_type == skill_type.upper(),
            Exam.is_composite.is_(False),
            Exam.is_generated_by_ai.isnot(True),
        )
    )
    if no_passage:
        q = q.filter(
            Exam.passage_id.is_(None),
            ~Question.question_type.ilike("%PASSAGE%"),
        )
    if exclude_ids:
        q = q.filter(~Question.id.in_(list(exclude_ids)))
    return q.order_by(func.random()).limit(n).all()


def _pick_reading(db: Session, level: str, n: int):
    """Lấy 1 đề đọc hiểu ngẫu nhiên, cắt còn tối đa n câu."""
    exam = (
        db.query(Exam)
        .options(
            joinedload(Exam.passage),
            joinedload(Exam.questions).joinedload(Question.options),
        )
        .filter(
            Exam.jlpt_level == level.upper(),
            Exam.skill_type == "READING",
            Exam.passage_id.isnot(None),
            Exam.is_composite.is_(False),
        )
        .order_by(func.random())
        .first()
    )
    if not exam or not exam.passage:
        return []
    qs = list(exam.questions)
    for q in qs:
        q.exam = exam  # đảm bảo q.exam.passage dùng được khi clone
    return qs[:n] if n > 0 else qs


def _clone_question(src: Question, exam_id) -> Question:
    """Copy câu hỏi + đáp án sang đề mới, kèm đoạn văn (nếu có) vào question_text."""
    text = src.question_text
    passage = src.exam.passage if src.exam else None
    body = (passage.clean_content or "") if passage else ""
    if body:
        text = f"【Bài đọc / Đoạn văn】:\n{body}\n\n【Câu hỏi】:\n{text}"

    clone = Question(
        id=uuid.uuid4(),
        exam_id=exam_id,
        question_text=text,
        question_type=src.question_type,
        correct_answer=src.correct_answer,
        explanation=src.explanation,
        evidence=src.evidence,
    )
    clone.options = [
        QuestionOption(
            id=uuid.uuid4(),
            option_key=o.option_key,
            option_text=o.option_text,
            is_correct=o.is_correct,
        )
        for o in src.options
    ]
    return clone


async def compose_exam(
    db: Session, request: ExamGenerateRequest
) -> ExamGenerateResponse:
    n = request.num_questions
    level = request.jlpt_level
    mini = request.preset == "mini"  # (1) thêm dòng này

    composite_exam = Exam(
        id=uuid.uuid4(),
        title=f"Đề thi thử {request.skill_type} - {level}",
        jlpt_level=level,
        skill_type=request.skill_type,
        is_generated_by_ai=False,
        is_composite=True,
    )
    db.add(composite_exam)
    db.flush()

    # (2) Mini: bỏ đọc hiểu; câu từ vựng/ngữ pháp thì loại câu có đoạn văn
    reading_orm = [] if mini else _pick_reading(db, level, max(1, n // 3))
    remaining = n - len(reading_orm)
    vocab_orm = _pick_questions(
        db, level, "VOCAB", remaining - remaining // 2, no_passage=mini
    )
    grammar_orm = _pick_questions(db, level, "GRAMMAR", remaining // 2, no_passage=mini)

    picked = reading_orm + vocab_orm + grammar_orm

    short = n - len(picked)
    if short > 0:
        used = {q.id for q in picked}
        for skill in ("VOCAB", "GRAMMAR"):
            # (3) thêm no_passage=mini ở đây
            extra = _pick_questions(db, level, skill, short, used, no_passage=mini)
            picked += extra
            used |= {q.id for q in extra}
            short = n - len(picked)
            if short <= 0:
                break
    if short > 0:
        print(f"[compose_exam] DB chỉ đủ {len(picked)}/{n} câu cho {level}")

    clones = [_clone_question(q, composite_exam.id) for q in picked]
    db.add_all(clones)
    db.flush()

    questions_out = [
        QuestionOut(
            id=c.id,
            question_text=c.question_text,
            question_type=c.question_type,
            options=[
                QuestionOptionOut(
                    id=o.id, option_key=o.option_key, option_text=o.option_text
                )
                for o in c.options
            ],
        )
        for c in clones
    ]

    db.commit()
    return ExamGenerateResponse(
        id=composite_exam.id,
        title=composite_exam.title,
        jlpt_level=composite_exam.jlpt_level,
        skill_type=composite_exam.skill_type,
        created_at=composite_exam.created_at,
        questions=questions_out,
        passage=None,
    )
