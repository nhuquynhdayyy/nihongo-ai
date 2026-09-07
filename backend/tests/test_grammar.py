import uuid
from unittest.mock import patch

from fastapi.testclient import TestClient
import pytest

from app.core.validators import ValidationError
from app.main import app
from app.schemas.question import QuestionOptionOut, QuestionOut
from app.services.grammar_ai import GrammarQuestionRaw, _raw_to_question
from scripts.seed_grammars import GRAMMAR_SAMPLES


client = TestClient(app)


def _question() -> QuestionOut:
    return QuestionOut(
        id=uuid.uuid4(),
        question_text="水（　）飲みます。",
        question_type="GRAMMAR_CHOICE",
        options=[
            QuestionOptionOut(id=uuid.uuid4(), option_key="A", option_text="は"),
            QuestionOptionOut(id=uuid.uuid4(), option_key="B", option_text="を"),
            QuestionOptionOut(id=uuid.uuid4(), option_key="C", option_text="に"),
            QuestionOptionOut(id=uuid.uuid4(), option_key="D", option_text="で"),
        ],
    )


def test_seed_catalog_contains_30_to_50_n5_n3_samples():
    assert 30 <= len(GRAMMAR_SAMPLES) <= 50
    assert {item["jlpt_level"] for item in GRAMMAR_SAMPLES} == {"N5", "N4", "N3"}
    assert all(item["pattern"].strip() and item["usage_notes"].strip() for item in GRAMMAR_SAMPLES)


def test_grammar_request_rejects_invalid_level_and_count():
    invalid_level = client.post(
        "/api/grammar/generate-questions",
        json={"level": "N2", "count": 3},
    )
    invalid_count = client.post(
        "/api/grammar/generate-questions",
        json={"level": "N5", "count": 21},
    )

    assert invalid_level.status_code == 422
    assert invalid_count.status_code == 422


def test_grammar_endpoint_returns_question_out_shape():
    with patch("app.api.grammar.generate_grammar_questions_batch", return_value=[_question()]):
        response = client.post(
            "/api/grammar/generate-questions",
            json={"level": "N5", "count": 1},
        )

    assert response.status_code == 200
    payload = response.json()[0]
    assert set(payload) == {"id", "question_text", "question_type", "options"}
    assert payload["question_type"] == "GRAMMAR_CHOICE"
    assert {option["option_key"] for option in payload["options"]} == {"A", "B", "C", "D"}
    assert all(set(option) == {"id", "option_key", "option_text"} for option in payload["options"])


def test_invalid_ai_options_are_rejected_by_shared_validator():
    invalid = GrammarQuestionRaw(
        question_text="水（　）飲みます。",
        option_a="を",
        option_b="を",
        option_c="に",
        option_d="で",
        correct_option="A",
        explanation="",
    )

    with pytest.raises(ValidationError):
        _raw_to_question(invalid)
