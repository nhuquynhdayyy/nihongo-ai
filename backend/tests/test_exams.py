from fastapi.testclient import TestClient
from app.main import app

client = TestClient(app)


def test_generate_exam_success():
    response = client.post("/api/exams/generate", json={
        "jlpt_level": "N3",
        "skill_type": "VOCAB",
        "num_questions": 3,
    })
    assert response.status_code == 200
    data = response.json()
    assert data["jlpt_level"] == "N3"
    assert len(data["questions"]) == 3
    assert len(data["questions"][0]["options"]) == 4


def test_generate_exam_invalid_level():
    response = client.post("/api/exams/generate", json={
        "jlpt_level": "N9",          # sai định dạng — Pydantic phải chặn
        "skill_type": "VOCAB",
        "num_questions": 3,
    })
    assert response.status_code == 422


def test_generate_exam_num_questions_out_of_range():
    response = client.post("/api/exams/generate", json={
        "jlpt_level": "N3",
        "skill_type": "VOCAB",
        "num_questions": 101,        # vượt giới hạn le=100
    })
    assert response.status_code == 422
