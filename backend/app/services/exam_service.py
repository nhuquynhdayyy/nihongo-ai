import uuid
from datetime import datetime
from app.schemas.exam import ExamGenerateRequest, ExamGenerateResponse
from app.schemas.question import QuestionOut, QuestionOptionOut


def generate_mock_exam(request: ExamGenerateRequest) -> ExamGenerateResponse:
    """
    Mock service — trả dữ liệu giả đúng format thật.
    Sau này thay nội dung hàm này bằng: gọi LLM -> validate -> lưu DB -> trả về.
    Signature (input/output) giữ nguyên để Frontend không cần sửa gì khi AI thật thay vào.
    """
    fake_options = [
        QuestionOptionOut(id=uuid.uuid4(), option_key="A", option_text="はしる"),
        QuestionOptionOut(id=uuid.uuid4(), option_key="B", option_text="はやい"),
        QuestionOptionOut(id=uuid.uuid4(), option_key="C", option_text="あるく"),
        QuestionOptionOut(id=uuid.uuid4(), option_key="D", option_text="およぐ"),
    ]

    fake_questions = [
        QuestionOut(
            id=uuid.uuid4(),
            question_text=f"[MOCK] Câu hỏi mẫu số {i+1} cho chủ đề: {request.topic or 'chung'}",
            question_type="VOCAB_READING",
            options=fake_options,
        )
        for i in range(request.num_questions)
    ]

    return ExamGenerateResponse(
        id=uuid.uuid4(),
        title=f"[MOCK] Đề {request.skill_type} - {request.jlpt_level}",
        jlpt_level=request.jlpt_level,
        skill_type=request.skill_type,
        created_at=datetime.utcnow(),
        questions=fake_questions,
    )