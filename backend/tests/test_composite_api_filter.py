from uuid import UUID

from fastapi.testclient import TestClient

from app.main import app


client = TestClient(app)


def test_vocab_generate_questions_excludes_composite_exam_questions(
    composite_api_cases, test_db, seed_exam_sources
):
    seed_exam_sources(test_db, composite_api_cases["source_case"])
    case = composite_api_cases["vocab"]

    response = client.post("/api/vocab/generate-questions", json=case["request"])
    actual_ids = [question["id"] for question in response.json()]

    assert response.status_code == 200
    assert actual_ids == case["expected_question_ids"]
    assert all(UUID(question_id) for question_id in actual_ids)


def test_grammar_generate_questions_excludes_composite_exam_questions(
    composite_api_cases, test_db, seed_exam_sources
):
    seed_exam_sources(test_db, composite_api_cases["source_case"])
    case = composite_api_cases["grammar"]

    response = client.post("/api/grammar/generate-questions", json=case["request"])
    actual_ids = [question["id"] for question in response.json()]

    assert response.status_code == 200
    assert actual_ids == case["expected_question_ids"]
    assert all(UUID(question_id) for question_id in actual_ids)
