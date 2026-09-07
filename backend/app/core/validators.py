from app.schemas.reading import ReadingQuestionSchema


class ValidationError(Exception):
    """Câu hỏi không qua được validator, cần loại bỏ hoặc retry."""
    pass


def validate_single_correct_answer(options: dict[str, str], correct_key: str) -> None:
    """
    Lớp 3 - Self-Consistency Check.
    Đảm bảo: đúng 1 đáp án đúng, không có option rỗng, không có option trùng lặp nội dung.
    """
    if correct_key not in options:
        raise ValidationError(f"correct_option '{correct_key}' không khớp key nào trong options")

    for key, text in options.items():
        if not text or not text.strip():
            raise ValidationError(f"Option {key} bị rỗng")

    texts = [t.strip() for t in options.values()]
    if len(texts) != len(set(texts)):
        raise ValidationError("Có 2 options trùng nội dung — vi phạm tính duy nhất đáp án")


def validate_groundedness(evidence: str, source_text: str) -> bool:
    """Lớp 3 - Groundedness Check (đã dùng trong reading_service, tách ra đây để dùng chung)."""
    return bool(evidence and evidence.strip() in source_text)
