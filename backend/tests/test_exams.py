from uuid import UUID

from fastapi.testclient import TestClient

from app.main import app


client = TestClient(app)


def test_generate_exam_success_seeds_and_cleans_its_own_rows(
    exam_composer_cases, test_db, seed_exam_sources
):
    case = exam_composer_cases["api_generate_exam_success"]
    seed_exam_sources(test_db, case)

    response = client.post("/api/exams/generate", json=case["request"])
    data = response.json()
    if response.status_code == case["expected_status"]:
        test_db["exam_ids"].add(UUID(data["id"]))

    assert response.status_code == case["expected_status"]
    assert data["jlpt_level"] == case["expected_level"]
    assert len(data["questions"]) == case["expected_question_count"]
    assert all(
        len(question["options"]) == case["expected_option_count"]
        for question in data["questions"]
    )


def test_generate_exam_invalid_level(exam_composer_cases):
    case = exam_composer_cases["invalid_level"]

    response = client.post("/api/exams/generate", json=case["request"])

    assert response.status_code == case["expected_status"]


def test_generate_exam_num_questions_out_of_range(exam_composer_cases):
    case = exam_composer_cases["num_questions_over_limit"]

    response = client.post("/api/exams/generate", json=case["request"])

    assert response.status_code == case["expected_status"]
