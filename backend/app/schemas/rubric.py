from pydantic import BaseModel, Field
from typing import Literal

class RubricScoreSchema(BaseModel):
    """Schema ép AI trả về — dùng làm response_schema cho generate_structured_ai."""
    grammar_score: float = Field(..., ge=0, le=5, description="Đúng trợ từ, chia thể động từ, cấu trúc đúng cấp độ")
    vocab_score: float = Field(..., ge=0, le=5, description="Dùng đúng từ/Kanji trong ngữ cảnh, không nhầm đồng âm khác nghĩa")
    meaning_score: float = Field(..., ge=0, le=5, description="Truyền tải trọn vẹn ý câu gốc, không thừa/thiếu")
    naturalness_score: float = Field(..., ge=0, le=5, description="Diễn đạt tự nhiên (shizen), không dịch word-by-word")
    error_analysis: str = Field(..., description="Mô tả cụ thể lỗi sai: trợ từ, Kanji nhầm, v.v.")
    suggested_sentence: str = Field(..., description="Câu văn chuẩn bản xứ đề xuất")

class TranslationGradeRequest(BaseModel):
    original_sentence: str
    user_translation: str
    direction: Literal["vi_to_ja", "ja_to_vi"]
    jlpt_level: str = Field(..., pattern="^N[1-5]$")

class TranslationGradeResponse(RubricScoreSchema):
    total_score: float = Field(..., ge=0, le=10)