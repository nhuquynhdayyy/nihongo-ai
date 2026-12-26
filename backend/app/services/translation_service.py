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
                "required": [
                    "error_type",
                    "original_part",
                    "correction",
                    "explanation",
                ],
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
            Exam.is_composite.is_(False),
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
        "Bạn là giám khảo khảo thí biên dịch Nhật - Việt công tâm và chính xác cấp độ JLPT.\n"
        "QUY TẮC KHẢO THÍ BẮT BUỘC:\n"
        "1. NGÔN NGỮ GIẢI THÍCH: 100% nhận xét và explanation PHẢI viết bằng TIẾNG VIỆT HOÀN TOÀN.\n"
        "2. TUYỆT ĐỐI CẤM SỬ DỤNG TIẾNG TRUNG QUỐC (chữ Hán giản thể) và TUYỆT ĐỐI CẤM CHÊM TIẾNG ANH/ROMAJI "
        "(ví dụ: CẤM viết 'snacks', phải dùng từ tiếng Nhật chuẩn như 'お菓子' hay 'スナック菓子').\n"
        "3. ĐÁNH GIÁ CHUẨN XÁC THÌ VÀ NGỮ PHÁP (TENSE & GRAMMAR):\n"
        "   - Nếu câu gốc diễn tả hành động đã diễn ra trong quá khứ ('đã...', 'đành phải...'), câu tiếng Nhật BẮT BUỘC chia quá khứ (〜た / 〜せざるを得なかった). Nếu chia hiện tại thì đây là lỗi sai thì, phải trừ điểm.\n"
        "   - Chú ý chia động từ nhóm 3 với các mẫu ngữ pháp đặc biệt (ví dụ: する + ざるを得ない BẮT BUỘC biến thành 'せざるを得ない', nếu viết '退職ざるを得ない' là sai ngữ pháp thiếu chữ せ).\n"
        "   - CẤM nhận xét 'thiếu trợ từ' nếu trong câu học viên ĐÃ CÓ trợ từ đó.\n"
        "4. TÍNH ĐỒNG BỘ TUYỆT ĐỐI GIỮA NHẬN XÉT, LỖI VÀ ĐIỂM SỐ:\n"
        "   - BẤT KỲ KHI NÀO bài làm có tiêu chí bị trừ điểm (điểm < 4.8) hoặc trong nhận xét có nhắc đến cụm từ 'chưa tự nhiên / nên thay bằng / sai...': BẮT BUỘC PHẢI TẠO ÍT NHẤT 1 OBJECT TRONG 'detected_errors' để hiển thị cách sửa cho học viên.\n"
        "   - TUYỆT ĐỐI CẤM để 'detected_errors': [] khi đã trừ điểm hoặc khi đã chê bài làm trong phần nhận xét.\n"
        "   - 'detected_errors' CHỈ ĐƯỢC PHÉP LÀ MẢNG RỖNG [] DUY NHẤT KHI tất cả các tiêu chí đều đạt điểm tuyệt đối (5.0/5.0) và câu dịch hoàn hảo.\n"
        "5. QUY TẮC KHÓA ĐIỂM KHI CÓ LỖI:\n"
        "   - Nếu có ít nhất 1 lỗi trong 'detected_errors', điểm của tiêu chí bị lỗi KHÔNG ĐƯỢC để 5.0 (phải <= 3.5).\n"
        "   - Các câu nhận xét từng tiêu chí (grammar_feedback, vocab_feedback,...) phải tương ứng với điểm số. CẤM khen 'Ngữ pháp ổn định' hay 'Dùng từ phù hợp' nếu tiêu chí đó bị chấm dưới 4.0 điểm."
    )

    if is_vi_to_ja:
        grammar_context = (
            f"- Điểm ngữ pháp mục tiêu bài thi: {request.target_grammar_point}\n"
            if getattr(request, "target_grammar_point", None)
            else ""
        )
        user_task = (
            f"CHẤM BÀI DỊCH VIỆT → NHẬT (JLPT {request.jlpt_level}):\n"
            f'- Câu gốc (Tiếng Việt): "{request.original_sentence}"\n'
            f'- Bài dịch của học viên (Tiếng Nhật): "{request.user_translation}"\n'
            f"{grammar_context}\n"
            "QUY TẮC ĐÁNH GIÁ CHUYÊN MÔN:\n"
            "1. NHẬN ĐỊNH CHÍNH XÁC VỀ THÌ (TENSE) VÀ THỂ ĐỘNG TỪ:\n"
            "   - CÂU THÓI QUEN / QUY LUẬT LẶP LẠI: Những câu có từ 'hễ...', 'mỗi khi...', 'luôn...', 'thường xuyên...' là THÌ HIỆN TẠI (diễn tả quy luật, thói quen). Động từ kết thúc bằng 〜する, 〜している, 〜たびに, 〜と là HOÀN TOÀN CHÍNH XÁC. TUYỆT ĐỐI CẤM nhận xét đây là thì quá khứ.\n"
            "   - THỂ PHỦ ĐỊNH HIỆN TẠI: Đuôi 〜ない, 〜されない, 〜できない là HIỆN TẠI/TƯƠNG LAI, CẤM nhận xét là thì quá khứ.\n"
            "   - THÌ QUÁ KHỨ VÀ CHIA ĐỘNG TỪ CHUẨN XÁC: Chỉ khi câu gốc tiếng Việt có dấu hiệu quá khứ ('đã...', 'hôm qua...') thì động từ mới chia thể quá khứ (〜た / 〜ました). ĐẶC BIỆT chú ý động từ nhóm 1 (ví dụ 頑張る -> 頑張りました/頑張った; nếu học viên viết sai thể lai tạp như '頑張りしました' thì phải chỉ rõ là chia sai thể động từ nhóm 1, chứ không phải học viên chưa chia quá khứ).\n"
            "   - TUYỆT ĐỐI KHÔNG mâu thuẫn: Nếu câu gợi ý sửa của bạn kết thúc bằng đuôi hiện tại (〜する, 〜確認する) thì cấm nói bài học viên sai vì 'cần dùng thì quá khứ'.\n"
            "2. CHẤM ĐÚNG TỪ VỰNG VÀ KANJI (COLLOCATIONS & KANJI):\n"
            "   - SOI KỸ KANJI VÀ TỪ ĐỒNG ÂM: Phân biệt rõ các Kanji dễ nhầm (ví dụ: '一周' là 1 vòng đua/chu kỳ quanh sân, còn '1 tuần lễ' phải là '一週間'). Nếu học viên dùng sai chữ Hán/từ vựng thì BẮT BUỘC trừ điểm tại 'vocab_score' và ghi rõ vào 'detected_errors'.\n"
            "   - Khuyến khích dùng từ ghép chuẩn đời sống/công sở (ví dụ: 'kiểm tra lại' -> 再確認する; 'hoàn thành dự án' -> プロジェクトの完了/完成; 'trì hoãn' -> 延期する/遅らせる).\n"
            "   - CẤM tự ý bịa hoặc chú thích sai phiên âm Romaji vào nhận xét.\n"
            "3. BẢN DỊCH BẢN XỨ ('native_suggestion'):\n"
            "   - BẮT BUỘC phải truyền tải trọn vẹn thông điệp câu gốc, chuẩn văn phong tiếng Nhật tự nhiên, chữ Hán Shinjitai.\n"
            f"   - Ưu tiên sử dụng đúng mẫu ngữ pháp chuẩn cấp độ {request.jlpt_level} tương ứng (ví dụ: 〜たびに, 〜ともなると, 〜わけにはいかない...).\n"
            "   - TUYỆT ĐỐI KHÔNG chêm tiếng Anh, Romaji hoặc chữ Hán giản thể Trung Quốc.\n"
            "4. BÓC TÁCH LỖI ('detected_errors'):\n"
            "   - Nếu câu học viên có lỗi chia động từ (như '頑張りしました' -> '頑張りました') hoặc dùng nhầm Kanji ('一周' -> '一週間'): trích đúng 'original_part', đưa 'correction' và giải thích ngắn gọn, chính xác bằng tiếng Việt."
        )
    else:
        user_task = (
            f"CHẤM BÀI DỊCH NHẬT → VIỆT (JLPT {request.jlpt_level}):\n"
            f'- Câu gốc (Tiếng Nhật): "{request.original_sentence}"\n'
            f'- Bài dịch của học viên (Tiếng Việt): "{request.user_translation}"\n\n'
            "Yêu cầu:\n"
            "- Đánh giá bài dịch tiếng Việt của học viên so với câu gốc tiếng Nhật.\n"
            "- 'native_suggestion': BẮT BUỘC là 1 câu TIẾNG VIỆT tự nhiên, trau chuốt của người bản xứ.\n"
            "- 'detected_errors': Chỉ liệt kê nếu câu TIẾNG VIỆT dịch sai nghĩa, câu lủng củng, thiếu ý."
        )

    return [
        {"role": "system", "content": system_instruction},
        {"role": "user", "content": user_task},
    ]


def _has_chinese_simplified(text: str) -> bool:
    """Kiểm tra xem text có chứa các từ/ký tự tiếng Trung giản thể phổ biến hay không."""
    simplified_indicators = [
        "现在",
        "怎么样",
        "这里",
        "应该",
        "使用",
        "代替",
        "因为",
        "更符合",
        "日常对话",
        "更加自然",
        "表达了",
        "的时候",
        "新的",
    ]
    return any(ind in text for ind in simplified_indicators)


async def grade_translation(
    request: TranslationGradeRequest,
) -> TranslationGradeResponse:
    messages = build_prompt_messages(request)

    raw_data = await ai_client.chat_json(
        messages=messages,
        temperature=0.1,  # Nhiệt độ thấp đảm bảo AI bám sát quy tắc khảo thí
        ollama_schema=RUBRIC_JSON_SCHEMA,
        num_predict=600,
    )

    # Unwrap nếu AI trả về dạng list [ {...} ]
    if (
        isinstance(raw_data, list)
        and len(raw_data) > 0
        and isinstance(raw_data[0], dict)
    ):
        raw_dict = raw_data[0]
    elif isinstance(raw_data, dict):
        raw_dict = raw_data
    else:
        raw_dict = {}

    user_trans = request.user_translation.strip()

    # Chuẩn hóa & gán giá trị mặc định cho TẤT CẢ các trường điểm bắt buộc của RubricScoreSchema
    if "grammar_score" not in raw_dict or raw_dict["grammar_score"] is None:
        raw_dict["grammar_score"] = (
            raw_dict.get("grammar") or raw_dict.get("accuracy_score") or 5.0
        )

    if "vocab_score" not in raw_dict or raw_dict["vocab_score"] is None:
        raw_dict["vocab_score"] = (
            raw_dict.get("vocabulary_score")
            or raw_dict.get("vocab")
            or raw_dict.get("accuracy_score")
            or 5.0
        )

    if "meaning_score" not in raw_dict or raw_dict["meaning_score"] is None:
        raw_dict["meaning_score"] = (
            raw_dict.get("accuracy_score")
            or raw_dict.get("meaning")
            or raw_dict.get("grammar_score")
            or 5.0
        )

    if "naturalness_score" not in raw_dict or raw_dict["naturalness_score"] is None:
        raw_dict["naturalness_score"] = raw_dict.get("naturalness") or 5.0

    if "detailed_feedback" not in raw_dict or not raw_dict["detailed_feedback"]:
        raw_dict["detailed_feedback"] = (
            raw_dict.get("feedback")
            or raw_dict.get("explanation")
            or raw_dict.get("comment")
            or "Bản dịch tương đối chính xác, bám sát cấu trúc câu."
        )

    # 1. Quét và làm sạch danh sách lỗi do AI sinh ra
    cleaned_errors = []
    for err in raw_dict.get("detected_errors", []) or []:
        if not isinstance(err, dict):
            continue

        # --- THÊM BẢO VỆ NÀY: Gán error_type nếu AI quên không trả về ---
        if "error_type" not in err or not err["error_type"]:
            err["error_type"] = err.get("type") or err.get("category") or "grammar"

        exp = err.get("explanation", "")
        orig = err.get("original_part", "")
        corr = err.get("correction", "")

        # Bỏ qua nếu dính chữ Hán giản thể / tiếng Trung
        if (
            _has_chinese_simplified(exp)
            or _has_chinese_simplified(corr)
            or _has_chinese_simplified(orig)
        ):
            continue

        # Bỏ qua nếu AI bắt lỗi "thiếu trợ từ" nhưng thực tế học viên đã viết trợ từ đó
        if "thiếu trợ từ" in exp.lower():
            is_false_alarm = False
            for p in ["が", "を", "に", "で", "へ", "は"]:
                if f"'{p}'" in exp or f"’{p}’" in exp or f" {p} " in exp:
                    if p in user_trans:
                        is_false_alarm = True
                        break
            if is_false_alarm:
                continue

        # Bỏ qua nếu 'original_part' hoàn toàn không xuất hiện trong bài làm
        if orig and orig not in user_trans and not any(ch in user_trans for ch in orig):
            continue

        cleaned_errors.append(err)

    raw_dict["detected_errors"] = cleaned_errors

    # 2. Xử lý làm sạch câu gợi ý native_suggestion (chặn tiếng Anh / Romaji)
    native_sugg = str(raw_dict.get("native_suggestion", "") or "").strip()
    native_sugg = native_sugg.replace("snacks", "お菓子").replace("snack", "お菓子")
    if request.direction == "ja_to_vi" and (
        re.search(r"[\u3040-\u309F\u30A0-\u30FF]", native_sugg)
        or _has_chinese_simplified(native_sugg)
    ):
        native_sugg = request.user_translation
    raw_dict["native_suggestion"] = native_sugg

    # 3. Logic công nhận điểm chuẩn & Ép điểm nhất quán khi có lỗi
    clean_user = user_trans.rstrip(".!。！？").lower()
    clean_native = native_sugg.rstrip(".!。！？").lower()
    if clean_user == clean_native:
        raw_dict["detected_errors"] = []
        for field in [
            "grammar_score",
            "vocab_score",
            "meaning_score",
            "naturalness_score",
        ]:
            raw_dict[field] = 5.0
    else:
        if len(cleaned_errors) > 0:
            for field in [
                "grammar_score",
                "vocab_score",
                "meaning_score",
                "naturalness_score",
            ]:
                if field in raw_dict and isinstance(raw_dict[field], (int, float)):
                    # Nếu AI trỡ tay chấm 5.0 thì hạ ngay xuống 2.5 - 3.0 điểm
                    if float(raw_dict[field]) >= 4.5:
                        raw_dict[field] = 2.5

    # 4. Tự động sinh feedback tương ứng với số điểm nếu AI trả về trống hoặc mâu thuẫn
    feedback_map = {
        "grammar": ("grammar_score", "grammar_feedback"),
        "vocab": ("vocab_score", "vocab_feedback"),
        "meaning": ("meaning_score", "meaning_feedback"),
        "naturalness": ("naturalness_score", "naturalness_feedback"),
    }

    for key, (score_key, fb_key) in feedback_map.items():
        score_val = float(raw_dict.get(score_key, 5.0))
        current_fb = raw_dict.get(fb_key, "")

        # Nếu điểm thấp (< 4.0) mà nhận xét lại khen hoặc trống -> Gán lại nhận xét chỉ ra lỗi sai
        if score_val < 4.0:
            if (
                not current_fb
                or "ổn định" in current_fb
                or "phù hợp" in current_fb
                or "sát nghĩa" in current_fb
                or "tự nhiên" in current_fb
            ):
                if score_val <= 2.0:
                    raw_dict[fb_key] = "Cần cải thiện nhiều, có lỗi sai rõ rệt."
                else:
                    raw_dict[fb_key] = "Còn một số điểm chưa chính xác."
        elif score_val >= 4.5 and not current_fb:
            raw_dict[fb_key] = "Rất tốt và chính xác."

    rubric = RubricScoreSchema.model_validate(raw_dict)

    # Tính điểm tổng thang 10
    raw_total = sum(
        getattr(rubric, field) * weight for field, weight in RUBRIC_WEIGHTS.items()
    )
    total_score_10 = round((raw_total / 5.0) * 10.0, 1)

    return TranslationGradeResponse(**rubric.model_dump(), total_score=total_score_10)
