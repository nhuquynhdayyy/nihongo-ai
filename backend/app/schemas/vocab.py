from pydantic import BaseModel, Field, ConfigDict
from typing import Literal, Optional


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
    # Cho phép nhận 'level' từ Frontend hoặc 'jlpt_level'
    jlpt_level: str = Field(default="N5", alias="level", pattern="^N[1-5]$", examples=["N4"])
    
    # Cho phép nhận 'count' từ Frontend hoặc 'num_questions', mặc định 5
    num_questions: int = Field(default=5, alias="count", ge=1, le=10)
    
    # Đặt giá trị mặc định để Frontend không cần gửi trường này
    question_type: Optional[Literal["VOCAB_READING", "KANJI_IDENTIFY"]] = "VOCAB_READING"

    model_config = ConfigDict(populate_by_name=True)