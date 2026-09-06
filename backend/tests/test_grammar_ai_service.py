from unittest.mock import patch

import pytest

from app.core.validators import ValidationError
from app.schemas.question import QuestionOut
from app.services.grammar_ai import (
    GrammarQuestionRaw,
    generate_grammar_question,
    generate_grammar_questions_batch,
)
from scripts.seed_grammars import seed


def _raw(
    correct_option: str = "B",
    option_a: str = "は",
    option_b: str = "を",
    option_c: str = "に",
    option_d: str = "で",
) -> GrammarQuestionRaw:
    return GrammarQuestionRaw(
        question_text="私は水（　）飲みます。",
        option_a=option_a,
        option_b=option_b,
        option_c=option_c,
        option_d=option_d,
        correct_option=correct_option,
        explanation="Động từ 飲みます nhận tân ngữ với trợ từ を.",
    )


@pytest.fixture(autouse=True)
def _seed_grammar_data():
    seed()


def test_generate_grammar_question_returns_question_out_for_valid_ai_result():
    with patch("app.services.grammar_ai.generate_structured_ai", return_value=_raw()) as mock_ai:
        result = generate_grammar_question("N5")

    assert isinstance(result, QuestionOut)
    assert result.question_type == "GRAMMAR_CHOICE"
    assert len(result.options) == 4
    assert [option.option_key for option in result.options] == ["A", "B", "C", "D"]
    assert mock_ai.call_count == 1


def test_generate_grammar_question_retries_duplicate_options_then_raises():
    invalid = _raw(option_c="は")

    with patch("app.services.grammar_ai.generate_structured_ai", return_value=invalid) as mock_ai:
        with pytest.raises(ValidationError):
            generate_grammar_question("N5")

    assert mock_ai.call_count == 3


def test_generate_grammar_question_retries_invalid_correct_option_then_raises():
    invalid = _raw(correct_option="E")

    with patch("app.services.grammar_ai.generate_structured_ai", return_value=invalid) as mock_ai:
        with pytest.raises(ValidationError):
            generate_grammar_question("N5")

    assert mock_ai.call_count == 3


def test_generate_grammar_question_retries_empty_option_then_raises():
    invalid = _raw(option_d="")

    with patch("app.services.grammar_ai.generate_structured_ai", return_value=invalid) as mock_ai:
        with pytest.raises(ValidationError):
            generate_grammar_question("N5")

    assert mock_ai.call_count == 3


def test_generate_grammar_question_succeeds_on_second_retry():
    invalid = _raw(option_a="を")
    valid = _raw()

    with patch("app.services.grammar_ai.generate_structured_ai", side_effect=[invalid, valid]) as mock_ai:
        result = generate_grammar_question("N5")

    assert isinstance(result, QuestionOut)
    assert len(result.options) == 4
    assert mock_ai.call_count == 2


def test_generate_grammar_questions_batch_returns_requested_count():
    raws = [
        _raw(
            option_a=f"は{i}",
            option_b=f"を{i}",
            option_c=f"に{i}",
            option_d=f"で{i}",
        )
        for i in range(5)
    ]

    with patch("app.services.grammar_ai.generate_structured_ai", side_effect=raws):
        result = generate_grammar_questions_batch("N5", 5)

    assert len(result) == 5
    assert all(isinstance(question, QuestionOut) for question in result)
