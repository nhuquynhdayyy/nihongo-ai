from pydantic import BaseModel, Field, ConfigDict, field_validator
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
    num_questions: int = Field(default=5, alias="count", ge=1, le=50)
    
    # Cho phép nhận chuỗi tự do cho tất cả 6 dạng câu hỏi Vocab
    question_type: Optional[str] = Field(default="VOCAB_READING", description="Dạng câu hỏi từ vựng")

    @field_validator("question_type")
    @classmethod
    def validate_question_type(cls, value: str) -> str:
        if value not in {
            "ALL", "VOCAB_READING", "KANJI_IDENTIFY", "WORD_FORMATION",
            "VOCAB_CONTEXT", "SYNONYM_REPLACE", "VOCAB_USAGE",
        }:
            raise ValueError("Unsupported vocabulary question type")
        return value

    model_config = ConfigDict(populate_by_name=True)


class VocabRelatedWordSchema(BaseModel):
    word: str
    reading: str
    meaning: str


class VocabMiniQuizSchema(BaseModel):
    """
    1 câu hỏi trắc nghiệm ngắn để học viên tự kiểm tra trí nhớ ngay sau khi
    tra từ. AI sinh toàn bộ trong cùng request với ai-enrich (không gọi thêm).

    question_text: câu ví dụ thực tế có chứa dấu ___ ở vị trí của từ cần tra,
    giúp người học đoán nghĩa trong ngữ cảnh (fill-in-the-blank style).
    correct_option: "A" | "B" | "C" | "D"
    """
    question_text: str = Field(
        ...,
        description="Câu ví dụ tiếng Nhật thực tế có ___ thay vị trí của từ.",
    )
    option_a: str = Field(..., description="Lựa chọn A: từ/cụm từ tiếng Nhật.")
    option_b: str = Field(..., description="Lựa chọn B: từ/cụm từ tiếng Nhật.")
    option_c: str = Field(..., description="Lựa chọn C: từ/cụm từ tiếng Nhật.")
    option_d: str = Field(..., description="Lựa chọn D: từ/cụm từ tiếng Nhật.")
    correct_option: Literal["A", "B", "C", "D"] = Field(
        ...,
        description="Chữ cái đáp án đúng.",
    )
    explanation: str = Field(
        ...,
        description="Giải thích ngắn bằng tiếng Việt vì sao đáp án đúng.",
    )


class VocabEnrichSchema(BaseModel):
    synonyms: list[VocabRelatedWordSchema] = Field(default_factory=list, max_length=3)
    antonyms: list[VocabRelatedWordSchema] = Field(default_factory=list, max_length=3)
    nuance_note: str
    confusable_words: list[str] = Field(default_factory=list, max_length=3)
    mini_quiz: Optional[VocabMiniQuizSchema] = Field(
        default=None,
        description="Câu hỏi trắc nghiệm ngắn để kiểm tra trí nhớ tức thì.",
    )


class VocabEnrichRequest(BaseModel):
    word: str
    jlpt_level: str = Field(..., pattern="^N[1-5]$")
