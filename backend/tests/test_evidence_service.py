from app.services.evidence_service import resolve_question_evidence


def test_resolves_evidence_from_question_marker_for_legacy_question():
    passage = "前の文です。これは[2]本文の根拠になる文です。次の文です。"
    evidence = resolve_question_evidence("[2] どんな考えですか。", None, passage)
    assert evidence == "これは[2]本文の根拠になる文です。"


def test_prefers_valid_ai_evidence():
    passage = "これは根拠の文です。"
    evidence = resolve_question_evidence("質問です。", "これは根拠の文です。", passage)
    assert evidence == "これは根拠の文です。"
