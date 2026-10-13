from __future__ import annotations
from typing import Any, List
import json
from app.core.ai import ai_client
from app.schemas.reading_custom import (
    CustomReadingGenerateRequest,
    CustomReadingQuizResponse,
    CustomReadingEvaluateRequest,
    CustomReadingEvaluateResponse,
)


def _build_generate_prompt(req: CustomReadingGenerateRequest) -> list[dict[str, str]]:
    system_prompt = f"""Bạn là chuyên gia ra đề thi đọc hiểu JLPT cấp độ {req.jlpt_level}.
Nhiệm vụ của bạn là dựa vào đoạn văn tiếng Nhật được cung cấp để tạo ra 1 câu hỏi trắc nghiệm đọc hiểu 4 lựa chọn (A, B, C, D) theo chuẩn cấu trúc đề thi JLPT thực tế.

QUY TẮC BẮT BUỘC:
1. Trả về DUY NHẤT 1 JSON Object (dict), TUYỆT ĐỐI KHÔNG bọc toàn bộ kết quả trong mảng [].
2. Câu hỏi ("question_text") và 4 phương án ("options") PHẢI VIẾT 100% BẰNG TIẾNG NHẬT TỰ NHIÊN, phù hợp cấp độ {req.jlpt_level}.
3. "options" PHẢI LÀ MỘT DANH SÁCH gồm 4 phần tử:
   [
     {{"key": "A", "content": "nội dung tiếng Nhật"}},
     {{"key": "B", "content": "nội dung tiếng Nhật"}},
     {{"key": "C", "content": "nội dung tiếng Nhật"}},
     {{"key": "D", "content": "nội dung tiếng Nhật"}}
   ]
4. "correct_option" là một trong các chữ cái: "A", "B", "C", "D".
5. "hint" là gợi ý đọc hiểu ngắn gọn bằng tiếng Việt."""

    user_prompt = f"""Đoạn văn tiếng Nhật:
\"\"\"{req.passage}\"\"\"

Hãy sinh câu hỏi trắc nghiệm và 4 phương án A, B, C, D theo đúng cấu trúc JSON."""

    return [
        {"role": "system", "content": system_prompt},
        {"role": "user", "content": user_prompt},
    ]


def _build_evaluate_prompt(req: CustomReadingEvaluateRequest) -> list[dict[str, str]]:
    options_text = "\n".join([f"{opt.key}. {opt.content}" for opt in req.options])
    
    system_prompt = """Bạn là giám khảo chấm thi đọc hiểu tiếng Nhật JLPT.
Nhiệm vụ của bạn là đối soát bài làm của học viên, TRÍCH XUẤT NGUYÊN VĂN CÂU DẪN CHỨNG trong bài và đưa ra lời giải thích sắc bén bằng tiếng Việt.

QUY TẮC BẮT BUỘC:
1. Trả về DUY NHẤT 1 JSON Object (dict), TUYỆT ĐỐI KHÔNG bọc toàn bộ kết quả trong mảng [].
2. "evidence_quote": PHẢI LÀ NGUYÊN VĂN 1 hoặc 2 câu tiếng Nhật nằm trong đoạn văn bản gốc chứng minh cho đáp án đúng. TUYỆT ĐỐI không tự bịa câu mới hay diễn đạt lại.
3. "evidence_vi": Dịch nghĩa câu dẫn chứng đó sang tiếng Việt.
4. "explanation": Viết bằng tiếng Việt phân tích chi tiết vì sao đúng và bẫy ở các câu sai."""

    user_prompt = f"""Đoạn văn:
\"\"\"{req.passage}\"\"\"

Câu hỏi:
{req.question_text}

Các phương án:
{options_text}

Đáp án đúng: {req.correct_option}
Học viên đã chọn: {req.user_choice}

Hãy trích xuất dẫn chứng và phân tích giải thích."""

    return [
        {"role": "system", "content": system_prompt},
        {"role": "user", "content": user_prompt},
    ]


def _ensure_dict(data: Any) -> dict[str, Any]:
    """Nếu Gemini trả về list [ {...} ], tự động lấy phần tử dict đầu tiên."""
    if isinstance(data, list) and len(data) > 0 and isinstance(data[0], dict):
        return data[0]
    if isinstance(data, dict):
        return data
    return {}


def _normalize_quiz_data(data: dict[str, Any]) -> dict[str, Any]:
    """Tự động xử lý nếu Gemini trả về options dạng Dict thay vì List."""
    if not isinstance(data, dict):
        return data

    raw_options = data.get("options")
    if isinstance(raw_options, dict):
        normalized_list = []
        for k, v in raw_options.items():
            normalized_list.append({"key": str(k).upper(), "content": str(v)})
        data["options"] = normalized_list
    elif isinstance(raw_options, list):
        normalized_list = []
        for idx, item in enumerate(raw_options):
            if isinstance(item, dict):
                key = item.get("key") or chr(65 + idx)
                content = item.get("content") or item.get("text") or ""
                normalized_list.append({"key": str(key).upper(), "content": str(content)})
            elif isinstance(item, str):
                normalized_list.append({"key": chr(65 + idx), "content": item})
        data["options"] = normalized_list

    return data


async def generate_custom_quiz(req: CustomReadingGenerateRequest) -> CustomReadingQuizResponse:
    messages = _build_generate_prompt(req)
    schema = CustomReadingQuizResponse.model_json_schema()

    raw_data = await ai_client.chat_json(
        messages=messages,
        temperature=0.3,
        ollama_schema=schema,
        num_predict=1500,
    )

    # 1. Chống lỗi nếu AI trả về bọc trong list
    valid_dict = _ensure_dict(raw_data)

    # 2. Chuẩn hóa options
    normalized_data = _normalize_quiz_data(valid_dict)
    
    # 3. Gán lại thông tin đầu vào
    normalized_data["passage"] = req.passage
    normalized_data["jlpt_level"] = req.jlpt_level

    return CustomReadingQuizResponse.model_validate(normalized_data)


async def evaluate_custom_quiz(req: CustomReadingEvaluateRequest) -> CustomReadingEvaluateResponse:
    messages = _build_evaluate_prompt(req)
    schema = CustomReadingEvaluateResponse.model_json_schema()

    raw_data = await ai_client.chat_json(
        messages=messages,
        temperature=0.2,
        ollama_schema=schema,
        num_predict=1500,
    )

    valid_dict = _ensure_dict(raw_data)

    is_correct = (req.user_choice.strip().upper() == req.correct_option.strip().upper())
    valid_dict["is_correct"] = is_correct
    valid_dict["user_choice"] = req.user_choice
    valid_dict["correct_option"] = req.correct_option

    return CustomReadingEvaluateResponse.model_validate(valid_dict)