import uuid
from sqlalchemy.orm import Session
from app.core.ai import generate_structured_ai
from app.models.database import ReadingPassage, Question, QuestionOption, Exam
from app.schemas.reading import ReadingQuestionSetSchema, ReadingGenerateRequest
from app.schemas.question import QuestionOut

def build_prompt(passage_text: str, num_questions: int) -> str:
    return f"""Đọc đoạn văn tiếng Nhật sau và tạo {num_questions} câu hỏi trắc nghiệm đọc hiểu (4 đáp án A/B/C/D).
Đoạn văn:
\"\"\"{passage_text}\"\"\"

YÊU CẦU BẮT BUỘC:
- Trường "evidence" phải là câu TRÍCH NGUYÊN VĂN xuất hiện trong đoạn văn trên, không được tự ý sửa hay diễn giải lại.
- Chỉ có đúng 1 đáp án đúng trong 4 lựa chọn (A, B, C, D).
- Câu hỏi kiểm tra khả năng đọc hiểu chi tiết hoặc suy luận dựa trên đoạn văn."""

def _check_groundedness(evidence: str, passage_text: str) -> bool:
    """Lớp 3 kiểm soát hallucination: evidence phải thực sự nằm trong bài đọc."""
    return evidence.strip() in passage_text

def generate_reading_questions(db: Session, request: ReadingGenerateRequest) -> list[QuestionOut]:
    passage = db.query(ReadingPassage).filter_by(id=request.passage_id).first()
    if not passage:
        raise ValueError("Không tìm thấy bài đọc với ID cung cấp")

    # 1. Gọi AI sinh câu hỏi dạng cấu trúc
    result: ReadingQuestionSetSchema = generate_structured_ai(
        prompt=build_prompt(passage.clean_content, request.num_questions),
        response_schema=ReadingQuestionSetSchema,
        temperature=0.2,
    )

    # 2. Tạo trước 1 Exam để thoả mãn ràng buộc khóa ngoại NOT NULL exam_id
    new_exam = Exam(
        id=uuid.uuid4(),
        title=f"Luyện đọc hiểu: {passage.title}",
        jlpt_level=passage.jlpt_level,
        skill_type="READING",
        passage_id=passage.id
    )
    db.add(new_exam)
    db.flush()  # Đồng bộ để new_exam có ID trong transaction hiện tại

    saved_questions = []
    for q in result.questions:
        # Lớp 3: Kiểm tra tính xác thực (Groundedness)
        if not _check_groundedness(q.evidence, passage.clean_content):
            continue

        db_question = Question(
            id=uuid.uuid4(),
            exam_id=new_exam.id,  # Gắn đúng ID của Exam vừa tạo
            question_text=q.question_text,
            question_type="READING_COMPREHENSION",
            explanation=q.explanation,
            evidence=q.evidence,
        )

        options_map = {"A": q.option_a, "B": q.option_b, "C": q.option_c, "D": q.option_d}
        for key, text in options_map.items():
            db_question.options.append(
                QuestionOption(
                    id=uuid.uuid4(),
                    option_key=key,
                    option_text=text,
                    is_correct=(key == q.correct_option)
                )
            )

        db.add(db_question)
        saved_questions.append(db_question)

    db.commit()

    for q in saved_questions:
        db.refresh(q)

    return [QuestionOut.model_validate(q) for q in saved_questions]