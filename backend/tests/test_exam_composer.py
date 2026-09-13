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


@patch("app.services.exam_composer.get_vocab_questions", new=AsyncMock(return_value=_mock_questions(2)))
@patch("app.services.exam_composer.get_grammar_questions", new=AsyncMock(return_value=_mock_questions(2)))
@patch("app.services.exam_composer.get_reading_questions", new=AsyncMock(return_value=([], None)))
def test_compose_exam_success_even_without_reading_passage():
    """Nếu chưa có bài đọc phù hợp level, vẫn trả về đề mock mà không crash."""
    response = client.post("/api/exams/generate", json={
        "jlpt_level": "N3",
        "skill_type": "MIXED",
        "num_questions": 6,
    })
    assert response.status_code == 200
    data = response.json()
    assert len(data["questions"]) == 4  # 2 vocab + 2 grammar, 0 reading
    assert data["jlpt_level"] == "N3"


def test_compose_exam_invalid_level():
    response = client.post("/api/exams/generate", json={
        "jlpt_level": "N9",
        "skill_type": "MIXED",
        "num_questions": 6,
    })
    assert response.status_code == 422