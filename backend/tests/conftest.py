import json
import os
from pathlib import Path
from uuid import uuid4
from uuid import UUID

import pytest
from sqlalchemy import create_engine, text
from sqlalchemy.engine import make_url

from app.core.database import SessionLocal
from app.models.database import (
    Exam,
    ExamSubmission,
    DailyTaskProgress,
    Question,
    QuestionOption,
    ReadingPassage,
    User,
    UserWeaknessTracking,
)


FIXTURE_ROOT = Path(__file__).parent / "fixtures"


def load_test_fixture(name: str):
    with (FIXTURE_ROOT / f"{name}.json").open(encoding="utf-8") as fixture_file:
        return json.load(fixture_file)


@pytest.fixture
def notebook_service_cases():
    return load_test_fixture("notebook_service")


@pytest.fixture
def exam_composer_cases():
    return load_test_fixture("exam_composer")


@pytest.fixture
def composite_api_cases():
    return load_test_fixture("composite_api_filter")


@pytest.fixture
def translation_service_cases():
    return load_test_fixture("translation_service")


@pytest.fixture
def composite_migration_cases():
    return load_test_fixture("composite_migration")


@pytest.fixture
def admin_api_cases():
    return load_test_fixture("admin_api")


@pytest.fixture
def reading_custom_service_cases():
    return load_test_fixture("reading_custom_service")


@pytest.fixture
def mixed_submission_cases():
    return load_test_fixture("mixed_exam_submission")


@pytest.fixture
def mixed_submission_fixture(mixed_submission_cases):
    from app.core.security import create_access_token

    case = mixed_submission_cases["mixed_exam"]
    db = SessionLocal()
    user_data = case["user"]
    exam_data = case["exam"]
    question_data = case["question"]
    user = User(
        id=UUID(user_data["id"]),
        email=user_data["email"],
        hashed_password=user_data["hashed_password"],
        role=user_data["role"],
    )
    exam = Exam(
        id=UUID(exam_data["id"]),
        title=exam_data["title"],
        skill_type=exam_data["skill_type"],
        jlpt_level=exam_data["jlpt_level"],
        is_generated_by_ai=exam_data["is_generated_by_ai"],
        is_composite=exam_data["is_composite"],
    )
    question = Question(
        id=UUID(question_data["id"]),
        exam_id=exam.id,
        question_text=question_data["question_text"],
        question_type=question_data["question_type"],
        explanation=question_data["explanation"],
        evidence=question_data["evidence"],
        options=[
            QuestionOption(
                id=UUID(option["id"]),
                option_key=option["key"],
                option_text=option["text"],
                is_correct=option["correct"],
            )
            for option in question_data["options"]
        ],
    )
    exam.questions = [question]
    db.add_all([user, exam])
    db.commit()
    token = create_access_token(data={"sub": str(user.id), "role": user.role})

    yield db, user, exam, question, {"Authorization": f"Bearer {token}"}

    db.query(DailyTaskProgress).filter(
        DailyTaskProgress.user_id == user.id
    ).delete(synchronize_session=False)
    db.query(UserWeaknessTracking).filter(
        UserWeaknessTracking.user_id == user.id
    ).delete(synchronize_session=False)
    db.query(ExamSubmission).filter(
        ExamSubmission.user_id == user.id
    ).delete(synchronize_session=False)
    db.delete(exam)
    db.delete(user)
    db.commit()
    db.close()


@pytest.fixture
def temporary_migration_database():
    configured_url = os.environ["DATABASE_URL"]
    base_url = make_url(configured_url)
    if not base_url.database or not base_url.database.endswith("_test"):
        raise RuntimeError("DATABASE_URL must point to a *_test database")

    database_name = f"{base_url.database}_migration_{uuid4().hex[:10]}"
    admin_engine = create_engine(base_url.set(database="postgres"))
    created = False
    try:
        with admin_engine.connect().execution_options(
            isolation_level="AUTOCOMMIT"
        ) as connection:
            connection.exec_driver_sql(f'CREATE DATABASE "{database_name}"')
        created = True
        yield base_url.set(database=database_name)
    finally:
        if created:
            with admin_engine.connect().execution_options(
                isolation_level="AUTOCOMMIT"
            ) as connection:
                connection.exec_driver_sql(
                    f' DROP DATABASE "{database_name}" WITH (FORCE)'
                )
        admin_engine.dispose()


@pytest.fixture
def test_db():
    db = SessionLocal()
    state = {
        "session": db,
        "exam_ids": set(),
        "passage_ids": set(),
        "user_ids": set(),
    }
    try:
        yield state
    finally:
        db.rollback()
        if state["user_ids"]:
            db.query(ExamSubmission).filter(
                ExamSubmission.user_id.in_(state["user_ids"])
            ).delete(synchronize_session=False)
            db.query(User).filter(User.id.in_(state["user_ids"])).delete(
                synchronize_session=False
            )
        if state["exam_ids"]:
            db.query(Exam).filter(Exam.id.in_(state["exam_ids"])).delete(
                synchronize_session=False
            )
        if state["passage_ids"]:
            db.query(ReadingPassage).filter(
                ReadingPassage.id.in_(state["passage_ids"])
            ).delete(synchronize_session=False)
        db.commit()
        db.close()


@pytest.fixture
def seed_exam_sources():
    def seed(test_db_state, case):
        db = test_db_state["session"]
        for data in case.get("passages", []):
            passage = ReadingPassage(
                id=UUID(data["id"]),
                title=data["title"],
                clean_content=data["clean_content"],
                raw_html=data["raw_html"],
                source_url=data["source_url"],
                jlpt_level=data["jlpt_level"],
            )
            db.add(passage)
            test_db_state["passage_ids"].add(passage.id)

        for data in case["source_exams"]:
            exam = Exam(
                id=UUID(data["id"]),
                title=data["title"],
                skill_type=data["skill_type"],
                jlpt_level=data["jlpt_level"],
                passage_id=UUID(data["passage_id"]) if data["passage_id"] else None,
                is_generated_by_ai=data["is_generated_by_ai"],
                is_composite=data.get("is_composite", False),
            )
            db.add(exam)
            test_db_state["exam_ids"].add(exam.id)

        questions = []
        for data in case["source_questions"]:
            question = Question(
                id=UUID(data["id"]),
                exam_id=UUID(data["exam_id"]),
                question_text=data["question_text"],
                question_type=data["question_type"],
                correct_answer=data["correct_answer"],
                explanation=data["explanation"],
                evidence=data["evidence"],
            )
            question.options = [
                QuestionOption(
                    id=UUID(option["id"]),
                    option_key=option["key"],
                    option_text=option["text"],
                    is_correct=option["correct"],
                )
                for option in data["options"]
            ]
            db.add(question)
            questions.append(question)

        db.commit()
        return questions

    return seed


@pytest.fixture
def seed_admin_sources():
    def seed(test_db_state, case):
        db = test_db_state["session"]
        for data in case.get("passages", []):
            passage = ReadingPassage(
                id=UUID(data["id"]),
                title=data["title"],
                clean_content=data["clean_content"],
                raw_html=data["raw_html"],
                source_url=data["source_url"],
                jlpt_level=data["jlpt_level"],
            )
            db.add(passage)
            test_db_state["passage_ids"].add(passage.id)

        for data in case["exams"]:
            exam = Exam(
                id=UUID(data["id"]),
                title=data["title"],
                skill_type=data["skill_type"],
                jlpt_level=data["jlpt_level"],
                passage_id=UUID(data["passage_id"]) if data["passage_id"] else None,
                is_generated_by_ai=data["is_generated_by_ai"],
                is_composite=data["is_composite"],
            )
            db.add(exam)
            test_db_state["exam_ids"].add(exam.id)

        for data in case["questions"]:
            question = Question(
                id=UUID(data["id"]),
                exam_id=UUID(data["exam_id"]),
                question_text=data["question_text"],
                question_type=data["question_type"],
                correct_answer=data["correct_answer"],
                explanation=data["explanation"],
                evidence=data["evidence"],
            )
            question.options = [
                QuestionOption(
                    id=UUID(option["id"]),
                    option_key=option["key"],
                    option_text=option["text"],
                    is_correct=option["correct"],
                )
                for option in data["options"]
            ]
            db.add(question)

        for data in case["users"]:
            user = User(
                id=UUID(data["id"]),
                email=data["email"],
                full_name=data["full_name"],
                role=data["role"],
                target_level=data["target_level"],
                hashed_password=data["hashed_password"],
            )
            db.add(user)
            test_db_state["user_ids"].add(user.id)

        for data in case["submissions"]:
            db.add(
                ExamSubmission(
                    id=UUID(data["id"]),
                    user_id=UUID(data["user_id"]),
                    exam_id=UUID(data["exam_id"]),
                    exam_type=data["exam_type"],
                    total_questions=data["total_questions"],
                    correct_count=data["correct_count"],
                    score=data["score"],
                    duration_seconds=data["duration_seconds"],
                )
            )

        db.commit()

    return seed
