import uuid
from unittest.mock import patch

from fastapi.testclient import TestClient

from app.main import app
from app.schemas.question import QuestionOptionOut, QuestionOut


client = TestClient(app)


def _question(index: int = 0) -> QuestionOut:
    return QuestionOut(
        id=uuid.uuid4(),
        question_text=f"Grammar question {index}",
        question_type="GRAMMAR_CHOICE",
        options=[
            QuestionOptionOut(id=uuid.uuid4(), option_key="A", option_text=f"は{index}"),
            QuestionOptionOut(id=uuid.uuid4(), option_key="B", option_text=f"を{index}"),
            QuestionOptionOut(id=uuid.uuid4(), option_key="C", option_text=f"に{index}"),
            QuestionOptionOut(id=uuid.uuid4(), option_key="D", option_text=f"で{index}"),
        ],
    )


def test_generate_grammar_questions_valid_request_level_n5():
    expected = [_question(i) for i in range(3)]

    with patch("app.api.grammar.generate_grammar_questions_batch", return_value=expected):
        response = client.post("/api/grammar/generate-questions", json={"level": "N5", "count": 3, "question_type": "GRAMMAR_CHOICE"})

    assert response.status_code == 200
    data = response.json()
    assert len(data) == 3
    for item in data:
        assert item["question_type"] == "GRAMMAR_CHOICE"
        assert len(item["options"]) == 4
        assert {option["option_key"] for option in item["options"]} == {"A", "B", "C", "D"}


def test_generate_grammar_questions_invalid_level_returns_422():
    response = client.post("/api/grammar/generate-questions", json={"level": "N10", "count": 3})

    assert response.status_code == 422


def test_generate_grammar_questions_count_zero_returns_422():
    response = client.post("/api/grammar/generate-questions", json={"level": "N5", "count": 0})

    assert response.status_code == 422


def test_generate_grammar_questions_negative_count_returns_422():
    response = client.post("/api/grammar/generate-questions", json={"level": "N4", "count": -2})

    assert response.status_code == 422


def test_generate_grammar_questions_count_over_limit_returns_422():
    response = client.post("/api/grammar/generate-questions", json={"level": "N3", "count": 51})

    assert response.status_code == 422


def test_generate_grammar_questions_uses_default_level_when_missing():
    response = client.post("/api/grammar/generate-questions", json={"count": 3})

    assert response.status_code == 200


def test_generate_grammar_questions_service_error_returns_500():
    with patch(
        "app.api.grammar.generate_grammar_questions_batch",
        side_effect=Exception("AI hallucination could not be repaired after retries"),
    ):
        response = client.post("/api/grammar/generate-questions", json={"level": "N5", "count": 3, "question_type": "TEST_ONLY"})

    assert response.status_code == 500
    assert "Could not generate grammar questions" in response.json()["detail"]


def test_generate_grammar_questions_response_options_are_unique_and_not_empty():
    expected = [_question(i) for i in range(5)]

    with patch("app.api.grammar.generate_grammar_questions_batch", return_value=expected):
        response = client.post("/api/grammar/generate-questions", json={"level": "N4", "count": 5})

    assert response.status_code == 200
    for item in response.json():
        option_texts = [option["option_text"].strip() for option in item["options"]]
        assert len(option_texts) == 4
        assert all(option_texts)
        assert len(set(option_texts)) == 4


def test_check_grammar_answer_returns_correct_result():
    question_id = uuid.uuid4()
    with patch(
        "app.api.grammar.check_grammar_answer",
        return_value=(True, "B", "Động từ ở thì quá khứ dùng しました."),
    ):
        response = client.post(
            "/api/grammar/check-answer",
            json={"question_id": str(question_id), "selected_option": "B"},
        )

    assert response.status_code == 200
    assert response.json() == {
        "is_correct": True,
        "correct_option": "B",
        "explanation": "Động từ ở thì quá khứ dùng しました.",
    }


def test_check_grammar_answer_returns_not_found_for_unknown_question():
    with patch("app.api.grammar.check_grammar_answer", return_value=None):
        response = client.post(
            "/api/grammar/check-answer",
            json={"question_id": str(uuid.uuid4()), "selected_option": "A"},
        )

    assert response.status_code == 404


def test_check_grammar_answer_rejects_invalid_option():
    response = client.post(
        "/api/grammar/check-answer",
        json={"question_id": str(uuid.uuid4()), "selected_option": "E"},
    )

    assert response.status_code == 422
