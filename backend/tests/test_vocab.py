import uuid
from unittest.mock import patch

from fastapi.testclient import TestClient

from app.main import app
from app.core.database import SessionLocal
from app.models.database import ReadingPassage, QuestionOption
from app.schemas.vocab import VocabDistractorSchema

client = TestClient(app)

FAKE_WORDS = [
    {"word": "本", "dictionary_form": "本", "reading": "ほん", "pos": "Danh từ", "kanji": ["本"], "jlpt_level": "N5"},
    {"word": "新しい", "dictionary_form": "新しい", "reading": "あたらしい", "pos": "Tính từ (i)", "kanji": ["新"], "jlpt_level": "N5"},
]

FAKE_AI_RESULT = VocabDistractorSchema(
    wrong_options=["猫", "水", "机"],
    explanation="Giải thích mẫu.",
)


def _seed_passage():
    db = SessionLocal()
    passage = ReadingPassage(
        id=uuid.uuid4(), title="Test Passage", clean_content="dummy", jlpt_level="N5",
    )
    db.add(passage)
    db.commit()
    db.close()


@patch("app.services.vocab_ai.generate_structured_ai", return_value=FAKE_AI_RESULT)
@patch("app.services.vocab_ai.process_passage", return_value=FAKE_WORDS)
def test_generate_vocab_questions_success(mock_process, mock_ai):
    _seed_passage()

    response = client.post("/api/vocab/generate-questions", json={
        "jlpt_level": "N5",
        "question_type": "VOCAB_READING",
        "num_questions": 2,
    })

    assert response.status_code == 200
    data = response.json()
    assert len(data) == 2

    word_by_dict_form = {w["dictionary_form"]: w for w in FAKE_WORDS}

    db = SessionLocal()
    for q in data:
        assert len(q["options"]) == 4

        matched_word = next(
            w for dict_form, w in word_by_dict_form.items() if dict_form in q["question_text"]
        )

        db_options = db.query(QuestionOption).filter_by(question_id=uuid.UUID(q["id"])).all()
        correct_options = [o for o in db_options if o.is_correct]

        assert len(correct_options) == 1
        assert correct_options[0].option_text == matched_word["reading"]
    db.close()


@patch(
    "app.services.vocab_ai.generate_structured_ai",
    return_value=VocabDistractorSchema(wrong_options=["ほん", "水", "机"], explanation="dummy"),
)
@patch("app.services.vocab_ai.process_passage", return_value=[FAKE_WORDS[0]])
def test_generate_vocab_questions_filters_hallucinated_duplicate(mock_process, mock_ai):
    _seed_passage()

    response = client.post("/api/vocab/generate-questions", json={
        "jlpt_level": "N5",
        "question_type": "VOCAB_READING",
        "num_questions": 1,
    })

    assert response.status_code == 200
    assert response.json() == []


def test_generate_vocab_questions_invalid_jlpt_level():
    response = client.post("/api/vocab/generate-questions", json={
        "jlpt_level": "N9",
        "question_type": "VOCAB_READING",
        "num_questions": 2,
    })
    assert response.status_code == 422


def test_generate_vocab_questions_invalid_question_type():
    response = client.post("/api/vocab/generate-questions", json={
        "jlpt_level": "N5",
        "question_type": "NOT_A_REAL_TYPE",
        "num_questions": 2,
    })
    assert response.status_code == 422


@patch("app.services.vocab_ai.process_passage", return_value=[])
def test_generate_vocab_questions_not_enough_candidates(mock_process):
    _seed_passage()

    response = client.post("/api/vocab/generate-questions", json={
        "jlpt_level": "N5",
        "question_type": "VOCAB_READING",
        "num_questions": 5,
    })

    assert response.status_code == 404