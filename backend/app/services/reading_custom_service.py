from __future__ import annotations
from typing import Any, List
import asyncio
import json
import logging
from app.core.ai import ai_client
from app.schemas.reading_custom import (
    CustomReadingGenerateRequest,
    CustomReadingQuizResponse,
    CustomReadingEvaluateRequest,
    CustomReadingEvaluateResponse,
    AnalyzeResponse,
    AnalyzedPassage,
    QuestionSet,
)

logger = logging.getLogger(__name__)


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


def _build_evaluate_prompt(
    req: CustomReadingEvaluateRequest, evidence: str | None = None
) -> list[dict[str, str]]:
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

    if evidence:
        user_prompt += f"""

Câu dẫn chứng đã được hệ thống chọn sẵn:
\"\"\"{evidence}\"\"\"
Không chọn câu khác. "evidence_quote" chép đúng câu này, "evidence_vi" dịch câu này,
"explanation" giải thích dựa trên câu này. Nếu câu này không đủ để chứng minh đáp án, hãy nói rõ."""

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

    if "question_text" not in data and "question" in data:
        data["question_text"] = data.pop("question")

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
                normalized_list.append(
                    {"key": str(key).upper(), "content": str(content)}
                )
            elif isinstance(item, str):
                normalized_list.append({"key": chr(65 + idx), "content": item})
        data["options"] = normalized_list

    return data


async def generate_custom_quiz(
    req: CustomReadingGenerateRequest,
) -> CustomReadingQuizResponse:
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


def _bert_evidence(req: CustomReadingEvaluateRequest) -> str | None:
    """Câu dẫn chứng do mô hình BERT tinh chỉnh chọn; None nếu không dùng được."""
    correct_key = req.correct_option.strip().upper()
    answer = next(
        (o.content for o in req.options if o.key.strip().upper() == correct_key), None
    )
    if not answer:
        return None
    try:
        # Import tại đây để thiếu torch hoặc file trọng số không làm sập chức năng
        from app.ml.rank_evidence import ranker_instance

        spans = ranker_instance.rank_evidence(
            context=req.passage,
            question=req.question_text,
            correct_answer=answer,
        )["evidence_spans"]
    except Exception:
        logger.warning("BERT không chạy được, dùng dẫn chứng của AI", exc_info=True)
        return None
    # Cắt từ bài gốc theo vị trí để đúng nguyên văn
    return " ／ ".join(req.passage[s["start"] : s["end"]] for s in spans) or None


async def evaluate_custom_quiz(
    req: CustomReadingEvaluateRequest,
) -> CustomReadingEvaluateResponse:
    # BERT tính toán nặng nên chạy ở luồng riêng, không chặn server
    evidence = await asyncio.to_thread(_bert_evidence, req)
    messages = _build_evaluate_prompt(req, evidence)
    schema = CustomReadingEvaluateResponse.model_json_schema()

    raw_data = await ai_client.chat_json(
        messages=messages,
        temperature=0.2,
        ollama_schema=schema,
        num_predict=1500,
    )

    valid_dict = _ensure_dict(raw_data)

    is_correct = req.user_choice.strip().upper() == req.correct_option.strip().upper()
    valid_dict["is_correct"] = is_correct
    valid_dict["user_choice"] = req.user_choice
    valid_dict["correct_option"] = req.correct_option
    valid_dict["evidence_source"] = "bert" if evidence else "ai"
    if evidence:
        valid_dict["evidence_quote"] = evidence

    return CustomReadingEvaluateResponse.model_validate(valid_dict)


import io
import base64
from fastapi import UploadFile
from pypdf import PdfReader
from docx import Document


from pydantic import BaseModel, Field


class ExtractedPassageSchema(BaseModel):
    passage: str = Field(
        ..., description="Toàn bộ đoạn văn bản tiếng Nhật trích xuất được từ ảnh"
    )


async def extract_text_from_image(file_bytes: bytes, mime_type: str) -> str:
    """Sử dụng Gemini Vision để nhận diện chữ tiếng Nhật từ ảnh."""
    base64_img = base64.b64encode(file_bytes).decode("utf-8")

    messages = [
        {
            "role": "user",
            "content": [
                {
                    "type": "text",
                    "text": (
                        "Hãy đọc và trích xuất chính xác toàn bộ đoạn văn bản tiếng Nhật có trong bức ảnh này. "
                        "Chỉ lấy nội dung bài đọc, giữ nguyên ngắt câu tự nhiên. "
                        "Trả về theo định dạng JSON chứa trường 'passage'."
                    ),
                },
                {
                    "type": "image_url",
                    "image_url": {"url": f"data:{mime_type};base64,{base64_img}"},
                },
            ],
        }
    ]

    # Truyền đầy đủ ollama_schema theo yêu cầu của chat_json
    result = await ai_client.chat_json(
        messages=messages,
        temperature=0.1,
        ollama_schema=ExtractedPassageSchema.model_json_schema(),
    )

    if isinstance(result, dict) and "passage" in result:
        return str(result["passage"]).strip()
    elif isinstance(result, list) and len(result) > 0 and isinstance(result[0], dict):
        return str(result[0].get("passage", "")).strip()
    return str(result).strip()


def extract_text_from_pdf(file_bytes: bytes) -> str:
    """Trích xuất text từ file PDF kỹ thuật số."""
    reader = PdfReader(io.BytesIO(file_bytes))
    extracted = []
    for page in reader.pages:
        text = page.extract_text()
        if text:
            extracted.append(text)
    return "\n".join(extracted).strip()


async def extract_text_from_scanned_pdf(file_bytes: bytes) -> str:
    """PDF không có lớp chữ (scan, Print to PDF): để Gemini đọc trực tiếp."""
    if not ai_client.gemini_key:
        raise ValueError(
            "PDF này chỉ có hình. Cần cấu hình GEMINI_API_KEY để nhận diện."
        )
    prompt = (
        "Chép nguyên văn các bài đọc tiếng Nhật trong PDF, kèm câu hỏi, lựa chọn và đáp án nếu có. "
        "Bỏ menu, nút bấm, quảng cáo, bình luận, đầu/cuối trang và phần xem trước bài khác. "
        "Không tự viết thêm chỗ bị che hoặc bị cắt; câu hỏi không đầy đủ thì bỏ. "
        "Trả về JSON có trường 'passage'."
    )
    result = await ai_client.chat_json(
        messages=[
            {
                "role": "user",
                "content": [
                    {"text": prompt},
                    {
                        "inline_data": {
                            "mime_type": "application/pdf",
                            "data": base64.b64encode(file_bytes).decode(),
                        }
                    },
                ],
            }
        ],
        temperature=0.1,
        ollama_schema=ExtractedPassageSchema.model_json_schema(),
        num_predict=12000,
        gemini_only=True,
    )
    return str(_ensure_dict(result).get("passage", "")).strip()


def extract_text_from_docx(file_bytes: bytes) -> str:
    """Trích xuất text từ file Word (.docx)."""
    doc = Document(io.BytesIO(file_bytes))
    return "\n".join([p.text for p in doc.paragraphs if p.text.strip()]).strip()


async def extract_passage_from_file(file: UploadFile) -> str:
    """Điều hướng xử lý theo từng định dạng file."""
    content = await file.read()
    filename = (file.filename or "").lower()
    content_type = file.content_type or ""

    if content_type.startswith("image/") or any(
        filename.endswith(ext) for ext in [".png", ".jpg", ".jpeg", ".webp"]
    ):
        mime = content_type if content_type.startswith("image/") else "image/jpeg"
        return await extract_text_from_image(content, mime)

    if filename.endswith(".pdf") or "pdf" in content_type:
        text = extract_text_from_pdf(content)
        if len(text) < 50:
            text = await extract_text_from_scanned_pdf(content)
        return text

    if filename.endswith(".docx") or "officedocument.wordprocessingml" in content_type:
        return extract_text_from_docx(content)

    raise ValueError(
        "Định dạng file không được hỗ trợ. Vui lòng tải file Ảnh (.png, .jpg), PDF (.pdf), hoặc Word (.docx)."
    )


async def _ask_structured(**kwargs: Any) -> Any:
    """Ưu tiên Gemini với schema bắt buộc; lỗi thì dùng luồng chung (có Ollama dự phòng)."""
    if ai_client.provider == "gemini" and ai_client.gemini_key:
        try:
            return await ai_client.chat_json(**kwargs, gemini_only=True)
        except Exception:
            logger.warning(
                "Gemini structured output lỗi, thử luồng dự phòng", exc_info=True
            )
    return await ai_client.chat_json(**kwargs)


async def analyze_text(text: str) -> AnalyzeResponse:
    system = """Bạn phân tích tài liệu đọc hiểu tiếng Nhật. Chỉ trả về JSON {"passages": [...]}.
- Tách từng bài đọc riêng. "passage" chép NGUYÊN VĂN, không gồm câu hỏi và lựa chọn.
- "title": tên ngắn bằng tiếng Việt. "jlpt_level": ước tính N5-N1 theo từ vựng và ngữ pháp.
- "questions": chỉ những câu hỏi CÓ SẴN trong tài liệu, đúng 4 lựa chọn key A-D. Không tự đặt thêm.
- "correct_option": chỉ điền khi tài liệu ghi rõ đáp án, nếu không để null.
- Nếu không có bài đọc tiếng Nhật, trả về "passages": []."""
    data = await _ask_structured(
        messages=[
            {"role": "system", "content": system},
            {"role": "user", "content": text},
        ],
        temperature=0.1,
        ollama_schema=AnalyzeResponse.model_json_schema(),
        num_predict=8000,
    )
    data = _ensure_dict(data) if isinstance(data, list) else data
    for p in data.get("passages", []):
        p["questions"] = [_normalize_quiz_data(q) for q in p.get("questions") or []]
    return AnalyzeResponse.model_validate(data)


def question_count(passage: str) -> int:
    n = len(passage)
    return 1 if n < 300 else 2 if n < 600 else 3 if n < 1000 else 4


async def generate_set(item: AnalyzedPassage) -> QuestionSet:
    if item.questions:
        task = (
            "Giải các câu hỏi có sẵn sau. Giữ nguyên câu hỏi và lựa chọn:\n"
            + json.dumps([q.model_dump() for q in item.questions], ensure_ascii=False)
        )
    else:
        task = f"Tạo {question_count(item.passage)} câu hỏi khác nhau, trình độ {item.jlpt_level}."
    system = """Bạn ra đề đọc hiểu JLPT. Chỉ trả về JSON {"questions": [...]}.
Mỗi câu gồm question_type (tiếng Việt: Ý chính, Chi tiết, Lý do, Chỉ thị từ hoặc Suy luận),
question_text và 4 options (key A-D) bằng tiếng Nhật, correct_option."""
    data = await _ask_structured(
        messages=[
            {"role": "system", "content": system},
            {"role": "user", "content": f"Bài đọc:\n{item.passage}\n\n{task}"},
        ],
        temperature=0.3,
        ollama_schema=QuestionSet.model_json_schema(),
        num_predict=4000,
    )
    data = _ensure_dict(data) if isinstance(data, list) else data
    for q in data.get("questions", []):
        _normalize_quiz_data(q)
        q["correct_option"] = str(q.get("correct_option", "")).strip().upper()[:1]
    result = QuestionSet.model_validate(data)
    if item.questions:
        if len(result.questions) != len(item.questions):
            raise ValueError("AI trả về thiếu câu hỏi, vui lòng thử lại.")
        # Luôn dùng câu gốc trong tài liệu; đáp án ghi sẵn được ưu tiên hơn AI
        for q, src in zip(result.questions, item.questions):
            q.question_text, q.options = src.question_text, src.options
            q.answer_source = "file" if src.correct_option else "ai"
            q.correct_option = src.correct_option or q.correct_option
    else:
        for q in result.questions:
            q.answer_source = "ai"
    return result
