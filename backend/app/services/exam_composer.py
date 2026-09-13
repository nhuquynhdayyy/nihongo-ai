import random
import uuid
from sqlalchemy.orm import Session
from app.models.database import Exam, Question, ReadingPassage
from app.schemas.exam import ExamGenerateRequest, ExamGenerateResponse, ReadingPassageOut
from app.schemas.question import QuestionOut, QuestionOptionOut
from app.schemas.reading import ReadingGenerateRequest
from app.schemas.vocab import VocabGenerateRequest
from app.services.reading_service import generate_reading_questions
from app.services.vocab_ai import generate_vocab_questions
from app.services.grammar_ai import generate_grammar_questions_batch

# ---------------------------------------------------------------------------
# TỪ VỰNG THẬT — Gọi từ vocab_ai của Nguyên
# ---------------------------------------------------------------------------
def get_vocab_questions(db: Session, level: str, n: int) -> list[QuestionOut]:
    try:
        req = VocabGenerateRequest(jlpt_level=level, count=n, question_type="VOCAB_READING")
        questions = generate_vocab_questions(db, req)
        if len(questions) >= n:
            return questions
        return [_fake_question(f"[MOCK-VOCAB] Question {i + 1} {level}") for i in range(n)]
    except Exception:
        # Fallback dữ liệu nếu vocab service gặp lỗi hoặc hết quota
        return [_fake_question(f"[MOCK-VOCAB] Câu {i+1} cấp {level}") for i in range(n)]

# ---------------------------------------------------------------------------
# NGỮ PHÁP — Gọi từ grammar_ai của Phúc
# ---------------------------------------------------------------------------
# def get_grammar_questions(db: Session, level: str, n: int) -> list[QuestionOut]:
#     try:
#         return generate_grammar_questions_batch(level=level, count=n)
#     except Exception:
#         # Fallback dữ liệu giả lập nếu chưa có mẫu ngữ pháp trong DB hoặc AI lỗi
#         return [_fake_question(f"[MOCK-GRAMMAR] Câu {i+1} cấp {level}") for i in range(n)]
import traceback

def get_grammar_questions(db: Session, level: str, n: int) -> list[QuestionOut]:
    try:
        return generate_grammar_questions_batch(level=level, count=n)
    except Exception as e:
        print("====== LỖI RUNTIME CỦA GRAMMAR AI ======")
        traceback.print_exc()
        print("========================================")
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
# ĐỌC HIỂU THẬT — sử dụng Reading Service từ Task 3.1
# ---------------------------------------------------------------------------
def get_reading_questions(db: Session, level: str, n: int) -> tuple[list[Question], ReadingPassage | None]:
    """Trả về danh sách Question ORM objects và đối tượng ReadingPassage."""
    passage = (
        db.query(ReadingPassage)
        .filter(ReadingPassage.jlpt_level == level)
        .order_by(ReadingPassage.id)
        .first()
    )
    if not passage:
        return [], None

    request = ReadingGenerateRequest(passage_id=passage.id, num_questions=n)
    generate_reading_questions(db, request)

    questions = (
        db.query(Question)
        .filter(Question.question_type == "READING_COMPREHENSION")
        .order_by(Question.id.desc())
        .limit(n)
        .all()
    )
    return questions, passage


def compose_exam(db: Session, request: ExamGenerateRequest) -> ExamGenerateResponse:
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
    if request.skill_type == "VOCAB":
        vocab_qs = get_vocab_questions(db, request.jlpt_level, n)
        db.commit()
        return ExamGenerateResponse(
            id=composite_exam.id,
            title=composite_exam.title,
            jlpt_level=composite_exam.jlpt_level,
            skill_type=composite_exam.skill_type,
            created_at=composite_exam.created_at,
            questions=vocab_qs,
        )

    if request.skill_type == "READING":
        reading_qs_orm, passage_orm = get_reading_questions(db, request.jlpt_level, n)
        for question in reading_qs_orm:
            question.exam_id = composite_exam.id

        db.commit()
        db.refresh(composite_exam)

        passage_data = None
        if passage_orm:
            passage_data = ReadingPassageOut(
                id=passage_orm.id,
                title=passage_orm.title,
                clean_text=getattr(passage_orm, "clean_content", getattr(passage_orm, "clean_text", "")),
                clean_content=getattr(passage_orm, "clean_content", getattr(passage_orm, "clean_text", "")),
                raw_html=passage_orm.raw_html or "",
                jlpt_level=passage_orm.jlpt_level,
            )

        return ExamGenerateResponse(
            id=composite_exam.id,
            title=composite_exam.title,
            jlpt_level=composite_exam.jlpt_level,
            skill_type=composite_exam.skill_type,
            created_at=composite_exam.created_at,
            questions=[QuestionOut.model_validate(question) for question in reading_qs_orm],
            passage=passage_data,
        )

    n_each = max(1, n // 3)
    n_reading = max(0, n - 2 * n_each)

    vocab_qs = get_vocab_questions(db, request.jlpt_level, n_each)
    grammar_qs = get_grammar_questions(db, request.jlpt_level, n_each)
    reading_result = get_reading_questions(db, request.jlpt_level, n_reading)
    if isinstance(reading_result, tuple):
        reading_qs_orm, passage_orm = reading_result
    else:
        reading_qs_orm, passage_orm = reading_result, None

    for q in reading_qs_orm:
        q.exam_id = composite_exam.id

    db.commit()
    db.refresh(composite_exam)

    reading_qs = [QuestionOut.model_validate(q) for q in reading_qs_orm]
    all_questions = vocab_qs + grammar_qs + reading_qs

    passage_data = None
    if passage_orm:
        passage_data = ReadingPassageOut(
            id=passage_orm.id,
            title=passage_orm.title,
            clean_text=getattr(passage_orm, "clean_content", getattr(passage_orm, "clean_text", "")),
            clean_content=getattr(passage_orm, "clean_content", getattr(passage_orm, "clean_text", "")),
            raw_html=passage_orm.raw_html or "",
            jlpt_level=passage_orm.jlpt_level,
        )

    return ExamGenerateResponse(
        id=composite_exam.id,
        title=composite_exam.title,
        jlpt_level=composite_exam.jlpt_level,
        skill_type=composite_exam.skill_type,
        created_at=composite_exam.created_at,
        questions=all_questions,
        passage=passage_data,
    )
