import pytest

from app.services import skill_analysis_service


SKILLS = [
    {"id": "vocab", "label": "Từ vựng", "value": 72, "color": "green"},
    {"id": "kanji", "label": "Hán tự", "value": 58, "color": "yellow"},
    {"id": "grammar", "label": "Ngữ pháp", "value": 41, "color": "pink"},
    {"id": "reading", "label": "Đọc hiểu", "value": 49, "color": "blue"},
    {"id": "listening", "label": "Nghe", "value": 0, "color": "gray"},
]


@pytest.mark.asyncio
async def test_empty_history_does_not_call_ollama(monkeypatch):
    called = False

    async def fake_chat(*_args, **_kwargs):
        nonlocal called
        called = True

    monkeypatch.setattr(skill_analysis_service.ai_client, "chat_json", fake_chat)
    result = await skill_analysis_service.analyze_skill_scores(SKILLS, 0)

    assert result["ai_available"] is False
    assert result["focus_skill"] == "Ngữ pháp"
    assert called is False


@pytest.mark.asyncio
async def test_ollama_analysis_uses_database_scores(monkeypatch):
    captured = {}

    async def fake_chat(messages, **_kwargs):
        captured["prompt"] = messages[-1]["content"]
        return {"summary": "Ngữ pháp đang yếu.", "focus_skill": "Ngữ pháp", "advice": "Ôn lại mẫu câu."}

    monkeypatch.setattr(skill_analysis_service.ai_client, "chat_json", fake_chat)
    result = await skill_analysis_service.analyze_skill_scores(SKILLS, 4)

    assert result["ai_available"] is True
    assert result["summary"] == "Ngữ pháp đang yếu."
    assert "Ngữ pháp: 41%" in captured["prompt"]
    assert "41%" in captured["prompt"]


@pytest.mark.asyncio
async def test_ollama_failure_keeps_fallback_analysis(monkeypatch):
    async def fake_chat(*_args, **_kwargs):
        raise skill_analysis_service.AIConnectionError("offline")

    monkeypatch.setattr(skill_analysis_service.ai_client, "chat_json", fake_chat)
    result = await skill_analysis_service.analyze_skill_scores(SKILLS, 4)

    assert result["ai_available"] is False
    assert result["focus_skill"] == "Ngữ pháp"
    assert "41%" in result["summary"]
