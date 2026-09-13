import uuid
from sqlalchemy.orm import Session
from app.core.ai import ai_client
from app.core.config import settings
from app.core.validators import validate_single_correct_answer, validate_groundedness, ValidationError
from app.models.database import ReadingPassage, Question, QuestionOption, Exam
from app.schemas.reading import ReadingQuestionSetSchema, ReadingGenerateRequest
from app.schemas.question import QuestionOut

READING_SET_JSON_SCHEMA = {
    "type": "object",
    "properties": {
        "questions": {
            "type": "array",
            "items": {
                "type": "object",
                "properties": {
                    "question_text": {"type": "string"},
                    "option_a": {"type": "string"},
                    "option_b": {"type": "string"},
                    "option_c": {"type": "string"},
                    "option_d": {"type": "string"},
                    "correct_option": {"type": "string"},
                    "evidence": {"type": "string"},
                    "explanation": {"type": "string"},
                },
                "required": [
                    "question_text",
                    "option_a",
                    "option_b",
                    "option_c",
                    "option_d",
                    "correct_option",
                    "evidence",
                    "explanation",
                ],
            },
        }
    },
    "required": ["questions"],
}


def build_prompt(passage_text: str, num_questions: int) -> str:
    return f"""Đọc đoạn văn tiếng Nhật sau và tạo {num_questions} câu hỏi trắc nghiệm đọc hiểu JLPT (4 đáp án A/B/C/D).
Đoạn văn:
\"\"\"{passage_text}\"\"\"

YÊU CẦU BẮT BUỘC:
- CÂU HỎI VÀ TẤT CẢ 4 LỰA CHỌN (A, B, C, D) VIẾT 100% BẰNG TIẾNG NHẬT NGẮN GỌN.
- "evidence": Trích 1 câu NGUYÊN VĂN từ đoạn văn trên.
- "correct_option": Ký tự A, B, C hoặc D.
- "explanation": 1 câu tiếng Việt ngắn gọn giải thích lý do (dưới 25 từ). TUYỆT ĐỐI CẤM TIẾNG TRUNG."""


async def generate_reading_questions(db: Session, request: ReadingGenerateRequest) -> list[QuestionOut]:
    passage = db.query(ReadingPassage).filter_by(id=request.passage_id).first()
    if not passage:
        raise ValueError("Không tìm thấy bài đọc với ID cung cấp")

    # Giới hạn tối đa 2 câu để tổng token sinh dưới 350, hoàn thành trong ~35s (tránh mốc ngắt 60s của Ollama)
    safe_num_questions = min(max(request.num_questions, 1), 2)

    prompt = build_prompt(passage.clean_content, safe_num_questions)
    messages = [{"role": "user", "content": prompt}]

    raw_dict = await ai_client.chat_json(
        messages=messages,
        temperature=0.2,
        ollama_schema=READING_SET_JSON_SCHEMA,
    )
    result = ReadingQuestionSetSchema.model_validate(raw_dict)

    new_exam = Exam(
        id=uuid.uuid4(),
        title=f"Luyện đọc hiểu: {passage.title}",
        jlpt_level=passage.jlpt_level,
        skill_type="READING",
        passage_id=passage.id,
    )
    db.add(new_exam)
    db.flush()

    saved_questions = []
    for q in result.questions:
        options_map = {"A": q.option_a, "B": q.option_b, "C": q.option_c, "D": q.option_d}

        try:
            validate_single_correct_answer(options_map, q.correct_option)
        except ValidationError:
            continue

        if not validate_groundedness(q.evidence, passage.clean_content):
            continue

        db_question = Question(
            id=uuid.uuid4(),
            exam_id=new_exam.id,
            question_text=q.question_text,
            question_type="READING_COMPREHENSION",
            explanation=q.explanation,
            evidence=q.evidence,
        )

        for key, text in options_map.items():
            db_question.options.append(
                QuestionOption(
                    id=uuid.uuid4(),
                    option_key=key,
                    option_text=text,
                    is_correct=(key == q.correct_option),
                )
            )

        db.add(db_question)
        saved_questions.append(db_question)

    db.commit()

    for q in saved_questions:
        db.refresh(q)

    return [QuestionOut.model_validate(q) for q in saved_questions]