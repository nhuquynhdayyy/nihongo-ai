import uuid
from unittest.mock import patch

from fastapi.testclient import TestClient

from app.core.database import SessionLocal
from app.main import app
from app.models.database import User


client = TestClient(app)


def test_register_verify_and_login_round_trip():
    email = f"coverage-{uuid.uuid4()}@example.com"
    with patch("app.api.auth.send_verification_email"):
        registered = client.post(
            "/api/auth/register",
            json={"email": email, "password": "strong-password", "full_name": "Coverage User", "target_level": "N3"},
        )

    assert registered.status_code == 201
    assert registered.json()["full_name"] == "Coverage User"

    db = SessionLocal()
    try:
        user = db.query(User).filter(User.email == email).one()
        otp = user.verification_token
    finally:
        db.close()

    verified = client.post("/api/auth/verify-email", json={"email": email, "otp": otp})
    assert verified.status_code == 200

    logged_in = client.post(
        "/api/auth/login",
        data={"username": email, "password": "strong-password"},
    )
    assert logged_in.status_code == 200
    assert logged_in.json()["user"]["email"] == email
    assert logged_in.json()["user"]["full_name"] == "Coverage User"

    db = SessionLocal()
    try:
        db.query(User).filter(User.email == email).delete()
        db.commit()
    finally:
        db.close()
