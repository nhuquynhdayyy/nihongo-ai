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
        "grammar_feedback": {"type": "string"},
        "vocab_feedback": {"type": "string"},
        "meaning_feedback": {"type": "string"},
        "naturalness_feedback": {"type": "string"},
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
        "grammar_feedback",
        "vocab_feedback",
        "meaning_feedback",
        "naturalness_feedback",
        "detailed_feedback",
        "detected_errors",
        "native_suggestion",
    ],
}


def build_prompt(request: TranslationGradeRequest) -> str:
    direction_label = "Việt → Nhật" if request.direction == "vi_to_ja" else "Nhật → Việt"
    return f"""Bạn là giáo viên bản xứ chấm bài dịch {direction_label} cấp độ {request.jlpt_level}.
Câu gốc: "{request.original_sentence}"
Bài dịch của học viên: "{request.user_translation}"

YÊU CẦU ĐÁNH GIÁ (CHẤM THEO THANG ĐIỂM 0 ĐẾN 5):
1. Chấm điểm 4 tiêu chí theo thang 0.0 - 5.0 (TUYỆT ĐỐI KHÔNG CHẤM QUÁ 5):
   - "grammar_score": Độ chính xác ngữ pháp, chia thể, trợ từ.
   - "vocab_score": Lựa chọn từ vựng, chữ Hán.
   - "meaning_score": Độ chuẩn xác ngữ nghĩa so với câu gốc.
   - "naturalness_score": Văn phong tự nhiên chuẩn bản xứ.
2. Viết đúng 1 câu nhận xét tiếng Việt ngắn gọn, cụ thể cho từng tiêu chí:
   - "grammar_feedback": Đánh giá riêng phần ngữ pháp/trợ từ.
   - "vocab_feedback": Đánh giá riêng phần từ vựng/Kanji.
   - "meaning_feedback": Đánh giá riêng độ sát nghĩa.
   - "naturalness_feedback": Đánh giá riêng độ tự nhiên của câu.
3. "detailed_feedback": Nhận xét tổng quát bằng tiếng Việt.
4. "detected_errors": Danh sách lỗi sai cụ thể nếu có (mảng rỗng [] nếu không có lỗi).
5. "native_suggestion": Câu tiếng Nhật tự nhiên và chuẩn xác nhất."""


async def grade_translation(request: TranslationGradeRequest) -> TranslationGradeResponse:
    prompt = build_prompt(request)
    messages = [{"role": "user", "content": prompt}]

    raw_dict = await ai_client.chat_json(
        messages=messages,
        temperature=settings.TEMPERATURE_EVALUATION,
        ollama_schema=RUBRIC_JSON_SCHEMA,
    )

    # Đảm bảo các điểm thành phần luôn nằm trong khoảng 0.0 đến 5.0
    for field in ["grammar_score", "vocab_score", "meaning_score", "naturalness_score"]:
        if field in raw_dict and isinstance(raw_dict[field], (int, float)):
            raw_dict[field] = min(max(float(raw_dict[field]), 0.0), 5.0)

    rubric = RubricScoreSchema.model_validate(raw_dict)

    # Tính điểm tổng thang 10: (tổng điểm thang 5 / 5) * 10
    raw_total = sum(getattr(rubric, field) * weight for field, weight in RUBRIC_WEIGHTS.items())
    total_score_10 = round((raw_total / 5.0) * 10.0, 1)

    return TranslationGradeResponse(**rubric.model_dump(), total_score=total_score_10)