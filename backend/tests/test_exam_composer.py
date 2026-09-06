import uuid
from unittest.mock import patch
from fastapi.testclient import TestClient
from app.main import app

client = TestClient(app)

@patch("app.services.exam_composer.get_reading_questions", return_value=[])
def test_compose_exam_success_even_without_reading_passage(mock_reading):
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