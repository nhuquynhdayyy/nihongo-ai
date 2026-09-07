import pytest
from app.core.validators import validate_single_correct_answer, validate_groundedness, ValidationError


def test_valid_options_pass():
    options = {"A": "はしる", "B": "あるく", "C": "およぐ", "D": "とぶ"}
    validate_single_correct_answer(options, "A")  # không raise là pass


def test_duplicate_options_raise():
    options = {"A": "はしる", "B": "はしる", "C": "およぐ", "D": "とぶ"}
    with pytest.raises(ValidationError, match="trùng nội dung"):
        validate_single_correct_answer(options, "A")


def test_empty_option_raise():
    options = {"A": "はしる", "B": "", "C": "およぐ", "D": "とぶ"}
    with pytest.raises(ValidationError, match="bị rỗng"):
        validate_single_correct_answer(options, "A")


def test_correct_key_not_in_options_raise():
    options = {"A": "はしる", "B": "あるく", "C": "およぐ", "D": "とぶ"}
    with pytest.raises(ValidationError, match="không khớp"):
        validate_single_correct_answer(options, "E")


def test_groundedness_true_when_substring():
    assert validate_groundedness("先週オープンしました", "先週、駅前に新しいコンビニが先週オープンしました。")


def test_groundedness_false_when_not_found():
    assert not validate_groundedness("来週オープンします", "先週、駅前に新しいコンビニがオープンしました。")