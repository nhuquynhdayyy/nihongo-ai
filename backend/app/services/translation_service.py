from app.core.ai import ai_client
from app.core.config import settings
from app.schemas.rubric import RubricScoreSchema, TranslationGradeRequest, TranslationGradeResponse

RUBRIC_WEIGHTS = {
    "grammar_score": 0.35,
    "vocab_score": 0.25,
    "meaning_score": 0.25,
    "naturalness_score": 0.15,
}

RUBRIC_JSON_SCHEMA = {
    "type": "object",
    "properties": {
        "grammar_score": {"type": "number"},
        "vocab_score": {"type": "number"},
        "meaning_score": {"type": "number"},
        "naturalness_score": {"type": "number"},
        "detailed_feedback": {"type": "string"},
        "detected_errors": {
            "type": "array",
            "items": {
                "type": "object",
                "properties": {
                    "error_type": {"type": "string"},
                    "original_part": {"type": "string"},
                    "correction": {"type": "string"},
                    "explanation": {"type": "string"},
                },
                "required": ["error_type", "original_part", "correction", "explanation"],
            },
        },
        "native_suggestion": {"type": "string"},
    },
    "required": [
        "grammar_score",
        "vocab_score",
        "meaning_score",
        "naturalness_score",
        "detailed_feedback",
        "detected_errors",
        "native_suggestion",
    ],
}


def build_prompt(request: TranslationGradeRequest) -> str:
    direction_label = "Việt → Nhật" if request.direction == "vi_to_ja" else "Nhật → Việt"
    return f"""Bạn là giáo viên tiếng Nhật bản xứ, chấm bài dịch {direction_label} cấp độ {request.jlpt_level}.
Câu gốc: {request.original_sentence}
Câu dịch của học viên: {request.user_translation}
Chấm điểm 4 tiêu chí (thang 0-5), phát hiện lỗi sai trợ từ/Hán tự đồng âm khác nghĩa nếu có,
và đề xuất câu văn chuẩn bản xứ. Trả lời khách quan, nhất quán."""


async def grade_translation(request: TranslationGradeRequest) -> TranslationGradeResponse:
    prompt = build_prompt(request)
    messages = [{"role": "user", "content": prompt}]

    raw_dict = await ai_client.chat_json(
        messages=messages,
        temperature=settings.TEMPERATURE_EVALUATION,
        ollama_schema=RUBRIC_JSON_SCHEMA,
    )
    rubric = RubricScoreSchema.model_validate(raw_dict)

    total = sum(getattr(rubric, field) * weight for field, weight in RUBRIC_WEIGHTS.items())
    total_score_10 = round((total / 5) * 10, 2)
    return TranslationGradeResponse(**rubric.model_dump(), total_score=total_score_10)