import uuid

import pytest
from fastapi.testclient import TestClient

from app.api import learning
from app.core.database import SessionLocal
from app.core.security import create_access_token, get_password_hash
from app.main import app
from app.models.database import User


client = TestClient(app)


def _rows(group_id: str, prefix: str):
    return [
        {
            "id": f"n5:v:{group_id}:{prefix}{index}",
            "level": "N5",
            "group_id": group_id,
            "source": "test",
            "word": f"{prefix}{index}",
            "furigana": f"{prefix}{index}",
            "romaji": f"{prefix}{index}",
            "meaning_vi": f"nghĩa {index}",
            "examples": [],
            "tips": "mẹo nhớ",
            "mnemonic_tip": None,
            "audio_url": None,
        }
        for index in range(8)
    ]


@pytest.fixture
def learning_fixture(monkeypatch):
    db = SessionLocal()
    user = User(
        id=uuid.uuid4(),
        email=f"learning-{uuid.uuid4()}@example.com",
        hashed_password=get_password_hash("password"),
    )
    db.add(user)
    db.commit()
    rows = _rows("lesson-1", "a") + _rows("lesson-2", "b")
    catalog = [
        {"id": "lesson-1", "title": "Bài 1", "source": "test", "lesson_number": 1, "count": 8},
        {"id": "lesson-2", "title": "Bài 2", "source": "test", "lesson_number": 2, "count": 8},
    ]
    monkeypatch.setattr(learning.curriculum, "items", lambda level, kind: rows if level == "N5" and kind == "vocab" else [])
    monkeypatch.setattr(learning.curriculum, "catalog", lambda level, kind: catalog if level == "N5" and kind == "vocab" else [])
    token = create_access_token({"sub": str(user.id), "role": "user"})
    yield db, user, {"Authorization": f"Bearer {token}"}
    db.delete(user)
    db.commit()
    db.close()


def test_start_session_is_eight_words_and_idempotent(learning_fixture):
    _, _, headers = learning_fixture
    payload = {"level": "N5", "lesson_id": "lesson-1", "batch_size": 8, "client_key": "same-start"}
    first = client.post("/api/learning/sessions", headers=headers, json=payload)
    second = client.post("/api/learning/sessions", headers=headers, json=payload)
    assert first.status_code == 201
    assert second.status_code == 201
    assert first.json()["id"] == second.json()["id"]
    assert len(first.json()["items"]) == 8
    assert first.json()["current_question"]["stage"] == "intro"


def test_wrong_answer_is_requeued_and_duplicate_event_is_safe(learning_fixture):
    _, _, headers = learning_fixture
    start = client.post(
        "/api/learning/sessions",
        headers=headers,
        json={"level": "N5", "lesson_id": "lesson-1", "client_key": str(uuid.uuid4())},
    )
    assert start.status_code == 201
    data = start.json()
    question = data["current_question"]
    continued = client.post(
        f"/api/learning/sessions/{data['id']}/answer",
        headers=headers,
        json={
            "session_item_id": question["session_item_id"],
            "stage": "intro",
            "action": "continue",
            "client_event_id": "continue-1",
        },
    )
    assert continued.status_code == 200
    mcq = continued.json()["next_question"]
    wrong = next(option for option in mcq["options"] if option != mcq["item"]["meaning_vi"])
    answer_payload = {
        "session_item_id": mcq["session_item_id"],
        "stage": "mcq",
        "answer": wrong,
        "client_event_id": "answer-1",
    }
    first_answer = client.post(f"/api/learning/sessions/{data['id']}/answer", headers=headers, json=answer_payload)
    duplicate_answer = client.post(f"/api/learning/sessions/{data['id']}/answer", headers=headers, json=answer_payload)
    assert first_answer.status_code == 200
    assert first_answer.json()["correct"] is False
    assert first_answer.json()["xp_awarded"] == 0
    assert duplicate_answer.status_code == 200
    assert duplicate_answer.json()["xp_awarded"] == 0


def test_locked_lesson_and_foreign_session_item_are_rejected(learning_fixture):
    _, _, headers = learning_fixture
    locked = client.post(
        "/api/learning/sessions",
        headers=headers,
        json={"level": "N5", "lesson_id": "lesson-2", "client_key": str(uuid.uuid4())},
    )
    assert locked.status_code == 423

    start = client.post(
        "/api/learning/sessions",
        headers=headers,
        json={"level": "N5", "lesson_id": "lesson-1", "client_key": str(uuid.uuid4())},
    )
    question = start.json()["current_question"]
    foreign = client.post(
        f"/api/learning/sessions/{start.json()['id']}/answer",
        headers=headers,
        json={
            "session_item_id": str(uuid.uuid4()),
            "stage": "intro",
            "action": "continue",
            "client_event_id": "foreign-1",
        },
    )
    assert foreign.status_code == 422
    assert question["word_id"].startswith("n5:v:lesson-1:")

