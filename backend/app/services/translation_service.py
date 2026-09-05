from app.core.ai import generate_structured_ai
from app.schemas.rubric import RubricScoreSchema, TranslationGradeRequest, TranslationGradeResponse

RUBRIC_WEIGHTS = {
    "grammar_score": 0.35,
    "vocab_score": 0.25,
    "meaning_score": 0.25,
    "naturalness_score": 0.15,
}

def build_prompt(request: TranslationGradeRequest) -> str:
    direction_label = "Việt → Nhật" if request.direction == "vi_to_ja" else "Nhật → Việt"
    return f"""Bạn là giáo viên tiếng Nhật bản xứ, chấm bài dịch {direction_label} cấp độ {request.jlpt_level}.
Câu gốc: {request.original_sentence}
Câu dịch của học viên: {request.user_translation}
Chấm điểm 4 tiêu chí (thang 0-5), phát hiện lỗi sai trợ từ/Hán tự đồng âm khác nghĩa nếu có,
và đề xuất câu văn chuẩn bản xứ. Trả lời khách quan, nhất quán."""

def grade_translation(request: TranslationGradeRequest) -> TranslationGradeResponse:
    rubric: RubricScoreSchema = generate_structured_ai(
        prompt=build_prompt(request),
        response_schema=RubricScoreSchema,
        temperature=0.1,  # Cố định 0.1 theo đúng đặc tả để chấm bài ổn định
    )
    total = sum(getattr(rubric, field) * weight for field, weight in RUBRIC_WEIGHTS.items())
    total_score_10 = round((total / 5) * 10, 2)
    return TranslationGradeResponse(**rubric.model_dump(), total_score=total_score_10)