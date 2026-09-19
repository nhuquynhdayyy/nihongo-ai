import random
from threading import Lock
import uuid

from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.core.ai import generate_structured_ai
from app.core.database import SessionLocal
from app.core.validators import ValidationError, validate_single_correct_answer
from app.models.database import Grammar
from app.schemas.question import QuestionOptionOut, QuestionOut


MAX_RETRIES = 3
QUESTION_MODES = ("particle", "verb_form")
VALID_PARTICLES = {
    "\u306f", "\u304c", "\u3092", "\u306b", "\u3067", "\u3078", "\u3068",
    "\u3082", "\u306e", "\u304b\u3089", "\u307e\u3067", "\u3088\u308a", "\u3084",
}
PARTICLES = {"は", "が", "を", "に", "で", "へ", "と", "も", "の", "から", "まで", "より", "や"}

# Grammar questions are generated in memory for the current practice session.
# Answers are exposed only through the check-answer endpoint after submission.
_ANSWER_STORE: dict[uuid.UUID, tuple[str, str]] = {}
_ANSWER_STORE_LOCK = Lock()


class GrammarQuestionRaw(BaseModel):
    question_text: str
    option_a: str
    option_b: str
    option_c: str
    option_d: str
    correct_option: str
    explanation: str


def _grammar_context(grammar: Grammar) -> str:
    example = grammar.usage_notes or ""
    return (
        f"Pattern: {grammar.pattern}\n"
        f"Meaning Vietnamese: {grammar.meaning_vi}\n"
        f"Example sentence: {example}"
    )


def _build_prompt(level: str, grammar: Grammar, question_mode: str) -> str:
    mode_label = (
        "fill in the correct Japanese particle such as は, が, を, に, で, へ, と"
        if question_mode == "particle"
        else "choose the correct Japanese verb form or conjugation"
    )
    return f"""You are creating one JLPT {level} grammar multiple-choice question.
Use this grammar point as the main context:
{_grammar_context(grammar)}

Task type: {mode_label}.

For particle mode, every option must be exactly one of these particles:
\u306f, \u304c, \u3092, \u306b, \u3067, \u3078, \u3068, \u3082, \u306e, \u304b\u3089, \u307e\u3067, \u3088\u308a, \u3084.

Return exactly one GRAMMAR_CHOICE question with four options A, B, C, D.
"correct_option" MUST be strictly one single uppercase letter: "A", "B", "C", or "D" (DO NOT return "option_a").
Only one option may be correct.
Do not leave any option empty.
Do not duplicate option text.
Keep the question suitable for JLPT {level} learners.
The explanation should be in Vietnamese and briefly explain why the answer is correct."""


def _get_grammar(
    db: Session,
    level: str,
    grammar_pattern: str | None = None,
    excluded_patterns: set[str] | None = None,
) -> Grammar:
    query = db.query(Grammar).filter(Grammar.jlpt_level == level)
    if grammar_pattern:
        query = query.filter(Grammar.pattern == grammar_pattern)

    grammars = query.all()
    if excluded_patterns and not grammar_pattern:
        filtered = [grammar for grammar in grammars if grammar.pattern not in excluded_patterns]
        if filtered:
            grammars = filtered

    if not grammars:
        detail = f"No grammar sample found for level {level}"
        if grammar_pattern:
            detail += f" and pattern {grammar_pattern}"
        raise ValueError(detail)

    return random.choice(grammars)


def _validate_question_mode(raw: GrammarQuestionRaw, question_mode: str | None) -> None:
    if question_mode == "particle":
        options = {raw.option_a.strip(), raw.option_b.strip(), raw.option_c.strip(), raw.option_d.strip()}
        if not options.issubset(VALID_PARTICLES):
            raise ValidationError("Particle mode requires four Japanese particle options")
    elif question_mode == "verb_form":
        options = {raw.option_a.strip(), raw.option_b.strip(), raw.option_c.strip(), raw.option_d.strip()}
        if options.issubset(PARTICLES):
            raise ValidationError("Verb-form mode requires verb-form options")


def _raw_to_question(raw: GrammarQuestionRaw, question_mode: str | None = None) -> QuestionOut:
    _validate_question_mode(raw, question_mode)
    options_map = {
        "A": raw.option_a,
        "B": raw.option_b,
        "C": raw.option_c,
        "D": raw.option_d,
    }
    # Chuẩn hóa nếu Gemini trả về "option_a", "option a", "a", v.v.
    normalized_correct = raw.correct_option.strip().upper()
    if normalized_correct.startswith("OPTION_"):
        normalized_correct = normalized_correct.replace("OPTION_", "")
    elif normalized_correct.startswith("OPTION "):
        normalized_correct = normalized_correct.replace("OPTION ", "")
    normalized_correct = normalized_correct[:1]

    validate_single_correct_answer(options_map, normalized_correct)

    question = QuestionOut(
        id=uuid.uuid4(),
        question_text=raw.question_text,
        question_type="GRAMMAR_CHOICE",
        options=[
            QuestionOptionOut(
                id=uuid.uuid4(),
                option_key=key,
                option_text=value,
            )
            for key, value in options_map.items()
        ],
    )
    with _ANSWER_STORE_LOCK:
        _ANSWER_STORE[question.id] = (normalized_correct, raw.explanation)
    return question


def check_grammar_answer(question_id: uuid.UUID, selected_option: str) -> tuple[bool, str, str] | None:
    """Check an answer without exposing the answer in the generate response."""
    with _ANSWER_STORE_LOCK:
        answer = _ANSWER_STORE.get(question_id)

    if answer is None:
        return None

    correct_option, explanation = answer
    return selected_option == correct_option, correct_option, explanation


def generate_grammar_question(
    level: str,
    grammar_pattern: str | None = None,
    excluded_patterns: set[str] | None = None,
    question_mode: str | None = None,
) -> QuestionOut:
    db = SessionLocal()
    try:
        grammar = _get_grammar(db, level, grammar_pattern, excluded_patterns)
        last_error: Exception | None = None

        for _attempt in range(MAX_RETRIES):
            raw = generate_structured_ai(
                prompt=_build_prompt(level, grammar, question_mode or random.choice(QUESTION_MODES)),
                response_schema=GrammarQuestionRaw,
                temperature=0.2,
            )
            try:
                return _raw_to_question(raw, question_mode)
            except ValidationError as exc:
                last_error = exc

        raise ValidationError(
            f"AI generated invalid grammar question after {MAX_RETRIES} retries: {last_error}"
        )
    finally:
        db.close()


def generate_grammar_questions_batch(level: str, count: int, question_mode: str | None = None) -> list[QuestionOut]:
    db = SessionLocal()
    try:
        available_patterns = [
            row[0]
            for row in db.query(Grammar.pattern)
            .filter(Grammar.jlpt_level == level)
            .distinct()
            .all()
        ]
    finally:
        db.close()

    if not available_patterns:
        raise ValueError(f"No grammar samples found for level {level}")

    random.shuffle(available_patterns)
    questions: list[QuestionOut] = []
    used_patterns: set[str] = set()

    for index in range(count):
        grammar_pattern = (
            available_patterns[index]
            if index < len(available_patterns)
            else None
        )
        question = generate_grammar_question(
            level=level,
            grammar_pattern=grammar_pattern,
            excluded_patterns=used_patterns,
            question_mode=question_mode,
        )
        questions.append(question)
        if grammar_pattern:
            used_patterns.add(grammar_pattern)

    return questions
