import random
import traceback
import uuid
from sqlalchemy import func
from sqlalchemy.orm import Session, joinedload
from app.models.database import Exam, Question, QuestionOption, ReadingPassage
from app.schemas.exam import ExamGenerateRequest, ExamGenerateResponse, ReadingPassageOut
from app.schemas.question import QuestionOut, QuestionOptionOut
from app.schemas.reading import ReadingGenerateRequest
from app.schemas.vocab import VocabGenerateRequest
from app.services.reading_service import generate_reading_questions
from app.services.vocab_ai import generate_vocab_questions
from app.services.grammar_ai import generate_grammar_questions_batch


# =====================================================================
# PHẦN TỪ VỰNG (VOCAB) - GIỮ NGUYÊN LOGIC CŨ
# =====================================================================
async def get_vocab_questions(db: Session, level: str, n: int) -> list[QuestionOut]:
    try:
        req = VocabGenerateRequest(jlpt_level=level, count=n, question_type="VOCAB_READING")
        questions = await generate_vocab_questions(db, req)
        if len(questions) >= n:
            return questions
        return [_fake_question(f"[MOCK-VOCAB] Question {i + 1} {level}") for i in range(n)]
    except Exception:
        return [_fake_question(f"[MOCK-VOCAB] Câu {i+1} cấp {level}") for i in range(n)]


# =====================================================================
# PHẦN NGỮ PHÁP (GRAMMAR) - GIỮ NGUYÊN LOGIC CŨ
# =====================================================================
async def get_grammar_questions(db: Session, level: str, n: int) -> list[QuestionOut]:
    try:
        return await generate_grammar_questions_batch(level=level, count=n)
    except Exception:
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
        options=options,
    )


# =====================================================================
# PHẦN ĐỌC HIỂU (READING) - SỬA LẠI: BỐC TRỰC TIẾP TỪ DATABASE
# =====================================================================
async def get_reading_questions(db: Session, level: str, n: int) -> tuple[list[Question], ReadingPassage | None]:
    """
    Lấy ngẫu nhiên 1 đề bài đọc kèm toàn bộ câu hỏi và đáp án từ Database
    """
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
        )
        .order_by(func.random())
        .first()
    )

    if not exam or not exam.passage:
        return [], None

    questions = exam.questions
    if n > 0 and len(questions) > n:
        questions = questions[:n]

    return questions, exam.passage


# =====================================================================
# SOẠN ĐỀ (COMPOSE EXAM) - TÍCH HỢP READING TỪ DB
# =====================================================================
async def compose_exam(db: Session, request: ExamGenerateRequest) -> ExamGenerateResponse:
    composite_exam = Exam(
        id=uuid.uuid4(),
        title=f"Đề tổng hợp {request.skill_type} - {request.jlpt_level}",
        jlpt_level=request.jlpt_level,
        skill_type=request.skill_type,
        is_generated_by_ai=False,
    )
    db.add(composite_exam)
    db.flush()

    n = request.num_questions

    # 1. KỸ NĂNG VOCAB (Giữ nguyên luồng cũ)
    if request.skill_type == "VOCAB":
        vocab_qs = await get_vocab_questions(db, request.jlpt_level, n)
        db.commit()
        return ExamGenerateResponse(
            id=composite_exam.id,
            title=composite_exam.title,
            jlpt_level=composite_exam.jlpt_level,
            skill_type=composite_exam.skill_type,
            created_at=composite_exam.created_at,
            questions=vocab_qs,
        )

    # 2. KỸ NĂNG READING (Bốc từ DB, format đúng QuestionOut schema)
    if request.skill_type == "READING":
        reading_qs_orm, passage_orm = await get_reading_questions(db, request.jlpt_level, n)

        questions_out = []
        for q in reading_qs_orm:
            options_out = [
                QuestionOptionOut(
                    id=opt.id,
                    option_key=opt.option_key,
                    option_text=opt.option_text,
                )
                for opt in q.options
            ]
            questions_out.append(
                QuestionOut(
                    id=q.id,
                    question_text=q.question_text,
                    question_type=q.question_type,
                    options=options_out,
                )
            )

        passage_data = None
        if passage_orm:
            clean_txt = getattr(passage_orm, "clean_content", getattr(passage_orm, "clean_text", ""))
            passage_data = ReadingPassageOut(
                id=passage_orm.id,
                title=passage_orm.title,
                clean_text=clean_txt,
                clean_content=clean_txt,
                raw_html=passage_orm.raw_html or "",
                jlpt_level=passage_orm.jlpt_level,
            )

        db.commit()
        return ExamGenerateResponse(
            id=composite_exam.id,
            title=composite_exam.title,
            jlpt_level=composite_exam.jlpt_level,
            skill_type=composite_exam.skill_type,
            created_at=composite_exam.created_at,
            questions=questions_out,
            passage=passage_data,
        )

    # 3. KỸ NĂNG TỔNG HỢP (Vocab/Grammar giữ nguyên AI, Reading bốc từ DB)
    n_each = max(1, n // 3)
    n_reading = max(1, n - 2 * n_each)

    vocab_qs = await get_vocab_questions(db, request.jlpt_level, n_each)
    grammar_qs = await get_grammar_questions(db, request.jlpt_level, n_each)
    reading_qs_orm, passage_orm = await get_reading_questions(db, request.jlpt_level, n_reading)

    reading_qs = []
    for q in reading_qs_orm:
        options_out = [
            QuestionOptionOut(
                id=opt.id,
                option_key=opt.option_key,
                option_text=opt.option_text,
            )
            for opt in q.options
        ]
        reading_qs.append(
            QuestionOut(
                id=q.id,
                question_text=q.question_text,
                question_type=q.question_type,
                options=options_out,
            )
        )

    all_questions = vocab_qs + grammar_qs + reading_qs

    passage_data = None
    if passage_orm:
        clean_txt = getattr(passage_orm, "clean_content", getattr(passage_orm, "clean_text", ""))
        passage_data = ReadingPassageOut(
            id=passage_orm.id,
            title=passage_orm.title,
            clean_text=clean_txt,
            clean_content=clean_txt,
            raw_html=passage_orm.raw_html or "",
            jlpt_level=passage_orm.jlpt_level,
        )

    db.commit()
    return ExamGenerateResponse(
        id=composite_exam.id,
        title=composite_exam.title,
        jlpt_level=composite_exam.jlpt_level,
        skill_type=composite_exam.skill_type,
        created_at=composite_exam.created_at,
        questions=all_questions,
        passage=passage_data,
    )