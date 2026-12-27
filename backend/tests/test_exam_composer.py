from uuid import UUID

from fastapi.testclient import TestClient

from app.main import app


client = TestClient(app)


def test_compose_exam_success_even_without_reading_passage(
    exam_composer_cases, test_db, seed_exam_sources
):
    case = exam_composer_cases["api_no_reading_passage"]
    seed_exam_sources(test_db, case)

    response = client.post("/api/exams/generate", json=case["request"])
    data = response.json()
    if response.status_code == case["expected_status"]:
        test_db["exam_ids"].add(UUID(data["id"]))

    assert response.status_code == case["expected_status"]
    assert data["jlpt_level"] == case["expected_level"]
    assert len(data["questions"]) == case["expected_question_count"]
    assert {question["question_type"] for question in data["questions"]} == set(
        case["expected_question_types"]
    )
    assert data["passage"] is case["expected_passage"]


def test_compose_exam_invalid_level(exam_composer_cases):
    case = exam_composer_cases["invalid_level"]

    response = client.post("/api/exams/generate", json=case["request"])

    assert response.status_code == case["expected_status"]
