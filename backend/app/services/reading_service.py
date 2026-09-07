import uuid
from sqlalchemy.orm import Session
from app.core.ai import generate_structured_ai
from app.core.validators import validate_single_correct_answer, validate_groundedness, ValidationError
from app.models.database import ReadingPassage, Question, QuestionOption, Exam
from app.schemas.reading import ReadingQuestionSetSchema, ReadingGenerateRequest
from app.schemas.question import QuestionOut

def build_prompt(passage_text: str, num_questions: int) -> str:
    return f"""Đọc đoạn văn tiếng Nhật sau và tạo {num_questions} câu hỏi trắc nghiệm đọc hiểu (4 đáp án A/B/C/D).
Đoạn văn:
\"\"\"{passage_text}\"\"\"

YÊU CẦU BẮT BUỘC:
- CÂU HỎI VÀ TẤT CẢ 4 LỰA CHỌN (A, B, C, D) BẮT BUỘC PHẢI VIẾT HOÀN TOÀN BẰNG TIẾNG NHẬT TỰ NHIÊN, phù hợp trình độ JLPT của bài đọc. TUYỆT ĐỐI KHÔNG DÙNG TIẾNG VIỆT CHO CÂU HỎI VÀ ĐÁP ÁN.
- Chỉ trường "explanation" mới viết bằng tiếng Việt ngắn gọn để giải thích.
- Trường "evidence" phải là câu TRÍCH NGUYÊN VĂN xuất hiện trong đoạn văn trên, không được tự ý sửa hay diễn giải lại.
- Chỉ có đúng 1 đáp án đúng trong 4 lựa chọn (A, B, C, D).
- Câu hỏi kiểm tra khả năng đọc hiểu chi tiết hoặc suy luận dựa trên đoạn văn."""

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

    # 2. Tạo bản ghi Exam để làm container
    new_exam = Exam(
        id=uuid.uuid4(),
        title=f"Luyện đọc hiểu: {passage.title}",
        jlpt_level=passage.jlpt_level,
        skill_type="READING",
        passage_id=passage.id
    )
    db.add(new_exam)
    db.flush()

    saved_questions = []
    for q in result.questions:
        options_map = {"A": q.option_a, "B": q.option_b, "C": q.option_c, "D": q.option_d}

        # Lớp 3: Kiểm tra tính duy nhất và không rỗng của options
        try:
            validate_single_correct_answer(options_map, q.correct_option)
        except ValidationError:
            continue  # Bỏ qua câu hỏi nếu options bị lỗi/trùng

        # Lớp 3: Kiểm tra groundedness của trích dẫn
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
                    is_correct=(key == q.correct_option)
                )
            )

        db.add(db_question)
        saved_questions.append(db_question)

    db.commit()

    for q in saved_questions:
        db.refresh(q)

    return [QuestionOut.model_validate(q) for q in saved_questions]