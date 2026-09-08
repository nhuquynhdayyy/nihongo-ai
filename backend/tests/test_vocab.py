import re
import uuid
from unittest.mock import patch

from fastapi.testclient import TestClient

from app.main import app
from app.core.database import SessionLocal
from app.models.database import ReadingPassage, QuestionOption
from app.schemas.vocab import VocabDistractorSchema

client = TestClient(app)

FAKE_WORDS = [
    {
        "word": "本", "dictionary_form": "本", "reading": "ほん", "pos": "Danh từ",
        "kanji": ["本"], "jlpt_level": "N5",
        "context_sentence": "私は新しい本を読みました。",
    },
    {
        "word": "新しい", "dictionary_form": "新しい", "reading": "あたらしい", "pos": "Tính từ (i)",
        "kanji": ["新"], "jlpt_level": "N5",
        "context_sentence": "彼はいつも新しい服を着ます。",
    },
]

FAKE_AI_RESULT = VocabDistractorSchema(
    wrong_options=["猫", "水", "机"],
    explanation="Giải thích mẫu.",
)

UNDERLINE_PATTERN = re.compile(r"<u>(.*?)</u>")


def _seed_passage():
    db = SessionLocal()
    passage = ReadingPassage(
        id=uuid.uuid4(), title="Test Passage", clean_content="dummy", jlpt_level="N5",
    )
    db.add(passage)
    db.commit()
    db.close()


def _expected_question_text(word: dict, blank_replacement: str) -> str:
    """Câu văn gốc, với "word" được thay bằng blank_replacement và gạch chân."""
    return word["context_sentence"].replace(word["word"], f"<u>{blank_replacement}</u>", 1)


@patch("app.services.vocab_ai.generate_structured_ai", return_value=FAKE_AI_RESULT)
@patch("app.services.vocab_ai.process_passage", return_value=FAKE_WORDS)
def test_generate_vocab_questions_success_vocab_reading_format(mock_process, mock_ai):
    """
    VOCAB_READING: question_text = nguyên context_sentence, với "word" được
    thay bằng dictionary_form và gạch chân <u>...</u>. Không có câu hỏi
    tiếng Việt nào thêm vào.
    """
    _seed_passage()

    response = client.post("/api/vocab/generate-questions", json={
        "jlpt_level": "N5",
        "question_type": "VOCAB_READING",
        "num_questions": 2,
    })

    assert response.status_code == 200
    data = response.json()
    assert len(data) == 2

    expected_texts = {
        _expected_question_text(w, w["dictionary_form"]) for w in FAKE_WORDS
    }

    db = SessionLocal()
    for q in data:
        assert len(q["options"]) == 4

        # question_text phải khớp CHÍNH XÁC 1 trong 2 câu mong đợi
        assert q["question_text"] in expected_texts

        # Đúng 1 cặp <u>...</u>
        underlined = UNDERLINE_PATTERN.findall(q["question_text"])
        assert len(underlined) == 1

        matched_word = next(
            w for w in FAKE_WORDS if underlined[0] == w["dictionary_form"]
        )
        # Phần gạch chân đúng là dictionary_form (đáp án SAI cố tình lộ ra để hỏi cách đọc)
        assert underlined[0] == matched_word["dictionary_form"]

        # Không có câu hỏi tiếng Việt nào bị nối thêm phía sau
        for banned in ["Từ", "Chữ Hán", "được đọc", "tương ứng", "?"]:
            assert banned not in q["question_text"]

        db_options = db.query(QuestionOption).filter_by(question_id=uuid.UUID(q["id"])).all()
        correct_options = [o for o in db_options if o.is_correct]
        assert len(correct_options) == 1
        assert correct_options[0].option_text == matched_word["reading"]
    db.close()


@patch("app.services.vocab_ai.generate_structured_ai", return_value=FAKE_AI_RESULT)
@patch("app.services.vocab_ai.process_passage", return_value=[FAKE_WORDS[0]])
def test_generate_vocab_questions_kanji_identify_format(mock_process, mock_ai):
    """
    KANJI_IDENTIFY: question_text = nguyên context_sentence, với "word" được
    thay bằng reading (Hiragana) và gạch chân <u>...</u>.
    """
    _seed_passage()

    response = client.post("/api/vocab/generate-questions", json={
        "jlpt_level": "N5",
        "question_type": "KANJI_IDENTIFY",
        "num_questions": 1,
    })

    assert response.status_code == 200
    data = response.json()
    assert len(data) == 1

    word = FAKE_WORDS[0]
    expected_text = _expected_question_text(word, word["reading"])

    q = data[0]
    assert q["question_text"] == expected_text

    underlined = UNDERLINE_PATTERN.findall(q["question_text"])
    assert len(underlined) == 1
    assert underlined[0] == word["reading"]

    for banned in ["Từ", "Chữ Hán", "được đọc", "tương ứng", "?"]:
        assert banned not in q["question_text"]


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