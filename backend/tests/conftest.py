import json
from pathlib import Path
from uuid import UUID

import pytest

from app.core.database import SessionLocal
from app.models.database import Exam, Question, QuestionOption, ReadingPassage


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
def test_db():
    db = SessionLocal()
    state = {"session": db, "exam_ids": set(), "passage_ids": set()}
    try:
        yield state
    finally:
        db.rollback()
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
