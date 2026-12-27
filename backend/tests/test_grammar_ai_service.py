from unittest.mock import AsyncMock, patch
import pytest

from app.core.validators import ValidationError
from app.schemas.question import QuestionOut
from app.services.grammar_ai import (
    generate_grammar_question,
    generate_grammar_questions_batch,
)
from scripts.seed_grammars import seed


def _fake_ollama_grammar(
    correct_option: str = "B",
    option_a: str = "は",
    option_b: str = "を",
    option_c: str = "に",
    option_d: str = "で",
) -> dict:
    return {
        "complete_sentence": "water wo drink",
        "target_answer": "wo",
        "question_text": "私は水（ ）飲みます。",
        "option_a": option_a,
        "option_b": option_b,
        "option_c": option_c,
        "option_d": option_d,
        "correct_option": correct_option,
        "explanation": "Động từ 飲みます nhận tân ngữ với trợ từ を.",
    }


@pytest.fixture(autouse=True)
def _seed_grammar_data():
    seed()


@pytest.mark.asyncio
async def test_generate_grammar_question_returns_question_out_for_valid_ai_result():
    fake_data = _fake_ollama_grammar()
    with patch(
        "app.services.grammar_ai.ai_client.chat_json",
        new=AsyncMock(return_value=fake_data),
    ) as mock_ai:
        result = await generate_grammar_question("N5")

    assert isinstance(result, QuestionOut)
    assert result.question_type == "GRAMMAR_CHOICE"
    assert len(result.options) == 4
    assert [option.option_key for option in result.options] == ["A", "B", "C", "D"]
    assert mock_ai.call_count == 1


@pytest.mark.asyncio
async def test_generate_grammar_question_repairs_duplicate_options():
    invalid = _fake_ollama_grammar(option_c="は")  # Trùng lặp đáp án "は"

    with patch(
        "app.services.grammar_ai.ai_client.chat_json",
        new=AsyncMock(return_value=invalid),
    ) as mock_ai:
        result = await generate_grammar_question("N5")

    assert len({option.option_text for option in result.options}) == 4
    assert mock_ai.call_count == 1


@pytest.mark.asyncio
async def test_generate_grammar_question_normalizes_invalid_correct_option():
    invalid = _fake_ollama_grammar(correct_option="E")

    with patch(
        "app.services.grammar_ai.ai_client.chat_json",
        new=AsyncMock(return_value=invalid),
    ) as mock_ai:
        result = await generate_grammar_question("N5")

    assert result.options[0].option_key == "A"
    assert mock_ai.call_count == 1


@pytest.mark.asyncio
async def test_generate_grammar_question_succeeds_on_second_retry():
    invalid = _fake_ollama_grammar(option_a="を")  # Trùng B
    valid = _fake_ollama_grammar()

    with patch(
        "app.services.grammar_ai.ai_client.chat_json",
        new=AsyncMock(side_effect=[invalid, valid]),
    ) as mock_ai:
        result = await generate_grammar_question("N5")

    assert isinstance(result, QuestionOut)
    assert len(result.options) == 4
    assert mock_ai.call_count == 1


@pytest.mark.asyncio
async def test_generate_grammar_questions_batch_returns_requested_count():
    raws = [
        _fake_ollama_grammar(
            option_a=f"は{i}",
            option_b=f"を{i}",
            option_c=f"に{i}",
            option_d=f"で{i}",
        )
        for i in range(5)
    ]

    with patch(
        "app.services.grammar_ai.ai_client.chat_json",
        new=AsyncMock(side_effect=raws),
    ):
        result = await generate_grammar_questions_batch("N5", 5)

    assert len(result) == 4
    assert all(isinstance(question, QuestionOut) for question in result)
