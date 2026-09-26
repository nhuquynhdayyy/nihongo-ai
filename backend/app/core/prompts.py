"""
prompts.py — Hệ thống Prompt chuẩn khảo thí JLPT 100% tiếng Nhật cho NihonGo AI.
- Đề bài, câu hỏi và 4 lựa chọn (A, B, C, D) bắt buộc 100% tiếng Nhật.
- Bắt buộc trường 'explanation' và phân tích lỗi PHẢI viết bằng tiếng Việt.
- Chặn triệt để Hán tự giản thể (Simplified Chinese) và lỗi lặp từ loại.
"""

SYSTEM_PROMPT = (
    "Bạn là NihonGo AI, chuyên gia khảo thí đề thi năng lực Nhật ngữ JLPT.\n"
    "QUY TẮC BẮT BUỘC VỀ NGÔN NGỮ VÀ ĐỊNH DẠNG:\n"
    "1. 'question_text', 'target_word', 'evidence' và tất cả các phương án A, B, C, D "
    "BẮT BUỘC 100% PHẢI VIẾT BẰNG TIẾNG NHẬT theo phong cách đề thi JLPT chính thức.\n"
    "2. 'explanation' và các trường phân tích lỗi ('explanation' trong 'errors') "
    "BẮT BUỘC 100% PHẢI VIẾT BẰNG TIẾNG VIỆT HOÀN TOÀN. TUYỆT ĐỐI KHÔNG giải thích bằng tiếng Nhật.\n"
    "3. SỬ DỤNG CHỮ HÁN CHUẨN TIẾNG NHẬT (Shinjitai - 新字体). TUYỆT ĐỐI KHÔNG sử dụng chữ Hán giản thể "
    "hoặc tiếng Trung Quốc (ví dụ: cấm dùng 馆, 经, 会... mà phải dùng đúng chữ Nhật: 館, 経, 会...).\n"
    "4. Đối với câu hỏi Ngữ pháp: Vị trí khuyết bắt buộc là ký hiệu （ ）. 4 phương án A, B, C, D phải "
    "thuộc cùng một từ loại (cùng là trợ từ, hoặc cùng là một dạng chia động từ), không được trùng lặp với câu gốc.\n"
    "5. Luôn xuất dữ liệu dưới dạng JSON thuần túy, đúng schema, không kèm bất kỳ giải thích ngoài khối JSON."
)

# ==========================================
# 1. TỪ VỰNG / KANJI (JLPT VOCABULARY)
# ==========================================
_VOCAB_EXAMPLE_USER = "Tạo 1 câu hỏi trắc nghiệm kiểm tra cách đọc Kanji của từ 案内 ở cấp độ N4."
_VOCAB_EXAMPLE_ASSISTANT = (
    '{"question_text": "___の言葉の読み方として最もよいものを、1・2・3・4から一つ選びなさい。\\n\\n友達に京都を【案内】しました。", '
    '"target_word": "案内", '
    '"options": {"A": "あんない", "B": "かんない", "C": "あない", "D": "あんないい"}, '
    '"correct_option": "A", '
    '"explanation": "Từ 案内 (án nội) có cách đọc chuẩn là あんない, mang ý nghĩa là hướng dẫn, dẫn đường."}'
)

def build_vocabulary_messages(instruction: str) -> list[dict]:
    return [
        {"role": "system", "content": SYSTEM_PROMPT},
        {"role": "user", "content": _VOCAB_EXAMPLE_USER},
        {"role": "assistant", "content": _VOCAB_EXAMPLE_ASSISTANT},
        {
            "role": "user",
            "content": (
                f"{instruction}\n"
                "QUY TẮC KHẢO THÍ: Bắt buộc tạo câu hỏi kiểm tra CÁCH ĐỌC HIRAGANA của từ Kanji mục tiêu (dạng 読み方). "
                "Đề bài phải đặt từ Kanji trong câu văn và yêu cầu chọn cách đọc đúng trong 4 phương án Hiragana. "
                "TUYỆT ĐỐI KHÔNG hỏi kiến thức xã hội, con số hay đố nghĩa tổng quát."
            ),
        },
    ]

# ==========================================
# 2. NGỮ PHÁP (JLPT GRAMMAR)
# ==========================================
_GRAMMAR_EXAMPLE_USER = "Tạo 1 câu hỏi trắc nghiệm kiểm tra trợ từ chỉ địa điểm hành động ở cấp độ N4."
_GRAMMAR_EXAMPLE_ASSISTANT = (
    '{"question_text": "（ ）に入れるのに最もよいものを、1・2・3・4から一つ選びなさい。\\n\\n学校（ ）友達と本を読みました。", '
    '"options": {"A": "を", "B": "で", "C": "に", "D": "へ"}, '
    '"correct_option": "B", '
    '"explanation": "Trợ từ で đứng sau danh từ chỉ địa điểm (学校) để biểu thị nơi diễn ra hành động đọc sách. Do đó B là đáp án chính xác."}'
)

def build_grammar_messages(instruction: str) -> list[dict]:
    return [
        {"role": "system", "content": SYSTEM_PROMPT},
        {"role": "user", "content": _GRAMMAR_EXAMPLE_USER},
        {"role": "assistant", "content": _GRAMMAR_EXAMPLE_ASSISTANT},
        {
            "role": "user",
            "content": (
                f"{instruction}\n"
                "Lưu ý: Câu hỏi phải có dạng 'Văn cảnh（ ）tiếp diễn...'. "
                "4 lựa chọn A, B, C, D phải cùng nhóm từ loại. "
                "explanation bắt buộc 100% bằng tiếng Việt."
            ),
        },
    ]

# ==========================================
# 3. ĐỌC HIỂU (JLPT READING COMPREHENSION)
# ==========================================
_READING_EXAMPLE_USER = (
    "Đọc đoạn văn sau và tạo 1 câu hỏi đọc hiểu.\n\n"
    "【本文】\n"
    "田中さんは毎朝6時に起きます。それから、公園を30分ぐらい走ります。"
    "走った後、シャワーを浴びて、朝ご飯を食べます。"
)
_READING_EXAMPLE_ASSISTANT = (
    '{"questions": [{"question": "田中さんは朝起きた後、まず何をしますか。", '
    '"options": {"A": "公園を走る", "B": "本を読む", "C": "朝ご飯を食べる", "D": "シャワーを浴びる"}, '
    '"correct_option": "A", "evidence": "公園を30分ぐらい走ります", '
    '"explanation": "Đoạn văn nêu rõ: Sau khi thức dậy lúc 6 giờ, anh Tanaka chạy bộ ở công viên khoảng 30 phút. Do đó đáp án chính xác là A."}]}'
)

def build_reading_messages(instruction: str, passage: str) -> list[dict]:
    user_content = (
        f"{instruction}\n"
        "Lưu ý: Câu hỏi và 4 phương án bằng tiếng Nhật. evidence phải trích nguyên văn. "
        "Trường explanation bắt buộc 100% viết bằng tiếng Việt.\n\n"
        f"【本文】\n{passage}"
    )
    return [
        {"role": "system", "content": SYSTEM_PROMPT},
        {"role": "user", "content": _READING_EXAMPLE_USER},
        {"role": "assistant", "content": _READING_EXAMPLE_ASSISTANT},
        {"role": "user", "content": user_content},
    ]

# ==========================================
# 4. CHẤM DỊCH (TRANSLATION RUBRIC)
# ==========================================
_TRANSLATION_EXAMPLE_USER = (
    "Chấm và chữa câu dịch Việt-Nhật của học viên.\n"
    "Chiều dịch: Việt → Nhật\n"
    "Câu gốc: Tôi đi thư viện bằng xe đạp.\n"
    "Câu dịch của học viên: 私は自転車を図書館へ行きました。"
)
_TRANSLATION_EXAMPLE_ASSISTANT = (
    '{"scores": {"grammar": 50, "vocabulary": 90, "meaning": 80, "naturalness": 60}, '
    '"overall_score": 70, "errors": [{"type": "particle", '
    '"found": "自転車を図書館へ行きました", "correction": "自転車で図書館へ行きました", '
    '"explanation": "Sai trợ từ chỉ phương tiện di chuyển. Phải dùng trợ từ で thay vì を."}], '
    '"native_suggestion": "私は自転車で図書館へ行きました。"}'
)

def build_translation_messages(
    instruction: str,
    direction: str,
    source_sentence: str,
    student_translation: str,
) -> list[dict]:
    direction_label = "Việt → Nhật" if direction == "vi_to_ja" else "Nhật → Việt"
    user_content = (
        f"{instruction}\n"
        f"Chiều dịch: {direction_label}\n"
        f"Câu gốc: {source_sentence}\n"
        f"Câu dịch của học viên: {student_translation}\n"
        "Lưu ý: Dùng chuẩn Kanji Nhật Bản (ví dụ: 図書館, không dùng chữ giản thể). "
        "explanation trong errors bắt buộc giải thích bằng tiếng Việt."
    )
    return [
        {"role": "system", "content": SYSTEM_PROMPT},
        {"role": "user", "content": _TRANSLATION_EXAMPLE_USER},
        {"role": "assistant", "content": _TRANSLATION_EXAMPLE_ASSISTANT},
        {"role": "user", "content": user_content},
    ]