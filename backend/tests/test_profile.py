import uuid

from fastapi.testclient import TestClient

from app.core.database import SessionLocal
from app.core.security import create_access_token, get_password_hash, verify_password
from app.main import app
from app.models.database import User


client = TestClient(app)


def _create_profile_user():
    db = SessionLocal()
    user = User(
        id=uuid.uuid4(),
        email=f"profile-{uuid.uuid4()}@example.com",
        full_name="Profile User",
        hashed_password=get_password_hash("old-password"),
        target_level="N3",
    )
    db.add(user)
    db.commit()
    token = create_access_token({"sub": str(user.id), "role": "user"})
    return db, user, {"Authorization": f"Bearer {token}"}


def test_profile_returns_user_and_submission_history():
    db, user, headers = _create_profile_user()
    try:
        response = client.get("/api/auth/profile", headers=headers)
        assert response.status_code == 200
        assert response.json()["email"] == user.email
        assert response.json()["submissions"] == []
    finally:
        db.delete(user)
        db.commit()
        db.close()


def test_profile_updates_target_level():
    db, user, headers = _create_profile_user()
    try:
        response = client.patch(
            "/api/auth/profile",
            headers=headers,
            json={"target_level": "N1"},
        )
        assert response.status_code == 200
        assert response.json()["target_level"] == "N1"
    finally:
        db.delete(user)
        db.commit()
        db.close()


def test_change_password_requires_current_password():
    db, user, headers = _create_profile_user()
    try:
        invalid = client.post(
            "/api/auth/change-password",
            headers=headers,
            json={"current_password": "wrong", "new_password": "new-password"},
        )
        assert invalid.status_code == 400

        valid = client.post(
            "/api/auth/change-password",
            headers=headers,
            json={"current_password": "old-password", "new_password": "new-password"},
        )
        assert valid.status_code == 204
        db.refresh(user)
        assert verify_password("new-password", user.hashed_password)
    finally:
        db.delete(user)
        db.commit()
        db.close()
