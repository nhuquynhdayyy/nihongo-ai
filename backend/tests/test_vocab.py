import re
import uuid
from unittest.mock import AsyncMock, patch

import pytest

from fastapi.testclient import TestClient

from app.main import app
from app.core.database import SessionLocal
from app.models.database import Exam, Question, QuestionOption, ReadingPassage

client = TestClient(app)


@pytest.fixture(autouse=True)
def isolate_vocab_generated_questions():
    db = SessionLocal()
    try:
        exam_ids = [row[0] for row in db.query(Exam.id).filter(Exam.skill_type == "VOCAB").all()]
        question_ids = [row[0] for row in db.query(Question.id).filter(Question.exam_id.in_(exam_ids)).all()]
        if question_ids:
            db.query(QuestionOption).filter(QuestionOption.question_id.in_(question_ids)).delete(
                synchronize_session=False
            )
            db.query(Question).filter(Question.id.in_(question_ids)).delete(synchronize_session=False)
        db.commit()
    finally:
        db.close()
    yield

FAKE_WORDS = [
    {
        "word": "本",
        "dictionary_form": "本",
        "reading": "ほん",
        "pos": "Danh từ",
        "kanji": ["本"],
        "jlpt_level": "N5",
        "context_sentence": "私は新しい本を読みました。",
    },
    {
        "word": "新しい",
        "dictionary_form": "新しい",
        "reading": "あたらしい",
        "pos": "Tính từ (i)",
        "kanji": ["新"],
        "jlpt_level": "N5",
        "context_sentence": "彼はいつも新しい服を着ます。",
    },
]

FAKE_OLLAMA_VOCAB_RESPONSE = {
    "wrong_options": ["猫", "水", "机"],
    "explanation": "Giải thích mẫu.",
}


def _clean_tags(text: str) -> str:
    """Loại bỏ thẻ ,  và các mã phân cách định dạng Unicode."""
    cleaned = re.sub(r"", "", text)
    cleaned = re.sub(r"[\ue000-\ue8ff]", "", cleaned)
    return cleaned.replace("\u3010", "").replace("\u3011", "")


def _seed_passage():
    db = SessionLocal()
    passage = ReadingPassage(
        id=uuid.uuid4(),
        title="Test Passage",
        clean_content="dummy",
        jlpt_level="N5",
    )
    db.add(passage)
    db.commit()
    db.close()


@patch(
    "app.services.vocab_ai.ai_client.chat_json",
    new=AsyncMock(return_value=FAKE_OLLAMA_VOCAB_RESPONSE),
)
@patch("app.services.vocab_ai.process_passage", return_value=FAKE_WORDS)
def test_generate_vocab_questions_success_vocab_reading_format(mock_process):
    _seed_passage()

    response = client.post(
        "/api/vocab/generate-questions",
        json={
            "jlpt_level": "N5",
            "question_type": "VOCAB_READING",
            "num_questions": 2,
        },
    )

    assert response.status_code == 200
    data = response.json()
    assert len(data) == 2

    expected_plain_texts = {
        w["context_sentence"].replace(w["word"], w["dictionary_form"], 1)
        for w in FAKE_WORDS
    }

    db = SessionLocal()
    for q in data:
        assert len(q["options"]) == 4

        # So sánh nội dung sau khi đã lược bỏ thẻ định dạng
        assert _clean_tags(q["question_text"]) in expected_plain_texts

        for banned in ["Từ", "Chữ Hán", "được đọc", "tương ứng", "?"]:
            assert banned not in q["question_text"]

        db_options = db.query(QuestionOption).filter_by(question_id=uuid.UUID(q["id"])).all()
        correct_options = [o for o in db_options if o.is_correct]
        assert len(correct_options) == 1
        assert correct_options[0].option_text in {"ほん", "あたらしい"}
    db.close()


@patch(
    "app.services.vocab_ai.ai_client.chat_json",
    new=AsyncMock(return_value=FAKE_OLLAMA_VOCAB_RESPONSE),
)
@patch("app.services.vocab_ai.process_passage", return_value=[FAKE_WORDS[0]])
def test_generate_vocab_questions_kanji_identify_format(mock_process):
    _seed_passage()

    response = client.post(
        "/api/vocab/generate-questions",
        json={
            "jlpt_level": "N5",
            "question_type": "KANJI_IDENTIFY",
            "num_questions": 1,
        },
    )

    assert response.status_code == 200
    data = response.json()
    assert len(data) == 1

    word = FAKE_WORDS[0]
    expected_plain = word["context_sentence"].replace(word["word"], word["reading"], 1)

    q = data[0]
    assert _clean_tags(q["question_text"]) == expected_plain

    for banned in ["Từ", "Chữ Hán", "được đọc", "tương ứng", "?"]:
        assert banned not in q["question_text"]


@patch(
    "app.services.vocab_ai.ai_client.chat_json",
    new=AsyncMock(
        return_value={
            "wrong_options": ["ほん", "水", "机"],
            "explanation": "dummy",
        }
    ),
)
@patch("app.services.vocab_ai.process_passage", return_value=[FAKE_WORDS[0]])
def test_generate_vocab_questions_filters_hallucinated_duplicate(mock_process):
    _seed_passage()

    response = client.post(
        "/api/vocab/generate-questions",
        json={
            "jlpt_level": "N5",
            "question_type": "VOCAB_READING",
            "num_questions": 1,
        },
    )

    assert response.status_code == 200
    assert response.json() == []


def test_generate_vocab_questions_invalid_jlpt_level():
    response = client.post(
        "/api/vocab/generate-questions",
        json={
            "jlpt_level": "N9",
            "question_type": "VOCAB_READING",
            "num_questions": 2,
        },
    )
    assert response.status_code == 422


def test_generate_vocab_questions_invalid_question_type():
    response = client.post(
        "/api/vocab/generate-questions",
        json={
            "jlpt_level": "N5",
            "question_type": "NOT_A_REAL_TYPE",
            "num_questions": 2,
        },
    )
    assert response.status_code == 422


@patch("app.services.vocab_ai.process_passage", return_value=[])
def test_generate_vocab_questions_not_enough_candidates(mock_process):
    _seed_passage()

    response = client.post(
        "/api/vocab/generate-questions",
        json={
            "jlpt_level": "N5",
            "question_type": "VOCAB_READING",
            "num_questions": 5,
        },
    )

    assert response.status_code == 404
