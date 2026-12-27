from fastapi.testclient import TestClient

from app.main import app
from app.models.database import ExamSubmission


client = TestClient(app, raise_server_exceptions=False)


def test_submit_mixed_exam_returns_success_and_persists_submission(
    mixed_submission_cases, mixed_submission_fixture
):
    case = mixed_submission_cases["mixed_exam"]
    db, user, exam, question, headers = mixed_submission_fixture
    payload = {
        **case["request"],
        "exam_id": str(exam.id),
        "answers": [
            {**case["request"]["answers"][0], "question_id": str(question.id)}
        ],
    }

    response = client.post("/api/exams/submit", headers=headers, json=payload)
    assert response.status_code == case["expected"]["status_code"]
    data = response.json()
    db.expire_all()
    saved = (
        db.query(ExamSubmission)
        .filter(
            ExamSubmission.user_id == user.id,
            ExamSubmission.exam_id == exam.id,
        )
        .all()
    )

    assert data["exam_type"] == case["expected"]["exam_type"]
    assert data["total_questions"] == case["expected"]["total_questions"]
    assert data["correct_count"] == case["expected"]["correct_count"]
    assert data["score"] == case["expected"]["score"]
    assert len(saved) == case["expected"]["saved_submission_count"]
    assert saved[0].exam_type == case["expected"]["exam_type"]
    assert saved[0].correct_count == case["expected"]["correct_count"]
