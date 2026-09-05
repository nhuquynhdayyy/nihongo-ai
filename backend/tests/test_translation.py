from unittest.mock import patch
from fastapi.testclient import TestClient
from app.main import app
from app.schemas.rubric import RubricScoreSchema

client = TestClient(app)

FAKE_RUBRIC = RubricScoreSchema(
    grammar_score=4.0,
    vocab_score=5.0,
    meaning_score=5.0,
    naturalness_score=3.0,
    error_analysis="Dùng trợ từ「に」thay vì「で」ở vị trí chỉ nơi diễn ra hành động.",
    suggested_sentence="今日は友達と学校で勉強しました。",
)

@patch("app.services.translation_service.generate_structured_ai", return_value=FAKE_RUBRIC)
def test_grade_translation_success(mock_ai):
    response = client.post("/api/translation/grade", json={
        "original_sentence": "Hôm nay tôi học ở trường với bạn.",
        "user_translation": "今日は友達と学校に勉強しました。",
        "direction": "vi_to_ja",
        "jlpt_level": "N4",
    })
    assert response.status_code == 200
    data = response.json()
    assert 0 <= data["total_score"] <= 10
    assert data["grammar_score"] == 4.0

def test_grade_translation_invalid_direction():
    response = client.post("/api/translation/grade", json={
        "original_sentence": "Test",
        "user_translation": "Test",
        "direction": "en_to_ja",   # Sai định dạng (chỉ nhận vi_to_ja hoặc ja_to_vi)
        "jlpt_level": "N4",
    })
    assert response.status_code == 422