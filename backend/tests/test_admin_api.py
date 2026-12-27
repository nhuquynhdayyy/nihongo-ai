from uuid import UUID

from fastapi.testclient import TestClient
from sqlalchemy import func

from app.core.security import create_access_token
from app.main import app
from app.models.database import (
    Exam,
    ExamSubmission,
    Question,
    QuestionOption,
    ReadingPassage,
    User,
)


client = TestClient(app)


def _auth_header(user_id):
    token = create_access_token(data={"sub": user_id})
    return {"Authorization": f"Bearer {token}"}


def _track_imported_rows(test_db, case):
    db = test_db["session"]
    for imported in case["import_valid"]:
        question = (
            db.query(Question)
            .filter(Question.question_text == imported["question_text"])
            .first()
        )
        if question:
            test_db["exam_ids"].add(question.exam_id)
            exam = db.query(Exam).filter(Exam.id == question.exam_id).first()
            if exam and exam.passage_id:
                test_db["passage_ids"].add(exam.passage_id)


def test_admin_stats_report_counts_for_seeded_rows(admin_api_cases, test_db, seed_admin_sources):
    case = admin_api_cases
    db = test_db["session"]
    before_passages = db.query(ReadingPassage).count()
    before_questions = db.query(Question).count()
    before_question_types = dict(
        db.query(Question.question_type, func.count(Question.id))
        .group_by(Question.question_type)
        .all()
    )
    seed_admin_sources(test_db, case)
    headers = _auth_header(case["users"][0]["id"])
    after_response = client.get("/api/admin/stats", headers=headers)
    after = after_response.json()

    assert after_response.status_code == 200
    assert after["total_passages"] - before_passages == case[
        "stats_delta"
    ]["total_passages"]
    assert after["total_questions"] - before_questions == case[
        "stats_delta"
    ]["total_questions"]
    assert {
        question_type: after["questions_by_type"].get(question_type, 0)
        - before_question_types.get(question_type, 0)
        for question_type in case["stats_delta"]["questions_by_type"]
    } == case["stats_delta"]["questions_by_type"]


def test_admin_passage_list_filters_and_detail_includes_questions(
    admin_api_cases, test_db, seed_admin_sources
):
    case = admin_api_cases
    seed_admin_sources(test_db, case)
    headers = _auth_header(case["users"][0]["id"])

    listing = client.get(
        "/api/admin/passages", params=case["passage_list_query"], headers=headers
    )
    detail = client.get(
        f"/api/admin/passages/{case['passages'][0]['id']}", headers=headers
    )
    missing = client.get(
        f"/api/admin/passages/{case['expected']['missing_id']}", headers=headers
    )

    assert listing.status_code == 200
    assert listing.json()["total"] == case["expected"]["passage_question_count"]
    assert listing.json()["items"][0]["question_count"] == case["expected"][
        "passage_question_count"
    ]
    assert set(listing.json()["items"][0]["question_types"]) == {
        case["questions"][0]["question_type"]
    }
    assert detail.status_code == 200
    assert detail.json()["questions"][0]["id"] == case["questions"][0]["id"]
    assert len(detail.json()["questions"][0]["options"]) == len(
        case["questions"][0]["options"]
    )
    assert missing.status_code == case["expected"]["not_found_status"]


def test_admin_delete_passage_removes_related_exam_questions_and_options(
    admin_api_cases, test_db, seed_admin_sources
):
    case = admin_api_cases
    seed_admin_sources(test_db, case)
    passage_id = UUID(case["passages"][0]["id"])
    exam_id = UUID(case["exams"][0]["id"])
    question_id = UUID(case["questions"][0]["id"])
    headers = _auth_header(case["users"][0]["id"])

    response = client.delete(f"/api/admin/passages/{passage_id}", headers=headers)
    missing = client.delete(f"/api/admin/passages/{passage_id}", headers=headers)
    test_db["session"].expire_all()

    assert response.status_code == 200
    assert str(case["expected"]["passage_question_count"]) in response.json()[
        "message"
    ]
    assert test_db["session"].query(ReadingPassage).filter_by(id=passage_id).first() is None
    assert test_db["session"].query(Exam).filter_by(id=exam_id).first() is None
    assert test_db["session"].query(Question).filter_by(id=question_id).first() is None
    assert (
        test_db["session"]
        .query(QuestionOption)
        .filter_by(question_id=question_id)
        .count()
        == 0
    )
    assert missing.status_code == case["expected"]["not_found_status"]


def test_admin_import_questions_creates_passage_exam_and_options(
    admin_api_cases, test_db, seed_admin_sources
):
    case = admin_api_cases
    seed_admin_sources(test_db, case)
    headers = _auth_header(case["users"][0]["id"])
    try:
        response = client.post(
            "/api/admin/import-questions", json=case["import_valid"], headers=headers
        )
        _track_imported_rows(test_db, case)
        imported_question = (
            test_db["session"]
            .query(Question)
            .filter_by(question_text=case["import_valid"][0]["question_text"])
            .first()
        )
        empty = client.post("/api/admin/import-questions", json=[], headers=headers)
        invalid = client.post(
            "/api/admin/import-questions",
            json=case["import_invalid_correct_count"],
            headers=headers,
        )

        assert response.status_code == case["expected"]["created_status"]
        assert response.json()["total_questions"] == case["expected"]["import_count"]
        assert imported_question is not None
        assert imported_question.exam.skill_type == case["import_valid"][0]["skill"]
        assert imported_question.exam.passage is not None
        assert len(imported_question.options) == len(
            case["import_valid"][0]["options"]
        )
        assert sum(option.is_correct for option in imported_question.options) == 1
        assert empty.status_code == case["expected"]["empty_import_status"]
        assert invalid.status_code == case["expected"]["invalid_import_status"]
    finally:
        _track_imported_rows(test_db, case)


def test_admin_user_list_requires_admin_and_reports_submission_count(
    admin_api_cases, test_db, seed_admin_sources
):
    case = admin_api_cases
    seed_admin_sources(test_db, case)
    admin_user, target_user = case["users"]

    unauthenticated = client.get("/api/admin/users")
    non_admin = client.get(
        "/api/admin/users", headers=_auth_header(target_user["id"])
    )
    response = client.get(
        "/api/admin/users", headers=_auth_header(admin_user["id"])
    )
    seeded_user = next(
        item for item in response.json() if item["email"] == target_user["email"]
    )

    assert unauthenticated.status_code == case["expected"]["unauthenticated_status"]
    assert non_admin.status_code == case["expected"]["non_admin_status"]
    assert response.status_code == 200
    assert seeded_user["submission_count"] == case["expected"]["submission_count"]
    assert seeded_user["attempt_count"] == case["expected"]["submission_count"]


def test_admin_user_detail_and_role_update(admin_api_cases, test_db, seed_admin_sources):
    case = admin_api_cases
    seed_admin_sources(test_db, case)
    admin_user, target_user = case["users"]
    headers = _auth_header(admin_user["id"])

    detail = client.get(
        f"/api/admin/users/{target_user['id']}", headers=headers
    )
    missing = client.get(
        f"/api/admin/users/{case['expected']['missing_id']}", headers=headers
    )
    changed = client.patch(
        f"/api/admin/users/{target_user['id']}/role",
        params={"role": case["expected"]["role_after_update"]},
        headers=headers,
    )
    invalid = client.patch(
        f"/api/admin/users/{target_user['id']}/role",
        params={"role": case["expected"]["invalid_role"]},
        headers=headers,
    )
    missing_role_target = client.patch(
        f"/api/admin/users/{case['expected']['missing_id']}/role",
        params={"role": case["expected"]["role_after_update"]},
        headers=headers,
    )
    test_db["session"].expire_all()
    updated_user = (
        test_db["session"]
        .query(User)
        .filter_by(id=UUID(target_user["id"]))
        .one()
    )

    assert detail.status_code == 200
    assert len(detail.json()["submissions"]) == case["expected"]["submission_count"]
    assert missing.status_code == case["expected"]["not_found_status"]
    assert changed.status_code == 200
    assert updated_user.role == case["expected"]["role_after_update"]
    assert invalid.status_code == case["expected"]["invalid_role_status"]
    assert missing_role_target.status_code == case["expected"]["not_found_status"]


def test_admin_question_list_filters_paginates_and_deletes(
    admin_api_cases, test_db, seed_admin_sources
):
    case = admin_api_cases
    seed_admin_sources(test_db, case)
    headers = _auth_header(case["users"][0]["id"])
    response = client.get(
        "/api/admin/questions", params=case["question_list_query"], headers=headers
    )
    item = response.json()["items"][0]
    question_id = UUID(item["id"])
    invalid_page = client.get(
        "/api/admin/questions",
        params={**case["question_list_query"], "page": case["expected"]["invalid_page"]},
        headers=headers,
    )
    deleted = client.delete(f"/api/admin/questions/{question_id}", headers=headers)
    missing = client.delete(f"/api/admin/questions/{question_id}", headers=headers)

    assert response.status_code == 200
    assert response.json()["total"] == case["expected"]["question_list_count"]
    assert item["question_text"] == case["questions"][1]["question_text"]
    assert len(item["options"]) == len(case["questions"][1]["options"])
    assert invalid_page.status_code == case["expected"]["invalid_page_status"]
    assert deleted.status_code == case["expected"]["question_delete_status"]
    assert missing.status_code == case["expected"]["not_found_status"]
