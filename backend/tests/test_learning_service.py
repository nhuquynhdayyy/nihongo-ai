from datetime import datetime

from app.services.learning_service import (
    build_session_plan,
    calculate_answer_xp,
    retry_after_four,
    lesson_is_unlocked,
    leitner_review,
    normalize_reading,
    type_answer_matches,
    update_combo,
)


def test_type_answer_accepts_hiragana_and_romaji_case_insensitively():
    assert type_answer_matches("watashi", "わたし", "watashi", "私")
    assert type_answer_matches(" わたし ", "わたし", "watashi", "私")
    assert not type_answer_matches("anata", "わたし", "watashi", "私")


def test_normalize_reading_removes_spaces_and_converts_romaji():
    assert normalize_reading(" WaTaShi ") == "わたし"
    assert normalize_reading(" わたし ") == "わたし"


def test_leitner_moves_forward_on_success_and_back_on_failure():
    now = datetime(2026, 10, 28, 12, 0, 0)
    success = leitner_review(2, True, now)
    failure = leitner_review(2, False, now)
    assert success["leitner_box"] == 3
    assert success["state"] == "known"
    assert failure["leitner_box"] == 1
    assert failure["state"] == "learning"
    assert failure["next_review_at"] == now


def test_leitner_clamps_boxes_and_uses_configured_intervals():
    now = datetime(2026, 10, 28, 12, 0, 0)
    promoted = leitner_review(99, True, now)
    reset = leitner_review(-5, False, now)

    assert promoted["leitner_box"] == 5
    assert promoted["next_review_at"] == datetime(2026, 11, 27, 12, 0, 0)
    assert reset["leitner_box"] == 0
    assert reset["next_review_at"] == now


def test_lesson_unlock_requires_eighty_percent_of_previous_lesson():
    assert not lesson_is_unlocked(7, 10)
    assert lesson_is_unlocked(8, 10)
    assert not lesson_is_unlocked(0, 0)


def test_session_plan_interleaves_two_batches_and_uses_all_question_forms():
    words = [{"word_id": str(index)} for index in range(8)]
    plan = build_session_plan(words, seed=7)

    assert len(plan) == 40
    assert [(step["word_id"], step["kind"]) for step in plan[:8]] == [
        ("0", "intro"), ("0", "mcq"), ("1", "intro"), ("1", "mcq"),
        ("2", "intro"), ("2", "mcq"), ("3", "intro"), ("3", "mcq"),
    ]
    for index in range(8):
        kinds = {step["kind"] for step in plan if step["word_id"] == str(index)}
        assert {"intro", "mcq"}.issubset(kinds)
        assert len(kinds) >= 4
    for previous, current in zip(plan, plan[1:]):
        assert previous["word_id"] != current["word_id"] or (previous["kind"], current["kind"]) == ("intro", "mcq")


def test_wrong_step_is_inserted_four_positions_after_current():
    queue = [{"step_id": f"s{i}", "word_id": str(i), "attempts": 0, "wrong": False} for i in range(6)]
    result = retry_after_four(queue[1:], queue[0])
    assert result[4]["step_id"] == "s0-r1"
    assert result[4]["wrong"] is True


def test_retry_does_not_change_original_queue_objects():
    queue = [{"step_id": "s1", "word_id": "a", "attempts": 0, "wrong": False}]
    retry_after_four(queue, queue[0])
    assert queue[0]["attempts"] == 0


def test_xp_and_combo_are_server_rules():
    assert calculate_answer_xp(True, True) == 10
    assert calculate_answer_xp(True, False) == 0
    assert calculate_answer_xp(False, True) == 0
    assert update_combo(2, True) == 3
    assert update_combo(3, False) == 0

