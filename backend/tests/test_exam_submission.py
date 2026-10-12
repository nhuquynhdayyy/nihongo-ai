import uuid
from datetime import datetime, timedelta

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.exc import IntegrityError

from app.core.database import SessionLocal
from app.core.security import create_access_token, get_password_hash
from app.main import app
from app.models.database import Exam, ExamSubmission, Question, QuestionOption, User


client = TestClient(app)


@pytest.fixture
def submission_fixture():
    db = SessionLocal()
    user = User(
        id=uuid.uuid4(),
        email=f"submission-{uuid.uuid4()}@example.com",
        hashed_password=get_password_hash("password"),
    )
    exam = Exam(
        id=uuid.uuid4(),
        title="Submission test",
        skill_type="READING",
        jlpt_level="N5",
    )
    question = Question(
        id=uuid.uuid4(),
        exam_id=exam.id,
        question_text="問題です。",
        question_type="READING_COMP",
        explanation="A is correct.",
        evidence="Evidence.",
        options=[
            QuestionOption(id=uuid.uuid4(), option_key="A", option_text="A", is_correct=True),
            QuestionOption(id=uuid.uuid4(), option_key="B", option_text="B", is_correct=False),
            QuestionOption(id=uuid.uuid4(), option_key="C", option_text="C", is_correct=False),
            QuestionOption(id=uuid.uuid4(), option_key="D", option_text="D", is_correct=False),
        ],
    )
    exam.questions = [question]
    db.add_all([user, exam])
    db.commit()
    token = create_access_token({"sub": str(user.id), "role": "user"})

    yield db, user, exam, question, {"Authorization": f"Bearer {token}"}

    db.query(ExamSubmission).filter(ExamSubmission.user_id == user.id).delete()
    db.delete(exam)
    db.delete(user)
    db.commit()
    db.close()


def test_submit_exam_scores_and_persists_submission(submission_fixture):
    db, user, exam, question, headers = submission_fixture
    response = client.post(
        "/api/exams/submit",
        headers=headers,
        json={
            "exam_id": str(exam.id),
            "exam_type": "reading",
            "started_at": (datetime.utcnow() - timedelta(seconds=12)).isoformat(),
            "answers": [{"question_id": str(question.id), "selected_option": "A"}],
        },
    )

    assert response.status_code == 200
    data = response.json()
    assert data["total_questions"] == 1
    assert data["correct_count"] == 1
    assert data["score"] == 100
    assert data["duration_seconds"] >= 12
    assert data["results"][0]["is_correct"] is True

    saved = db.query(ExamSubmission).filter(ExamSubmission.id == data["submission_id"]).one()
    assert saved.user_id == user.id
    assert saved.exam_id == exam.id
    assert float(saved.score) == data["score"]


def test_submit_exam_missing_answer_is_wrong(submission_fixture):
    _, _, exam, question, headers = submission_fixture
    response = client.post(
        "/api/exams/submit",
        headers=headers,
        json={"exam_id": str(exam.id), "exam_type": "reading", "answers": []},
    )

    assert response.status_code == 200
    assert response.json()["correct_count"] == 0
    assert response.json()["results"][0]["selected_option"] is None
    assert response.json()["results"][0]["is_correct"] is False


def test_submit_exam_rejects_question_from_another_exam(submission_fixture):
    _, _, exam, _, headers = submission_fixture
    response = client.post(
        "/api/exams/submit",
        headers=headers,
        json={
            "exam_id": str(exam.id),
            "exam_type": "reading",
            "answers": [{"question_id": str(uuid.uuid4()), "selected_option": "A"}],
        },
    )

    assert response.status_code == 400


def test_submit_exam_requires_authentication(submission_fixture):
    _, _, exam, question, _ = submission_fixture
    response = client.post(
        "/api/exams/submit",
        json={
            "exam_id": str(exam.id),
            "exam_type": "reading",
            "answers": [{"question_id": str(question.id), "selected_option": "A"}],
        },
    )

    assert response.status_code == 401


def test_submit_practice_persists_vocab_submission(submission_fixture):
    db, user, _, _, headers = submission_fixture
    response = client.post(
        "/api/exams/submit-practice",
        headers=headers,
        json={
            "exam_type": "vocab",
            "level": "N3",
            "total_questions": 5,
            "correct_count": 4,
            "score_percentage": 80,
            "time_spent_seconds": 63,
        },
    )

    assert response.status_code == 201
    data = response.json()
    assert data["exam_type"] == "vocab"
    assert data["score"] == 80
    assert data["duration_seconds"] == 63

    saved = db.query(ExamSubmission).filter(ExamSubmission.id == data["submission_id"]).one()
    assert saved.user_id == user.id
    assert saved.correct_count == 4
    assert saved.total_questions == 5
    generated_exam = db.query(Exam).filter(Exam.id == saved.exam_id).one()
    db.delete(saved)
    db.delete(generated_exam)
    db.commit()


def test_submission_constraints_reject_invalid_exam_type(submission_fixture):
    db, user, exam, _, _ = submission_fixture
    db.add(
        ExamSubmission(
            user_id=user.id,
            exam_id=exam.id,
            exam_type="writing",
            total_questions=1,
            correct_count=0,
            score=0,
            duration_seconds=0,
        )
    )
    with pytest.raises(IntegrityError):
        db.commit()
    db.rollback()
