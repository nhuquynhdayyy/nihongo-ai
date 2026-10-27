import json
import logging
import random
import re
from typing import Any
from uuid import uuid4

from pydantic import BaseModel, Field

from app.core.ai import ai_client
from app.services import curriculum

logger = logging.getLogger(__name__)


class ChatLineInputError(ValueError):
    """The selected lesson cannot be used to create a Chat LINE scenario."""


class ChatLineChoice(BaseModel):
    jp: str = Field(min_length=1)
    vi: str = Field(min_length=1)
    explanation: str | None = None


class ChatLineTurn(BaseModel):
    target_item_id: str
    jp: str = Field(min_length=1)
    vi: str = Field(min_length=1)
    correct: ChatLineChoice
    choices: list[ChatLineChoice] = Field(min_length=3, max_length=3)
    tip: str = Field(min_length=1)


class ChatLineScenario(BaseModel):
    turns: list[ChatLineTurn] = Field(min_length=1, max_length=12)
    closing_jp: str = Field(min_length=1)
    closing_vi: str = Field(min_length=1)


CHAT_LINE_CHOICE_SCHEMA = {
    "type": "object",
    "properties": {
        "jp": {"type": "string"},
        "vi": {"type": "string"},
        "explanation": {"type": "string"},
    },
    "required": ["jp", "vi"],
}
CHAT_LINE_SCHEMA = {
    "type": "object",
    "properties": {
        "turns": {
            "type": "array",
            "items": {
                "type": "object",
                "properties": {
                    "target_item_id": {"type": "string"},
                    "jp": {"type": "string"},
                    "vi": {"type": "string"},
                    "correct": CHAT_LINE_CHOICE_SCHEMA,
                    "choices": {"type": "array", "items": CHAT_LINE_CHOICE_SCHEMA},
                    "tip": {"type": "string"},
                },
                "required": ["target_item_id", "jp", "vi", "correct", "choices", "tip"],
            },
        },
        "closing_jp": {"type": "string"},
        "closing_vi": {"type": "string"},
    },
    "required": ["turns", "closing_jp", "closing_vi"],
}


def validate_scenario(scenario: ChatLineScenario, items: list[dict[str, Any]]) -> None:
    expected = {item["id"] for item in items}
    targets = [turn.target_item_id for turn in scenario.turns]
    if set(targets) != expected or len(targets) != len(expected):
        raise ValueError("AI scenario must cover each active grammar item exactly once")
    for turn in scenario.turns:
        answers = [choice.jp for choice in turn.choices]
        if answers.count(turn.correct.jp) != 1:
            raise ValueError("Each turn must contain its correct answer exactly once")
        normalize = lambda text: re.sub(r"[\s、。！？!?.,，…「」『』（）()]+", "", text).casefold()
        yuki_message = normalize(turn.jp)
        if any(normalize(choice.jp) == yuki_message for choice in turn.choices):
            raise ValueError("Player replies must not repeat Yuki's message")
        if any(choice.jp != turn.correct.jp and not choice.explanation for choice in turn.choices):
            raise ValueError("Every incorrect answer must include an explanation")


async def generate_scenario(level: str, group_id: str) -> dict[str, Any]:
    items = [item for item in curriculum.items(level, "grammar") if item["group_id"] == group_id]
    items = [item for item in items if item.get("grammar_point") and (item.get("meaning_vi") or item.get("structure"))]
    if not items:
        raise ChatLineInputError("Bài/chặng này chưa có dữ liệu ngữ pháp để luyện.")
    if len(items) > 12:
        raise ChatLineInputError("Bài/chặng có quá nhiều mẫu cho một cuộc hội thoại.")
    random.SystemRandom().shuffle(items)
    scenario_seed = uuid4().hex
    context = random.SystemRandom().choice([
        "a weekend plan with friends", "choosing food at a restaurant", "school or work plans",
        "getting ready for a seasonal event", "asking for help while shopping", "a short trip",
        "hobbies and daily routines", "a small problem at home",
    ])
    lesson_data = [{"id": row["id"], "grammar_point": row.get("grammar_point"), "meaning_vi": row.get("meaning_vi"), "structure": row.get("structure"), "examples": row.get("examples", []), "tips": row.get("tips", "")} for row in items]
    prompt = (
        "Create a fresh, natural Japanese LINE conversation for a JLPT learner using only the supplied grammar data. "
        f"Create exactly {len(items)} turns, one for each supplied item, but shuffle the target order. "
        "The conversation must flow as a real exchange: "
        "Yuki sends a message, then the learner replies with new information or a natural reaction. "
        "Never repeat, copy, or merely rephrase Yuki's message as the correct reply. All three choices must be replies, "
        "not restatements of Yuki's message. Continue the same situation naturally across turns. Use this coherent setting: "
        f"{context}. Vary the details and make this scenario distinct (token: {scenario_seed}). "
        "For each turn, jp/vi is Yuki's message "
        "and its Vietnamese translation. The correct answer must naturally reply and correctly use the target grammar point. "
        "Include exactly three choices: the correct answer once, and two incorrect grammar or usage answers, each with "
        "a concrete Vietnamese explanation. Do not test grammar outside the supplied data. The tip briefly explains "
        "the target pattern. Keep all turns in one coherent situation and translate each Japanese message into Vietnamese. "
        "Return valid JSON matching the schema.\n"
        f"Level: {level}; group_id: {group_id}; data: {json.dumps(lesson_data, ensure_ascii=False)}"
    )
    scenario = None
    previous_error = ""
    for attempt in range(2):
        retry_note = (
            f" Previous draft failed validation ({previous_error}). Generate exactly {len(items)} turns, "
            "using every supplied target_item_id once and only once. Ensure the learner choices are replies "
            "and do not repeat Yuki's message."
            if attempt else ""
        )
        raw = await ai_client.chat_json(
            [{"role": "user", "content": prompt + retry_note}],
            0.35,
            ollama_schema=CHAT_LINE_SCHEMA,
            num_predict=6000,
            gemini_only=True,
        )
        candidate = ChatLineScenario.model_validate(raw)
        try:
            validate_scenario(candidate, items)
        except ValueError as exc:
            previous_error = str(exc)
            logger.warning(
                "Gemini generated an invalid Chat LINE scenario (attempt %d/2): %s",
                attempt + 1,
                previous_error,
            )
            if attempt == 0:
                continue
            raise
        scenario = candidate
        break
    if scenario is None:
        raise ValueError("Gemini did not generate a valid non-repeating conversation.")
    data = scenario.model_dump()
    closing = {"speaker": "Yuki", "jp": data.pop("closing_jp"), "vi": data.pop("closing_vi")}
    return {"id": f"{level.lower()}:{group_id}:{scenario_seed}", "level": level, "group_id": group_id, "title": items[0]["group_title"], **data, "closing": closing}
