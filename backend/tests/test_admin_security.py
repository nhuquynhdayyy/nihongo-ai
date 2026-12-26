from uuid import UUID

import pytest
from fastapi.testclient import TestClient

from app.core.security import create_access_token
from app.main import app
from app.models.database import Exam, Question


client = TestClient(app)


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


@pytest.mark.parametrize(
    "route_name",
    [
        "stats",
        "passages",
        "passage_detail",
        "passage_delete",
        "import_questions",
        "users",
        "user_detail",
        "user_role",
        "questions",
        "question_delete",
    ],
)
@pytest.mark.parametrize("principal", ["anonymous", "regular_user"])
def test_every_admin_route_requires_admin(
    route_name, principal, admin_api_cases, test_db, seed_admin_sources
):
    case = admin_api_cases
    seed_admin_sources(test_db, case)
    route = case["route_access"][route_name]
    path_values = {
        "passage_id": case["passages"][0]["id"],
        "user_id": case["users"][1]["id"],
        "question_id": case["questions"][1]["id"],
    }
    route_path = route["path"]
    for placeholder, fixture_key in route.get("path_values", {}).items():
        route_path = route_path.replace(
            "{" + placeholder + "}", path_values[fixture_key]
        )

    request_kwargs = {"params": route.get("params")}
    if "body_key" in route:
        request_kwargs["json"] = case[route["body_key"]]
    headers = None
    expected_status = case["expected"]["route_anonymous_status"]
    if principal == "regular_user":
        user_id = case["users"][1]["id"]
        token = create_access_token(data={"sub": user_id})
        headers = {"Authorization": f"Bearer {token}"}
        expected_status = case["expected"]["route_user_status"]

    try:
        response = client.request(
            route["method"], route_path, headers=headers, **request_kwargs
        )
    finally:
        _track_imported_rows(test_db, case)

    assert response.status_code == expected_status
