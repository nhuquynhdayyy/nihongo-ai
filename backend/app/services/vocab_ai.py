import random
import uuid

from sqlalchemy.orm import Session

from app.core.ai import generate_structured_ai
from app.core.validators import validate_single_correct_answer, ValidationError
from app.models.database import ReadingPassage, Exam, Question, QuestionOption
from app.schemas.question import QuestionOut
from app.schemas.vocab import VocabDistractorSchema, VocabGenerateRequest
from app.services.nlp_tokenizer import process_passage

OPTION_KEYS = ["A", "B", "C", "D"]


def _collect_candidates(db: Session, jlpt_level: str) -> list[dict]:
    """
    Duyệt toàn bộ bài đọc, chạy qua process_passage() (NLP tokenizer) để lấy
    các từ vựng đã được đối chiếu đúng cấp độ JLPT yêu cầu. Loại trùng theo
    dictionary_form để đảm bảo mỗi từ chỉ xuất hiện 1 lần trong 1 lần gọi.
    """
    passages = db.query(ReadingPassage).all()

    candidates: list[dict] = []
    seen: set[str] = set()
    for passage in passages:
        words = process_passage(passage.id, db)
        for item in words:
            if item["jlpt_level"] != jlpt_level:
                continue
            if item["dictionary_form"] in seen:
                continue
            seen.add(item["dictionary_form"])
            candidates.append(item)

    return candidates


def _resolve_correct_answer(word: dict, question_type: str) -> tuple[str, str]:
    """
    Trả về (correct_answer, question_text) — KHÔNG do AI sinh.

    question_text là NGUYÊN câu context_sentence (định dạng JLPT thật), với
    vị trí xuất hiện của "word" (mặt chữ gốc trong bài) được thay bằng đáp
    án còn lại và gạch chân bằng <u>...</u>:
      - VOCAB_READING: thay bằng dictionary_form (Hán tự đầy đủ).
      - KANJI_IDENTIFY: thay bằng reading (Hiragana).
    Không kèm thêm câu hỏi tiếng Việt lặp lại — Frontend hiển thị hướng dẫn
    chung theo question_type ở đầu mục, không lặp lại từng câu.
    """
    if question_type == "VOCAB_READING":
        correct_answer = word["reading"]
        blank_replacement = word["dictionary_form"]
    else:  # KANJI_IDENTIFY
        correct_answer = word["dictionary_form"]
        blank_replacement = word["reading"]

    question_text = word["context_sentence"].replace(
        word["word"], f"<u>{blank_replacement}</u>", 1
    )
    return correct_answer, question_text


def _build_prompt(word: dict, question_type: str, correct_answer: str) -> str:
    return f"""Cho từ vựng tiếng Nhật sau (cấp độ JLPT {word['jlpt_level']}):
- Dictionary form (chữ Hán): {word['dictionary_form']}
- Reading (Hiragana): {word['reading']}
- Từ loại: {word['pos']}

Đây là câu hỏi trắc nghiệm loại "{question_type}". Đáp án ĐÚNG đã được xác
định sẵn là: "{correct_answer}" — KHÔNG lặp lại giá trị này trong kết quả.

Nhiệm vụ: sinh đúng 3 đáp án SAI (wrong_options), hợp lý và dễ gây nhầm lẫn
với đáp án đúng (cách đọc gần giống, cùng bộ thủ Hán tự, nghĩa liên quan —
không random vô nghĩa), kèm 1 giải thích ngắn bằng tiếng Việt vì sao đáp án
đúng ở trên là đúng.

YÊU CẦU BẮT BUỘC:
- Không đáp án sai nào được trùng với đáp án đúng "{correct_answer}".
- 3 đáp án sai không được trùng lặp nội dung lẫn nhau."""


def generate_vocab_questions(db: Session, request: VocabGenerateRequest) -> list[QuestionOut]:
    candidates = _collect_candidates(db, request.jlpt_level)
    if len(candidates) < request.num_questions:
        raise ValueError(
            f"Không đủ từ vựng cấp độ {request.jlpt_level} để sinh "
            f"{request.num_questions} câu hỏi (chỉ tìm được {len(candidates)} từ ứng viên "
            "trong reading_passages hiện có). Hãy crawl thêm bài đọc hoặc giảm num_questions."
        )

    chosen_words = random.sample(candidates, request.num_questions)

    new_exam = Exam(
        id=uuid.uuid4(),
        title=f"Luyện từ vựng/Hán tự {request.jlpt_level}",
        skill_type="VOCAB",
        jlpt_level=request.jlpt_level,
        is_generated_by_ai=True,
    )
    db.add(new_exam)
    db.flush()  # có exam.id để gắn Question trong cùng transaction

    saved_questions: list[Question] = []
    for word in chosen_words:
        correct_answer, question_text = _resolve_correct_answer(word, request.question_type)

        # AI chỉ sinh phần "khó": 3 đáp án sai + giải thích.
        # Đáp án đúng lấy thẳng từ nlp_tokenizer ở bước trên, KHÔNG do AI sinh ra.
        try:
            ai_result: VocabDistractorSchema = generate_structured_ai(
                prompt=_build_prompt(word, request.question_type, correct_answer),
                response_schema=VocabDistractorSchema,
                temperature=0.2,
            )
        except Exception:
            # Lỗi gọi AI (rate limit / network / JSON không hợp lệ...) -> bỏ qua từ này
            continue

        all_options = [correct_answer, *ai_result.wrong_options]
        random.shuffle(all_options)
        options_map = dict(zip(OPTION_KEYS, all_options))
        correct_key = OPTION_KEYS[all_options.index(correct_answer)]

        # Lớp 3 kiểm soát hallucination: đáp án không rỗng, không trùng lặp nội dung
        try:
            validate_single_correct_answer(options=options_map, correct_key=correct_key)
        except ValidationError:
            continue

        db_question = Question(
            id=uuid.uuid4(),
            exam_id=new_exam.id,
            question_text=question_text,
            question_type=request.question_type,
            explanation=ai_result.explanation,
        )
        for key in OPTION_KEYS:
            db_question.options.append(
                QuestionOption(
                    id=uuid.uuid4(),
                    option_key=key,
                    option_text=options_map[key],
                    is_correct=(key == correct_key),
                )
            )

        db.add(db_question)
        saved_questions.append(db_question)

    db.commit()

    for q in saved_questions:
        db.refresh(q)

    return [QuestionOut.model_validate(q) for q in saved_questions]