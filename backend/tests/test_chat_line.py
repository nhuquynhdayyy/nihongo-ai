import pytest

from app.services import chat_line
from app.services.chat_line import ChatLineScenario, validate_scenario


def _scenario():
    return ChatLineScenario.model_validate({
        "turns": [{
            "target_item_id": "n5:g:～ませんか",
            "jp": "いっしょに行きませんか。",
            "vi": "Mình cùng đi nhé?",
            "correct": {"jp": "はい、行きましょう。", "vi": "Vâng, cùng đi nhé."},
            "choices": [
                {"jp": "はい、行きましょう。", "vi": "Vâng, cùng đi nhé."},
                {"jp": "はい、行きました。", "vi": "Vâng, đã đi rồi.", "explanation": "Quá khứ không phù hợp với lời rủ."},
                {"jp": "はい、行きませんでした。", "vi": "Vâng, đã không đi.", "explanation": "Câu phủ định quá khứ trái với việc nhận lời."},
            ],
            "tip": "～ましょう diễn tả cùng làm.",
        }],
        "closing_jp": "楽しみです。",
        "closing_vi": "Mình mong đến lúc đó.",
    })


def test_chat_line_covers_exact_active_grammar_items():
    scenario = _scenario()
    item = {"id": "n5:g:～ませんか"}
    validate_scenario(scenario, [item])
    with pytest.raises(ValueError, match="cover each active grammar item"):
        validate_scenario(scenario, [item, {"id": "n5:g:～ましょう"}])


def test_chat_line_requires_explanations_for_wrong_choices():
    scenario = _scenario()
    scenario.turns[0].choices[1].explanation = None
    with pytest.raises(ValueError, match="incorrect answer"):
        validate_scenario(scenario, [{"id": "n5:g:～ませんか"}])


@pytest.mark.asyncio
async def test_chat_line_generation_uses_selected_curriculum_group(monkeypatch):
    item = {"id": "n4:g:～たことがある", "grammar_point": "～たことがある", "meaning_vi": "Đã từng", "structure": "Vたことがある", "examples": [], "tips": "", "group_id": "lesson-26", "group_title": "Bài 26"}
    monkeypatch.setattr(chat_line.curriculum, "items", lambda level, kind: [item] if (level, kind) == ("N4", "grammar") else [])

    async def fake_chat_json(messages, temperature, *, ollama_schema, num_predict, gemini_only):
        assert item["id"] in messages[0]["content"]
        assert gemini_only is True
        answer = _scenario().model_dump()
        answer["turns"][0]["target_item_id"] = item["id"]
        return answer

    monkeypatch.setattr(chat_line.ai_client, "chat_json", fake_chat_json)
    result = await chat_line.generate_scenario("N4", "lesson-26")
    assert result["level"] == "N4"
    assert result["group_id"] == "lesson-26"
    assert result["turns"][0]["target_item_id"] == item["id"]
    assert result["title"] == "Bài 26"
