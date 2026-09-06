from pydantic import BaseModel, Field
from typing import Literal


class VocabDistractorSchema(BaseModel):
    """
    Schema ép AI trả về — CHỈ sinh phần "khó" của câu hỏi (nhiễu + giải thích).

    Đáp án đúng (reading / dictionary_form) đã có sẵn, lấy thẳng từ
    app/services/nlp_tokenizer.py (extract_vocabulary / process_passage),
    KHÔNG để AI tự sinh — tránh trường hợp AI hallucinate ra đáp án đúng sai
    lệch với dữ liệu NLP đã đối chiếu JLPT.
    """
    wrong_options: list[str] = Field(
        ...,
        min_length=3,
        max_length=3,
        description=(
            "Đúng 3 đáp án SAI, hợp lý và dễ gây nhầm lẫn với đáp án đúng "
            "(ví dụ: cùng bộ thủ, cách đọc gần giống, nghĩa liên quan) — "
            "không phải các lựa chọn random vô nghĩa."
        ),
    )
    explanation: str = Field(
        ...,
        description="Giải thích ngắn gọn bằng tiếng Việt vì sao đáp án đúng là đúng.",
    )


class VocabGenerateRequest(BaseModel):
    jlpt_level: str = Field(..., pattern="^N[1-5]$", examples=["N4"])
    question_type: Literal["VOCAB_READING", "KANJI_IDENTIFY"]
    num_questions: int = Field(default=5, ge=1, le=10)