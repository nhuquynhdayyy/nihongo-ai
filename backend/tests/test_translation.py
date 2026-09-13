from unittest.mock import AsyncMock, patch
from fastapi.testclient import TestClient
from app.main import app

client = TestClient(app)

FAKE_OLLAMA_TRANSLATION_RESPONSE = {
    "grammar_score": 4.0,
    "vocab_score": 5.0,
    "meaning_score": 5.0,
    "naturalness_score": 3.0,
    "detailed_feedback": "Bài dịch khá tốt nhưng sai trợ từ.",
    "detected_errors": [
        {
            "error_type": "particle",
            "original_part": "学校に勉強しました",
            "correction": "学校で勉強しました",
            "explanation": "Dùng trợ từ で ở vị trí chỉ nơi diễn ra hành động.",
        }
    ],
    "native_suggestion": "今日は友達と学校で勉強しました。",
}


def test_grade_translation_success():
    with patch(
        "app.services.translation_service.ai_client.chat_json",
        new=AsyncMock(return_value=FAKE_OLLAMA_TRANSLATION_RESPONSE),
    ):
        response = client.post(
            "/api/translation/grade",
            json={
                "original_sentence": "Hôm nay tôi học ở trường với bạn.",
                "user_translation": "今日は友達と学校に勉強しました。",
                "direction": "vi_to_ja",
                "jlpt_level": "N4",
            },
        )

    assert response.status_code == 200
    data = response.json()
    assert 0 <= data["total_score"] <= 10
    assert data["grammar_score"] == 4.0
    assert data["native_suggestion"] == "今日は友達と学校で勉強しました。"


def test_grade_translation_invalid_direction():
    response = client.post(
        "/api/translation/grade",
        json={
            "original_sentence": "Test",
            "user_translation": "Test",
            "direction": "en_to_ja",  # Chỉ nhận vi_to_ja hoặc ja_to_vi
            "jlpt_level": "N4",
        },
    )
    assert response.status_code == 422