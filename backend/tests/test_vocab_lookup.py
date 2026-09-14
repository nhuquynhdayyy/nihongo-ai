from unittest.mock import patch

from fastapi.testclient import TestClient

from app.main import app
from app.schemas.vocab import VocabEnrichSchema, VocabMiniQuizSchema, VocabRelatedWordSchema

client = TestClient(app)

EXPECTED_LOOKUP_KEYS = {"word", "furigana", "kanji", "meaning_vi", "jlpt_level", "hanviet", "example_sentence"}

FAKE_ENRICH_RESULT = VocabEnrichSchema(
    synonyms=[VocabRelatedWordSchema(word="食う", reading="くう", meaning="ăn (thô)")],
    antonyms=[],
    nuance_note="「食べる」は丁寧な言い方で、「食う」は男性的でカジュアル。",
    confusable_words=["飲む"],
    mini_quiz=VocabMiniQuizSchema(
        question_text="毎朝ご飯を___前に歯を磨きます。",
        option_a="食べる",
        option_b="飲む",
        option_c="作る",
        option_d="買う",
        correct_option="A",
        explanation="「食べる」 có nghĩa là 'ăn', phù hợp với ngữ cảnh 'trước khi ăn cơm sáng'.",
    ),
)


# ── 1. GET /lookup?q=<Hán tự có sẵn> → 200, đúng cấu trúc ──────────────
def test_lookup_kanji_returns_200_with_correct_structure():
    response = client.get("/api/vocab/lookup", params={"q": "食べる"})

    assert response.status_code == 200
    data = response.json()
    assert isinstance(data, list)
    assert len(data) >= 1

    first = data[0]
    assert EXPECTED_LOOKUP_KEYS.issubset(first.keys())
    assert first["word"] == "食べる"
    assert first["furigana"] == "食べる（たべる）"


# ── 2. GET /lookup?q=<Romaji> → 200, tìm đúng từ ────────────────────────
def test_lookup_romaji_finds_correct_word():
    response = client.get("/api/vocab/lookup", params={"q": "tabemasu"})

    assert response.status_code == 200
    data = response.json()
    assert isinstance(data, list)
    assert len(data) >= 1

    words = [entry["word"] for entry in data]
    assert "食べる" in words


# ── 3. GET /lookup?q=zzz123 → 404 ────────────────────────────────────────
def test_lookup_unknown_query_returns_404():
    response = client.get("/api/vocab/lookup", params={"q": "zzz123"})

    assert response.status_code == 404
    assert "zzz123" in response.json()["detail"]


# ── 4. POST /ai-enrich → mock generate_structured_ai, 200, đúng cấu trúc ─
@patch("app.services.vocab_service.generate_structured_ai", return_value=FAKE_ENRICH_RESULT)
def test_ai_enrich_returns_200_with_correct_structure(mock_ai):
    response = client.post("/api/vocab/ai-enrich", json={
        "word": "食べる",
        "jlpt_level": "N5",
    })

    assert response.status_code == 200
    mock_ai.assert_called_once()

    data = response.json()
    assert "synonyms" in data
    assert "antonyms" in data
    assert "nuance_note" in data
    assert "confusable_words" in data
    assert "mini_quiz" in data

    assert len(data["synonyms"]) == 1
    assert data["synonyms"][0]["word"] == "食う"
    assert isinstance(data["confusable_words"], list)

    # ── assert mini_quiz ──────────────────────────────────────────────
    quiz = data["mini_quiz"]
    assert quiz is not None
    assert "___" in quiz["question_text"], "question_text phải chứa dấu ___"
    assert quiz["correct_option"] in {"A", "B", "C", "D"}
    for key in ("option_a", "option_b", "option_c", "option_d", "explanation"):
        assert key in quiz, f"Thiếu field: {key}"


# ── 5. POST /generate-questions (route CŨ) vẫn hoạt động bình thường ─────
def test_generate_questions_route_still_works():
    """Đảm bảo route cũ /api/vocab/generate-questions không bị phá vỡ."""
    # Gửi JLPT level không hợp lệ — route phải trả 422 (validation error)
    # Nếu route bị xóa hoặc hỏng, sẽ trả 404/405 thay vì 422
    response = client.post("/api/vocab/generate-questions", json={
        "jlpt_level": "N9",
        "question_type": "VOCAB_READING",
        "num_questions": 1,
    })
    assert response.status_code == 422



