import random
import uuid
from sqlalchemy.orm import Session
from app.models.database import Exam, Question, ReadingPassage
from app.schemas.exam import ExamGenerateRequest, ExamGenerateResponse
from app.schemas.question import QuestionOut, QuestionOptionOut
from app.services.reading_service import generate_reading_questions
from app.schemas.reading import ReadingGenerateRequest

# ---------------------------------------------------------------------------
# MOCK — thay bằng gọi service thật của Nguyên/Phúc khi họ merge PR xong.
# ---------------------------------------------------------------------------
def get_vocab_questions(db: Session, level: str, n: int) -> list[QuestionOut]:
    # TODO: thay bằng generate_vocab_questions của Nguyên
    return [_fake_question(f"[MOCK-VOCAB] Câu {i+1} cấp {level}") for i in range(n)]

def get_grammar_questions(db: Session, level: str, n: int) -> list[QuestionOut]:
    # TODO: thay bằng generate_grammar_questions của Phúc
    return [_fake_question(f"[MOCK-GRAMMAR] Câu {i+1} cấp {level}") for i in range(n)]

def _fake_question(text: str) -> QuestionOut:
    options = [
        QuestionOptionOut(id=uuid.uuid4(), option_key=k, option_text=f"{text} - {k}")
        for k in ["A", "B", "C", "D"]
    ]
    return QuestionOut(
        id=uuid.uuid4(),
        question_text=text,
        question_type="GRAMMAR_CHOICE",
        options=options
    )

# ---------------------------------------------------------------------------
# THẬT — sử dụng Reading Service từ Task 3.1
# ---------------------------------------------------------------------------
def get_reading_questions(db: Session, level: str, n: int) -> list[Question]:
    """Trả về Question ORM objects để thực hiện chuyển nhà (đổi exam_id)."""
    passage = (
        db.query(ReadingPassage)
        .filter(ReadingPassage.jlpt_level == level)
        .order_by(ReadingPassage.id)
        .first()
    )
    if not passage:
        return []

    request = ReadingGenerateRequest(passage_id=passage.id, num_questions=n)
    generate_reading_questions(db, request)

    return (
        db.query(Question)
        .filter(Question.question_type == "READING_COMPREHENSION")
        .order_by(Question.id.desc())
        .limit(n)
        .all()
    )

def compose_exam(db: Session, request: ExamGenerateRequest) -> ExamGenerateResponse:
    # 1. Tạo Exam tổng hợp
    composite_exam = Exam(
        id=uuid.uuid4(),
        title=f"Đề tổng hợp {request.skill_type} - {request.jlpt_level}",
        jlpt_level=request.jlpt_level,
        skill_type=request.skill_type,
        is_generated_by_ai=True,
    )
    db.add(composite_exam)
    db.flush()

    n = request.num_questions
    n_each = max(1, n // 3)
    n_reading = max(0, n - 2 * n_each)

    vocab_qs = get_vocab_questions(db, request.jlpt_level, n_each)
    grammar_qs = get_grammar_questions(db, request.jlpt_level, n_each)
    reading_qs_orm = get_reading_questions(db, request.jlpt_level, n_reading)

    # 2. Logic "chuyển nhà" câu hỏi reading sang đề tổng hợp
    for q in reading_qs_orm:
        q.exam_id = composite_exam.id

    db.commit()
    db.refresh(composite_exam)  # Đảm bảo lấy được created_at từ database

    reading_qs = [QuestionOut.model_validate(q) for q in reading_qs_orm]
    all_questions = vocab_qs + grammar_qs + reading_qs

    return ExamGenerateResponse(
        id=composite_exam.id,
        title=composite_exam.title,
        jlpt_level=composite_exam.jlpt_level,
        skill_type=composite_exam.skill_type,
        created_at=composite_exam.created_at,
        questions=all_questions,
    )