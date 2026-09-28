import re


def resolve_question_evidence(question_text: str, stored_evidence: str | None, passage_text: str | None) -> str | None:
    """Return an exact passage quote for highlighting result evidence."""
    if not passage_text:
        return stored_evidence

    if stored_evidence and stored_evidence.strip() in passage_text:
        return stored_evidence.strip()

    # Older imported questions often reference a passage marker such as [1]/[2]
    # but do not have the evidence column populated yet.
    for marker in re.findall(r"\[(\d+)\]", question_text or ""):
        token = f"[{marker}]"
        token_index = passage_text.find(token)
        if token_index < 0:
            continue
        boundaries = [passage_text.rfind(boundary, 0, token_index) for boundary in ("。", "！", "？", "\n")]
        start = max(boundaries) + 1
        ends = [passage_text.find(boundary, token_index) for boundary in ("。", "！", "？", "\n")]
        end = min((value for value in ends if value >= 0), default=len(passage_text))
        quote = passage_text[start:end + 1].strip()
        if quote:
            return quote

    return stored_evidence
