import uuid
from datetime import datetime, timedelta

import pytest
from fastapi.testclient import TestClient

from app.core.database import SessionLocal
from app.core.security import create_access_token, get_password_hash, verify_password
from app.main import app
from app.models.database import User, UserNotebook


client = TestClient(app)


@pytest.fixture
def reset_user():
    db = SessionLocal()
    user = User(
        id=uuid.uuid4(),
        email=f"reset-{uuid.uuid4()}@example.com",
        full_name="Reset Test",
        hashed_password=get_password_hash("old-password"),
        reset_password_token=f"reset-token-{uuid.uuid4()}",
        reset_token_expires_at=datetime.utcnow() + timedelta(minutes=10),
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    yield db, user
    db.query(UserNotebook).filter(UserNotebook.user_id == user.id).delete()
    db.delete(user)
    db.commit()
    db.close()


def test_reset_password_accepts_valid_token_and_updates_password(reset_user):
    db, user = reset_user
    response = client.post(
        "/api/auth/reset-password",
        json={"token": user.reset_password_token, "new_password": "new-password-123"},
    )

    assert response.status_code == 200
    db.refresh(user)
    assert verify_password("new-password-123", user.hashed_password)
    assert user.reset_password_token is None
    assert user.reset_token_expires_at is None


def test_reset_password_rejects_unknown_token(reset_user):
    response = client.post(
        "/api/auth/reset-password",
        json={"token": "unknown-token", "new_password": "new-password-123"},
    )

    assert response.status_code == 400


def test_reset_password_rejects_expired_token(reset_user):
    db, user = reset_user
    user.reset_token_expires_at = datetime.utcnow() - timedelta(seconds=1)
    db.commit()

    response = client.post(
        "/api/auth/reset-password",
        json={"token": user.reset_password_token, "new_password": "new-password-123"},
    )

    assert response.status_code == 400


def test_reset_password_rejects_weak_password(reset_user):
    _, user = reset_user
    response = client.post(
        "/api/auth/reset-password",
        json={"token": user.reset_password_token, "new_password": "short"},
    )

    assert response.status_code == 422


@pytest.fixture
def notebook_user():
    db = SessionLocal()
    user = User(
        id=uuid.uuid4(),
        email=f"notebook-{uuid.uuid4()}@example.com",
        full_name="Notebook Test",
        hashed_password=get_password_hash("test-password"),
    )
    db.add(user)
    db.commit()
    token = create_access_token({"sub": str(user.id), "role": "user"})
    yield db, user, {"Authorization": f"Bearer {token}"}
    db.query(UserNotebook).filter(UserNotebook.user_id == user.id).delete()
    db.delete(user)
    db.commit()
    db.close()


def test_notebook_add_list_toggle_and_delete(notebook_user):
    _, _, headers = notebook_user
    added = client.post(
        "/api/notebook/add",
        headers=headers,
        json={"vocab_word": "猫", "vocab_reading": "ねこ", "vocab_meaning": "mèo", "jlpt_level": "N5"},
    )
    assert added.status_code == 201
    entry = added.json()
    assert entry["vocab_word"] == "猫"
    assert entry["is_memorized"] is False

    listed = client.get("/api/notebook", headers=headers)
    assert listed.status_code == 200
    assert listed.json()["total"] == 1
    assert listed.json()["items"][0]["id"] == entry["id"]

    toggled = client.patch(f"/api/notebook/{entry['id']}/toggle-memorized", headers=headers)
    assert toggled.status_code == 200
    assert toggled.json()["is_memorized"] is True

    deleted = client.delete(f"/api/notebook/{entry['id']}", headers=headers)
    assert deleted.status_code == 204
    assert client.get("/api/notebook", headers=headers).json()["total"] == 0


@pytest.mark.parametrize(
    ("method", "path", "kwargs"),
    [
        ("post", "/api/notebook/add", {"json": {"vocab_word": "猫", "vocab_reading": "ねこ", "vocab_meaning": "mèo"}}),
        ("get", "/api/notebook", {}),
        ("patch", f"/api/notebook/{uuid.uuid4()}/toggle-memorized", {}),
        ("delete", f"/api/notebook/{uuid.uuid4()}", {}),
    ],
)
def test_notebook_endpoints_require_authentication(method, path, kwargs):
    response = getattr(client, method)(path, **kwargs)
    assert response.status_code == 401
