from app.schemas.rubric import TranslationChallengeRequest
from app.services.translation_service import generate_translation_challenge


async def test_translation_challenge_does_not_select_question_from_composite_exam(
    translation_service_cases, test_db, seed_exam_sources, monkeypatch
):
    case = translation_service_cases["composite_only_sample"]
    seed_exam_sources(test_db, case)
    ai_calls = []

    async def fake_chat_json(**kwargs):
        ai_calls.append(kwargs)
        return case["ai_response"]

    monkeypatch.setattr(
        "app.services.translation_service.ai_client.chat_json", fake_chat_json
    )
    response = await generate_translation_challenge(
        test_db["session"], TranslationChallengeRequest(**case["request"])
    )
    prompt = ai_calls[0]["messages"][0]["content"]

    assert len(ai_calls) == 1
    assert case["expected_prompt_contains"] in prompt
    assert case["excluded_composite_marker"] not in prompt
    assert response.target_grammar_point == case["expected_response_target"]
