import asyncio
from uuid import UUID

from app.models.database import Exam, Question, QuestionOption, ReadingPassage
from app.schemas.exam import ExamGenerateRequest
from app.services.exam_composer import _clone_question, _pick_questions, compose_exam


def test_mini_exam_clones_selected_questions_and_skips_reading(
    exam_composer_cases, test_db, seed_exam_sources
):
    case = exam_composer_cases["mini_exam"]
    sources = seed_exam_sources(test_db, case)

    result = asyncio.run(
        compose_exam(test_db["session"], ExamGenerateRequest(**case["request"]))
    )
    test_db["exam_ids"].add(result.id)

    assert len(result.questions) == case["expected_question_count"]
    assert result.jlpt_level == case["expected_level"]
    assert result.skill_type == case["expected_skill_type"]
    assert result.passage is case["expected_passage"]
    assert {question.question_type for question in result.questions} == {
        source.question_type for source in sources
    }
    assert len({question.id for question in result.questions}) == case[
        "expected_question_count"
    ]
    assert all(
        question.id != source.id
        for question in result.questions
        for source in sources
    )
    source_options = {
        source.question_type: {option.option_text for option in source.options}
        for source in sources
    }
    assert all(
        {option.option_text for option in question.options}
        == source_options[question.question_type]
        for question in result.questions
    )


def test_reading_clone_embeds_passage_and_preserves_answer_metadata(
    exam_composer_cases,
):
    case = exam_composer_cases["reading_clone"]
    passage_case = case["passages"][0]
    exam_case = case["source_exams"][0]
    source_case = case["source_question"]
    passage = ReadingPassage(
        id=UUID(passage_case["id"]),
        title=passage_case["title"],
        clean_content=passage_case["clean_content"],
        raw_html=passage_case["raw_html"],
        source_url=passage_case["source_url"],
        jlpt_level=passage_case["jlpt_level"],
    )
    source_exam = Exam(
        id=UUID(exam_case["id"]),
        title=exam_case["title"],
        skill_type=exam_case["skill_type"],
        jlpt_level=exam_case["jlpt_level"],
        is_generated_by_ai=exam_case["is_generated_by_ai"],
        passage=passage,
    )
    source = Question(
        id=UUID(source_case["id"]),
        exam=source_exam,
        question_text=source_case["question_text"],
        question_type=source_case["question_type"],
        correct_answer=source_case["correct_answer"],
        explanation=source_case["explanation"],
        evidence=source_case["evidence"],
    )
    source.options = [
        QuestionOption(
            id=UUID(option["id"]),
            option_key=option["key"],
            option_text=option["text"],
            is_correct=option["correct"],
        )
        for option in source_case["options"]
    ]

    clone = _clone_question(source, UUID(case["target_exam_id"]))

    assert clone.question_text == case["expected_prefix"] + source_case["question_text"]
    assert {option.option_key for option in clone.options} == set(
        case["expected_option_keys"]
    )
    assert {option.option_key for option in clone.options if option.is_correct} == set(
        case["expected_correct_option_keys"]
    )


def test_question_query_excludes_previously_selected_ids_on_test_database(
    exam_composer_cases, test_db, seed_exam_sources
):
    case = exam_composer_cases["exclude_selected_question"]
    sources = seed_exam_sources(test_db, case)
    request = case["request"]

    initially_selected = _pick_questions(
        test_db["session"],
        request["jlpt_level"],
        request["skill_type"],
        request["num_questions"],
    )
    excluding_selected = _pick_questions(
        test_db["session"],
        request["jlpt_level"],
        request["skill_type"],
        request["num_questions"],
        exclude_ids=[source.id for source in initially_selected],
    )

    assert [str(question.id) for question in initially_selected] == case[
        "expected_initial_selected_ids"
    ]
    assert [str(question.id) for question in excluding_selected] == case[
        "expected_excluded_selected_ids"
    ]


def test_repeated_composition_does_not_reselect_clones_or_repeat_passage(
    exam_composer_cases, test_db, seed_exam_sources
):
    case = exam_composer_cases["repeated_composition"]
    seed_exam_sources(test_db, case)
    passage_text = case["passages"][0]["clean_content"]
    results = []

    for _ in range(case["run_count"]):
        result = asyncio.run(
            compose_exam(
                test_db["session"], ExamGenerateRequest(**case["request"])
            )
        )
        test_db["exam_ids"].add(result.id)
        results.append(result)

    actual = {
        "question_counts": [len(result.questions) for result in results],
        "unique_question_text_counts": [
            len({question.question_text for question in result.questions})
            for result in results
        ],
        "passage_occurrences": [
            sum(
                question.question_text.count(passage_text)
                for question in result.questions
            )
            for result in results
        ],
    }
    expected = {
        "question_counts": case["expected_question_counts"],
        "unique_question_text_counts": case[
            "expected_unique_question_text_counts"
        ],
        "passage_occurrences": case["expected_passage_occurrences"],
    }

    assert actual == expected
