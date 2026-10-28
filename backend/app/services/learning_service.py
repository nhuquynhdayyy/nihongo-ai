import re
import random
import unicodedata
from datetime import datetime, timedelta
from typing import Any, Sequence

import romkan


LEITNER_INTERVALS_DAYS = (0, 1, 3, 7, 14, 30)
MAX_LEITNER_BOX = len(LEITNER_INTERVALS_DAYS) - 1


def normalize_text(value: str) -> str:
    value = unicodedata.normalize("NFKC", value or "").casefold()
    return re.sub(r"[\s。、．，,.!?！？\-_・]", "", value)


def normalize_reading(value: str) -> str:
    compact = normalize_text(value)
    try:
        return romkan.to_hiragana(compact)
    except (TypeError, ValueError):
        return compact


def type_answer_matches(answer: str, furigana: str | None, romaji: str | None, word: str) -> bool:
    expected = [furigana, romaji, word]
    normalized_answer = normalize_reading(answer)
    return any(candidate and normalized_answer == normalize_reading(candidate) for candidate in expected)


def leitner_review(box: int, correct: bool, now: datetime) -> dict[str, object]:
    """Return the next durable SRS values without mutating a database row."""
    current_box = max(0, min(MAX_LEITNER_BOX, int(box or 0)))
    next_box = min(MAX_LEITNER_BOX, current_box + 1) if correct else max(0, current_box - 1)
    interval = LEITNER_INTERVALS_DAYS[next_box] if correct else 0
    return {
        "leitner_box": next_box,
        "state": "known" if correct and next_box >= 2 else "learning",
        "next_review_at": now + timedelta(days=interval),
        "last_reviewed_at": now,
    }


def lesson_is_unlocked(previous_known: int | None, previous_total: int | None) -> bool:
    if previous_total is None or previous_total <= 0:
        return False
    return (previous_known or 0) / previous_total >= 0.8


SESSION_WORDS = 8
BATCH_WORDS = 4
SESSIONS_PER_CHUNK = 1
WORDS_PER_CHUNK = SESSION_WORDS * SESSIONS_PER_CHUNK
QUESTION_KINDS = ("rmcq", "listen", "type")


def _rotate_if_same(items: list[dict[str, Any]], previous_word_id: str | None) -> list[dict[str, Any]]:
    """Keep phase boundaries interleaved without changing the random order materially."""
    if previous_word_id and len(items) > 1 and items[0]["word_id"] == previous_word_id:
        items.append(items.pop(0))
    return items


def build_session_plan(words: Sequence[dict[str, Any]], seed: int | None = None) -> list[dict[str, Any]]:
    """Build the server-owned Memrise-style queue for up to eight words.

    The function is deliberately pure: it only consumes word dictionaries and an
    optional seed. Runtime fields are included in each step so the API can persist
    the queue in one JSON column and safely reinsert a failed step later.
    """
    selected = list(words)[:SESSION_WORDS]
    if not selected:
        return []
    rng = random.Random(seed)
    batches = [selected[:BATCH_WORDS], selected[BATCH_WORDS:SESSION_WORDS]]
    plan: list[dict[str, Any]] = []
    step_no = 0

    def add(word: dict[str, Any], kind: str, phase: int, batch_index: int | None = None) -> None:
        nonlocal step_no
        plan.append({
            "step_id": f"s{step_no}",
            "word_id": str(word["word_id"]),
            "kind": kind,
            "phase": phase,
            "batch_index": batch_index,
            "status": "pending",
            "attempts": 0,
            "wrong": False,
        })
        step_no += 1

    for batch_no, batch in enumerate(batches):
        # Phase 1 intentionally allows intro -> mcq for the same word.
        for word in batch:
            add(word, "intro", 1, batch_no)
            add(word, "mcq", 1, batch_no)

        # Each word changes question type in the second round. Shuffle only the
        # order, not the original index used to choose its type.
        previous = plan[-1]["word_id"] if plan else None
        for round_no in range(2):
            shuffled = list(enumerate(batch))
            rng.shuffle(shuffled)
            ordered = [word for _, word in shuffled]
            _rotate_if_same(ordered, previous)
            for word in ordered:
                original_index = next(i for i, candidate in enumerate(batch) if candidate["word_id"] == word["word_id"])
                add(word, QUESTION_KINDS[(original_index + round_no) % len(QUESTION_KINDS)], 2, batch_no)
            previous = plan[-1]["word_id"]

    # Final review uses all words and alternates typing/listening.
    shuffled = list(selected)
    rng.shuffle(shuffled)
    previous = plan[-1]["word_id"] if plan else None
    _rotate_if_same(shuffled, previous)
    for index, word in enumerate(shuffled):
        add(word, "type" if index % 2 == 0 else "listen", 3, None)
    return plan


def retry_after_four(queue: Sequence[dict[str, Any]], current: dict[str, Any]) -> list[dict[str, Any]]:
    """Reinsert a wrong step four positions after the current cursor."""
    remaining = list(queue)
    insert_at = min(4, len(remaining))
    retry = dict(current)
    retry["attempts"] = int(retry.get("attempts", 0)) + 1
    retry["wrong"] = True
    retry["step_id"] = f"{current.get('step_id', 'step')}-r{retry['attempts']}"
    remaining.insert(insert_at, retry)
    return remaining


def chunk_count(total_words: int) -> int:
    return max(1, (max(total_words, 1) + WORDS_PER_CHUNK - 1) // WORDS_PER_CHUNK)


def calculate_answer_xp(correct: bool, first_correct: bool) -> int:
    """Award XP only for the first correct answer of a step."""
    return 10 if correct and first_correct else 0


def update_combo(combo: int, correct: bool) -> int:
    return max(0, int(combo)) + 1 if correct else 0

