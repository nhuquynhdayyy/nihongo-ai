import uuid
from unittest.mock import AsyncMock, patch
from fastapi.testclient import TestClient
from app.main import app
from app.core.database import SessionLocal
from app.models.database import Exam, Question, QuestionOption, ReadingPassage

client = TestClient(app)

# Dữ liệu giả lập cho bài đọc
SAMPLE_TEXT = "先週、駅前に新しいコンビニがオープンしました。24時間営業で、パンやおにぎりが買えます。"

# Kết quả giả lập trả về từ AI (Ollama)
FAKE_OLLAMA_READING_RESULT = {
    "questions": [
        {
            "question_text": "このコンビニはいつ開店しましたか。",
            "option_a": "今日",
            "option_b": "先週",
            "option_c": "来週",
            "option_d": "去年",
            "correct_option": "B",
            "evidence": "先週、駅前に新しいコンビニがオープンしました。",
            "explanation": "文章に「先週」と書いてあります。",
        },
        {
            "question_text": "このコンビニは何時間営業していますか。",
            "option_a": "8時間",
            "option_b": "12時間",
            "option_c": "24時間",
            "option_d": "わからない",
            "correct_option": "C",
            "evidence": "このコンビニは一年中休みません。",  # Lỗi: Câu này không có trong SAMPLE_TEXT gốc
            "explanation": "ダミー内容",
        },
    ]
}

def test_generate_reading_questions_filters_ungrounded():
    """Test việc tạo câu hỏi đọc hiểu và lọc bỏ các câu có evidence sai lệch (hallucination)"""
    db = SessionLocal()
    # Tạo một passage mẫu trong DB
    passage = ReadingPassage(
        id=uuid.uuid4(),
        title="Test Passage",
        clean_content=SAMPLE_TEXT,
        raw_html="<div>Test</div>",
        jlpt_level="N5",
    )
    db.add(passage)
    db.commit()
    db.refresh(passage)
    
    passage_id = str(passage.id)
    db.close()

    # Mock gọi đến AI client
    with patch(
        "app.services.reading_service.ai_client.chat_json",
        new=AsyncMock(return_value=FAKE_OLLAMA_READING_RESULT),
    ):
        response = client.post(
            "/api/reading/generate-questions",
            json={
                "passage_id": passage_id,
                "num_questions": 2,
            },
        )

    assert response.status_code == 200
    data = response.json()
    
    # Chỉ 1 câu được giữ lại vì câu thứ hai có evidence không nằm trong passage gốc (groundedness fail)
    assert len(data) == 1
    assert data[0]["question_text"] == "このコンビニはいつ開店しましたか。"

def test_generate_reading_questions_invalid_passage_id():
    """Test lỗi khi gửi passage_id không tồn tại"""
    response = client.post(
        "/api/reading/generate-questions",
        json={
            "passage_id": str(uuid.uuid4()),
            "num_questions": 2,
        },
    )
    assert response.status_code == 404

def _create_submit_exam():
    """Hàm helper tạo dữ liệu Exam trong DB để phục vụ test submit"""
    db = SessionLocal()
    exam = Exam(id=uuid.uuid4(), title="Submit test", skill_type="READING", jlpt_level="N5")
    
    question = Question(
        id=uuid.uuid4(),
        exam_id=exam.id,
        question_text="問題です。",
        question_type="READING_COMP",
        explanation="A là đáp án đúng.",
        evidence="Dẫn chứng trong bài đọc.",
    )
    
    question.options = [
        QuestionOption(id=uuid.uuid4(), option_key="A", option_text="Đúng", is_correct=True),
        QuestionOption(id=uuid.uuid4(), option_key="B", option_text="Sai", is_correct=False),
        QuestionOption(id=uuid.uuid4(), option_key="C", option_text="Sai", is_correct=False),
        QuestionOption(id=uuid.uuid4(), option_key="D", option_text="Sai", is_correct=False),
    ]
    
    exam.questions = [question]
    db.add(exam)
    db.commit()
    
    exam_id, question_id = exam.id, question.id
    db.close()
    return exam_id, question_id

def test_submit_reading_returns_answer_and_explanation():
    """Test việc nộp bài và nhận kết quả chấm điểm kèm giải thích"""
    exam_id, question_id = _create_submit_exam()
    
    response = client.post(
        "/api/reading/submit",
        json={
            "exam_id": str(exam_id),
            "answers": [{"question_id": str(question_id), "selected_option": "B"}],
        },
    )

    assert response.status_code == 200
    data = response.json()
    assert data["total"] == 1
    assert data["correct"] == 0  # Chọn B trong khi A đúng
    assert data["results"][0]["correct_option"] == "A"
    assert data["results"][0]["explanation"] == "A là đáp án đúng."
    assert data["results"][0]["evidence"] == "Dẫn chứng trong bài đọc."

def test_submit_reading_rejects_invalid_option():
    """Test việc reject khi người dùng nộp option không hợp lệ (ví dụ: E)"""
    response = client.post(
        "/api/reading/submit",
        json={
            "exam_id": str(uuid.uuid4()),
            "answers": [{"question_id": str(uuid.uuid4()), "selected_option": "E"}],
        },
    )
    # Lỗi 422 Unprocessable Entity do Pydantic validation (chỉ nhận A, B, C, D)
    assert response.status_code == 422