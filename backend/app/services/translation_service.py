from __future__ import annotations

import re
from sqlalchemy.orm import Session
from sqlalchemy.sql.expression import func

from app.core.ai import ai_client
from app.core.config import settings
from app.models.database import Exam, Question
from app.schemas.rubric import (
    RubricScoreSchema,
    TranslationChallengeRequest,
    TranslationChallengeResponse,
    TranslationGradeRequest,
    TranslationGradeResponse,
)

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

CHALLENGE_JSON_SCHEMA = {
    "type": "object",
    "properties": {
        "original_sentence": {"type": "string"},
        "target_grammar_point": {"type": "string"},
        "hint": {"type": "string"},
    },
    "required": ["original_sentence", "target_grammar_point", "hint"],
}


async def generate_translation_challenge(
    db: Session, request: TranslationChallengeRequest
) -> TranslationChallengeResponse:
    target_point = "Cấu trúc thông dụng"
    sample_q = (
        db.query(Question)
        .join(Exam, Question.exam_id == Exam.id)
        .filter(
            Exam.skill_type == "GRAMMAR",
            Exam.jlpt_level == request.jlpt_level,
            Question.question_type == "GRAMMAR_SELECTION",
        )
        .order_by(func.random())
        .first()
    )
    if sample_q and sample_q.explanation:
        target_point = sample_q.explanation.split("=")[0].strip()[:30]

    if request.direction == "vi_to_ja":
        task_desc = f"""Tạo 1 câu tiếng Việt ngắn gọn, tự nhiên thuộc đời sống/công việc cấp độ JLPT {request.jlpt_level}.
Mục đích: Người học sẽ dịch câu tiếng Việt này sang tiếng Nhật sử dụng mẫu ngữ pháp/kiến thức liên quan đến: "{target_point}".
- "original_sentence": Câu tiếng Việt hoàn chỉnh (không kèm tiếng Nhật, tuyệt đối không chứa ký hiệu khảo thí như ★ hay gạch chân).
- "target_grammar_point": Cấu trúc hoặc điểm ngữ pháp trọng tâm.
- "hint": Gợi ý 1-2 từ vựng tiếng Nhật hoặc mẫu câu hữu ích bằng tiếng Việt."""
    else:
        task_desc = f"""Tạo 1 câu tiếng Nhật tự nhiên, hoàn chỉnh, chuẩn văn phong đời sống/công sở cấp độ JLPT {request.jlpt_level}, có sử dụng cấu trúc hoặc điểm kiến thức: "{target_point}".
Mục đích: Người học sẽ dịch câu tiếng Nhật này sang tiếng Việt chuẩn xác.
- "original_sentence": Câu tiếng Nhật thuần túy hoàn chỉnh (dùng Kanji chuẩn Shinjitai, tuyệt đối không để chỗ trống, không chứa ký hiệu đề thi như ★, ☆, ___ hay dấu ngoặc đơn).
- "target_grammar_point": Điểm ngữ pháp hoặc từ khóa xuất hiện trong câu.
- "hint": Gợi ý nghĩa ngắn gọn của từ/cấu trúc khó trong câu bằng tiếng Việt."""

    prompt = f"""Bạn là chuyên gia ra đề thi biên dịch Nhật-Việt cấp độ {request.jlpt_level}.
{task_desc}
Trả về kết quả dưới định dạng JSON đúng schema."""

    raw_dict = await ai_client.chat_json(
        messages=[{"role": "user", "content": prompt}],
        temperature=0.4,
        ollama_schema=CHALLENGE_JSON_SCHEMA,
    )

    cleaned_sentence = raw_dict.get("original_sentence", "")
    for artifact in ["★", "☆", "___", "____", "（ ）", "（ ）", "()", "（）"]:
        cleaned_sentence = cleaned_sentence.replace(artifact, "")
    cleaned_sentence = " ".join(cleaned_sentence.split()).strip()

    return TranslationChallengeResponse(
        original_sentence=cleaned_sentence,
        target_grammar_point=raw_dict.get("target_grammar_point", target_point),
        hint=raw_dict.get("hint", ""),
        jlpt_level=request.jlpt_level,
        direction=request.direction,
    )


def build_prompt_messages(request: TranslationGradeRequest) -> list[dict]:
    is_vi_to_ja = request.direction == "vi_to_ja"

    system_instruction = (
        "Bạn là giám khảo chấm thi biên dịch Nhật - Việt chuyên nghiệp.\n"
        "QUY TẮC BẤT DI BẤT DỊCH:\n"
        "1. NGÔN NGỮ GIẢI THÍCH: 100% TẤT CẢ các nhận xét và giải thích lỗi PHẢI VIẾT BẰNG TIẾNG VIỆT HOÀN TOÀN.\n"
        "2. TUYỆT ĐỐI CẤM SỬ DỤNG TIẾNG TRUNG QUỐC (Cấm chữ Hán giản thể như: 现在, 怎么样, 的, 是, 这里应该, 更加自然...).\n"
        "3. TÔN TRỌNG NGHĨA CÂU GỐC: Chỉ đánh giá dựa trên những từ thực tế xuất hiện trong câu gốc. CẤM tự bịa ra những từ không hề có trong câu gốc.\n"
        "4. NẾU BÀI DỊCH ĐÃ CHÍNH XÁC VÀ TỰ NHIÊN: Cho điểm tối đa 5.0/5.0 cho từng tiêu chí và 'detected_errors' PHẢI LÀ MẢNG RỖNG []. CẤM cố tình bịa lỗi vặt để trừ điểm."
    )

    if is_vi_to_ja:
        user_task = (
            f"CHẤM BÀI DỊCH VIỆT → NHẬT (JLPT {request.jlpt_level}):\n"
            f"- Câu gốc (Tiếng Việt): \"{request.original_sentence}\"\n"
            f"- Bài dịch của học viên (Tiếng Nhật): \"{request.user_translation}\"\n\n"
            "Yêu cầu:\n"
            "- Đánh giá bài dịch tiếng Nhật của học viên.\n"
            "- 'native_suggestion': Phải là 1 câu tiếng Nhật tự nhiên, chuẩn Kanji Shinjitai.\n"
            "- 'detected_errors': Chỉ liệt kê lỗi nếu câu tiếng Nhật của học viên bị sai trợ từ, ngữ pháp, Kanji."
        )
    else:
        user_task = (
            f"CHẤM BÀI DỊCH NHẬT → VIỆT (JLPT {request.jlpt_level}):\n"
            f"- Câu gốc (Tiếng Nhật): \"{request.original_sentence}\"\n"
            f"- Bài dịch của học viên (Tiếng Việt): \"{request.user_translation}\"\n\n"
            "Yêu cầu:\n"
            "- Đánh giá bài dịch tiếng Việt của học viên so với câu gốc tiếng Nhật.\n"
            "- 'native_suggestion': BẮT BUỘC là 1 câu TIẾNG VIỆT tự nhiên của người Việt.\n"
            "- 'detected_errors': Chỉ tìm lỗi nếu câu TIẾNG VIỆT của học viên dịch sai nghĩa, câu lủng củng. Nếu câu tiếng Việt đã dịch chuẩn thì để detected_errors = [].\n"
            "- TUYỆT ĐỐI KHÔNG nhận xét hay sửa lỗi bằng tiếng Trung Quốc."
        )

    return [
        {"role": "system", "content": system_instruction},
        {"role": "user", "content": user_task},
    ]


def _has_chinese_simplified(text: str) -> bool:
    """Kiểm tra xem text có chứa các từ/ký tự tiếng Trung giản thể phổ biến hay không."""
    simplified_indicators = ["现在", "怎么样", "这里", "应该", "使用", "代替", "因为", "更符合", "日常对话", "更加自然", "表达了"]
    return any(ind in text for ind in simplified_indicators)


async def grade_translation(request: TranslationGradeRequest) -> TranslationGradeResponse:
    messages = build_prompt_messages(request)

    raw_dict = await ai_client.chat_json(
        messages=messages,
        temperature=0.1,  # Hạ nhiệt độ xuống thấp nhất để AI tập trung vào logic, không bịa đặt
        ollama_schema=RUBRIC_JSON_SCHEMA,
    )

    # 1. Quét lỗi tiếng Trung: Nếu AI lỡ sinh tiếng Trung vào detected_errors thì xóa bỏ ngay
    cleaned_errors = []
    for err in raw_dict.get("detected_errors", []):
        exp = err.get("explanation", "")
        orig = err.get("original_part", "")
        corr = err.get("correction", "")
        if _has_chinese_simplified(exp) or _has_chinese_simplified(corr) or _has_chinese_simplified(orig):
            continue  # Bỏ qua lỗi bịa tiếng Trung
        cleaned_errors.append(err)
    raw_dict["detected_errors"] = cleaned_errors

    # 2. Logic công nhận điểm: Nếu sau khi lọc không còn lỗi nào, nâng điểm lên tối đa
    user_trans = request.user_translation.strip().rstrip(".!。！？")
    if len(raw_dict["detected_errors"]) == 0:
        # Nếu không có lỗi thực sự, các điểm trừ vô căn cứ phải được khôi phục
        raw_dict["grammar_score"] = max(float(raw_dict.get("grammar_score", 5.0)), 4.8)
        raw_dict["vocab_score"] = max(float(raw_dict.get("vocab_score", 5.0)), 4.8)
        raw_dict["meaning_score"] = max(float(raw_dict.get("meaning_score", 5.0)), 4.8)
        raw_dict["naturalness_score"] = max(float(raw_dict.get("naturalness_score", 5.0)), 4.8)

    for field in ["grammar_score", "vocab_score", "meaning_score", "naturalness_score"]:
        if field in raw_dict and isinstance(raw_dict[field], (int, float)):
            raw_dict[field] = min(max(float(raw_dict[field]), 0.0), 5.0)

    # Nếu chiều dịch là Nhật -> Việt mà native_suggestion bị lỡ sinh tiếng Nhật/Trung thì fallback về chính bài học viên (nếu đúng)
    native_sugg = raw_dict.get("native_suggestion", "").strip()
    if request.direction == "ja_to_vi" and (re.search(r"[\u3040-\u309F\u30A0-\u30FF]", native_sugg) or _has_chinese_simplified(native_sugg)):
        raw_dict["native_suggestion"] = request.user_translation

    rubric = RubricScoreSchema.model_validate(raw_dict)

    raw_total = sum(getattr(rubric, field) * weight for field, weight in RUBRIC_WEIGHTS.items())
    total_score_10 = round((raw_total / 5.0) * 10.0, 1)

    return TranslationGradeResponse(**rubric.model_dump(), total_score=total_score_10)