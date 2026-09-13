import uuid
from unittest.mock import patch
from fastapi.testclient import TestClient
from app.main import app
from app.core.database import SessionLocal
from app.models.database import Exam, Question, QuestionOption, ReadingPassage
from app.schemas.reading import ReadingQuestionSetSchema, ReadingQuestionSchema

client = TestClient(app)

SAMPLE_TEXT = "先週、駅前に新しいコンビニがオープンしました。24時間営業で、パンやおにぎりが買えます。"

FAKE_AI_RESULT = ReadingQuestionSetSchema(questions=[
    ReadingQuestionSchema(
        question_text="このコンビニはいつ開店しましたか。",
        option_a="今日", option_b="先週", option_c="来週", option_d="去年",
        correct_option="B",
        evidence="先週、駅前に新しいコンビニがオープンしました。",  # khớp thật với SAMPLE_TEXT
        explanation="文章に「先週」と書いてあります。",
    ),
    ReadingQuestionSchema(
        question_text="このコンビニは何時間営業していますか。",
        option_a="8時間", option_b="12時間", option_c="24時間", option_d="わからない",
        correct_option="C",
        evidence="このコンビニは一年中休みません。",  # CỐ Ý sai — không có trong SAMPLE_TEXT, để test lọc groundedness
        explanation="ダミー",
    ),
])


@patch("app.services.reading_service.generate_structured_ai", return_value=FAKE_AI_RESULT)
def test_generate_reading_questions_filters_ungrounded(mock_ai):
    db = SessionLocal()
    passage = ReadingPassage(
        id=uuid.uuid4(), title="Test Passage", clean_content=SAMPLE_TEXT,
        raw_html="<p></p>", jlpt_level="N5",
    )
    db.add(passage)
    db.commit()
    db.refresh(passage)
    db.close()

    response = client.post("/api/reading/generate-questions", json={
        "passage_id": str(passage.id),
        "num_questions": 2,
    })

    assert response.status_code == 200
    data = response.json()
    # Chỉ 1/2 câu được giữ lại — câu có evidence bịa phải bị loại
    assert len(data) == 1
    assert data[0]["question_text"] == "このコンビニはいつ開店しましたか。"


def test_generate_reading_questions_invalid_passage_id():
    response = client.post("/api/reading/generate-questions", json={
        "passage_id": str(uuid.uuid4()),  # ID không tồn tại
        "num_questions": 2,
    })
    assert response.status_code == 404


def _create_submit_exam():
    db = SessionLocal()
    exam = Exam(id=uuid.uuid4(), title="Submit test", skill_type="READING", jlpt_level="N5")
    question = Question(
        id=uuid.uuid4(), exam_id=exam.id, question_text="問題です。", question_type="READING_COMP",
        explanation="A là đáp án đúng.", evidence="Dẫn chứng trong bài đọc.",
    )
    question.options = [
        QuestionOption(id=uuid.uuid4(), option_key="A", option_text="Đúng", is_correct=True),
        QuestionOption(id=uuid.uuid4(), option_key="B", option_text="Sai", is_correct=False),
        QuestionOption(id=uuid.uuid4(), option_key="C", option_text="Sai", is_correct=False),
        QuestionOption(id=uuid.uuid4(), option_key="D", option_text="Sai", is_correct=False),
    ]
    exam.questions = [question]
    db.add(exam)
    db.commit()
    exam_id, question_id = exam.id, question.id
    db.close()
    return exam_id, question_id


def test_submit_reading_returns_answer_and_explanation():
    exam_id, question_id = _create_submit_exam()

    response = client.post("/api/reading/submit", json={
        "exam_id": str(exam_id),
        "answers": [{"question_id": str(question_id), "selected_option": "B"}],
    })

    assert response.status_code == 200
    data = response.json()
    assert data["total"] == 1
    assert data["correct"] == 0
    assert data["results"][0]["correct_option"] == "A"
    assert data["results"][0]["explanation"] == "A là đáp án đúng."
    assert data["results"][0]["evidence"] == "Dẫn chứng trong bài đọc."


def test_submit_reading_rejects_invalid_option():
    response = client.post("/api/reading/submit", json={
        "answers": [{"question_id": str(uuid.uuid4()), "selected_option": "E"}],
    })

    assert response.status_code == 422
