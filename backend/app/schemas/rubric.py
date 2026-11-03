from pydantic import BaseModel, Field, AliasChoices
from typing import Literal, Optional


class TranslationChallengeRequest(BaseModel):
    jlpt_level: str = Field(default="N3", pattern="^N[1-5]$")
    direction: Literal["vi_to_ja", "ja_to_vi"] = "vi_to_ja"


class TranslationChallengeResponse(BaseModel):
    original_sentence: str = Field(..., description="Câu gốc do máy tạo")
    target_grammar_point: Optional[str] = Field(
        default=None, description="Điểm ngữ pháp mục tiêu"
    )
    hint: Optional[str] = Field(default=None, description="Gợi ý từ vựng / cấu trúc")
    jlpt_level: str
    direction: Literal["vi_to_ja", "ja_to_vi"]


class TranslationErrorDetail(BaseModel):
    error_type: str = Field(
        ..., description="Loại lỗi: particle, kanji, verb_form, ..."
    )

    original_part: str = Field(
        ...,
        validation_alias=AliasChoices("original_part", "original_segment", "found"),
        description="Phần bị sai trong bài làm",
    )

    correction: str = Field(
        default="",
        validation_alias=AliasChoices(
            "correction", "suggested_correction", "replacement"
        ),
        description="Cách sửa đúng",
    )

    explanation: str = Field(
        default="", description="Giải thích lý do sai bằng tiếng Việt"
    )

    class Config:
        populate_by_name = True


class RubricScoreSchema(BaseModel):
    grammar_score: float = Field(..., ge=0, le=5, description="Đúng trợ từ, cấu trúc")
    vocab_score: float = Field(..., ge=0, le=5, description="Dùng đúng từ/Kanji")
    meaning_score: float = Field(..., ge=0, le=5, description="Truyền tải đúng ý")
    naturalness_score: float = Field(..., ge=0, le=5, description="Diễn đạt tự nhiên")

    grammar_feedback: str | None = Field(
        default=None, description="Nhận xét riêng về ngữ pháp"
    )
    vocab_feedback: str | None = Field(
        default=None, description="Nhận xét riêng về từ vựng"
    )
    meaning_feedback: str | None = Field(
        default=None, description="Nhận xét riêng về ngữ nghĩa"
    )
    naturalness_feedback: str | None = Field(
        default=None, description="Nhận xét riêng về độ tự nhiên"
    )

    detailed_feedback: str = Field(..., description="Nhận xét tổng quát")
    detected_errors: list[TranslationErrorDetail] = Field(
        default=[], description="Danh sách lỗi bóc tách"
    )
    native_suggestion: str = Field(..., description="Câu văn chuẩn bản xứ đề xuất")


class TranslationGradeRequest(BaseModel):
    original_sentence: str
    user_translation: str
    direction: Literal["vi_to_ja", "ja_to_vi"]
    jlpt_level: str = Field(..., pattern="^N[1-5]$")
    target_grammar_point: Optional[str] = Field(
        default=None, description="Điểm ngữ pháp mục tiêu của đề bài"
    )


class TranslationGradeResponse(RubricScoreSchema):
    total_score: float = Field(..., ge=0, le=10)
