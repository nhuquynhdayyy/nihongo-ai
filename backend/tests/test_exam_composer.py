import uuid
from unittest.mock import AsyncMock, patch
from fastapi.testclient import TestClient
from app.main import app
from app.schemas.question import QuestionOptionOut, QuestionOut

client = TestClient(app)


def _mock_questions(n: int = 2) -> list[QuestionOut]:
    return [
        QuestionOut(
            id=uuid.uuid4(),
            question_text=f"Câu hỏi test {i}",
            question_type="GRAMMAR_CHOICE",
            options=[
                QuestionOptionOut(id=uuid.uuid4(), option_key=k, option_text=k)
                for k in ["A", "B", "C", "D"]
            ],
        )
        for i in range(n)
    ]


@patch("app.services.exam_composer._pick_reading", return_value=[])
@patch("app.services.exam_composer._pick_questions", return_value=[])
def test_compose_exam_success_even_without_reading_passage(_mock_questions, _mock_reading):
    """Nếu chưa có bài đọc phù hợp level, vẫn trả về đề mock mà không crash."""
    response = client.post("/api/exams/generate", json={
        "jlpt_level": "N3",
        "skill_type": "MIXED",
        "num_questions": 6,
    })
    assert response.status_code == 200
    data = response.json()
    assert len(data["questions"]) == 0  # không có passage hoặc câu hỏi phù hợp trong DB test
    assert data["jlpt_level"] == "N3"


def test_compose_exam_invalid_level():
    response = client.post("/api/exams/generate", json={
        "jlpt_level": "N9",
        "skill_type": "MIXED",
        "num_questions": 6,
    })
    assert response.status_code == 422
