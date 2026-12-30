from __future__ import annotations
from typing import List, Literal, Optional
from pydantic import BaseModel, Field


# --- 1. Sinh câu hỏi ---
class CustomReadingGenerateRequest(BaseModel):
    passage: str = Field(
        ..., min_length=20, description="Đoạn văn tiếng Nhật do người dùng dán"
    )
    jlpt_level: str = Field(
        default="N2", description="Cấp độ JLPT mục tiêu (N3, N2, N1)"
    )


class ReadingOption(BaseModel):
    key: str = Field(..., description="A, B, C hoặc D")
    content: str = Field(..., description="Nội dung phương án bằng tiếng Nhật")


class CustomReadingQuizResponse(BaseModel):
    passage: str
    jlpt_level: str
    question_text: str = Field(..., description="Câu hỏi đọc hiểu bằng tiếng Nhật")
    options: List[ReadingOption] = Field(..., min_items=4, max_items=4)
    # Lưu ý: backend có thể giấu correct_option hoặc trả về tuỳ bạn, ở đây trả về để FE hoặc service đối soát
    correct_option: str = Field(..., description="Đáp án đúng (A, B, C, hoặc D)")
    hint: Optional[str] = Field(None, description="Gợi ý đọc hiểu bằng tiếng Việt")


# --- 2. Nộp bài & Trích xuất dẫn chứng ---
class CustomReadingEvaluateRequest(BaseModel):
    passage: str = Field(...)
    question_text: str = Field(...)
    options: List[ReadingOption] = Field(...)
    correct_option: str = Field(...)
    user_choice: str = Field(..., description="Phương án người dùng chọn (A, B, C, D)")


class CustomReadingEvaluateResponse(BaseModel):
    is_correct: bool
    user_choice: str
    correct_option: str
    evidence_quote: str = Field(
        ...,
        description="Trích dẫn chính xác nguyên văn câu trong bài gốc chứa dẫn chứng",
    )
    evidence_vi: str = Field(
        ..., description="Dịch nghĩa câu dẫn chứng sang tiếng Việt"
    )
    explanation: str = Field(
        ..., description="Phân tích vì sao đáp án đúng và phân tích bẫy các câu sai"
    )
    evidence_source: Literal["bert", "ai"] = "ai"


# --- 3. Phân tích tài liệu và sinh bộ câu hỏi ---
class FoundQuestion(BaseModel):
    question_text: str
    options: List[ReadingOption] = Field(..., min_length=4, max_length=4)
    correct_option: Optional[Literal["A", "B", "C", "D"]] = (
        None  # chỉ có khi tài liệu ghi đáp án
    )


class AnalyzedPassage(BaseModel):
    title: str
    passage: str
    jlpt_level: Literal["N5", "N4", "N3", "N2", "N1"]
    questions: List[FoundQuestion] = Field(default_factory=list)


class AnalyzeRequest(BaseModel):
    text: str = Field(..., min_length=20, max_length=12000)


class AnalyzeResponse(BaseModel):
    passages: List[AnalyzedPassage] = Field(..., min_length=1)


class SetQuestion(BaseModel):
    question_type: str
    question_text: str
    options: List[ReadingOption] = Field(..., min_length=4, max_length=4)
    correct_option: Literal["A", "B", "C", "D"]
    answer_source: Literal["file", "ai"] = "ai"


class QuestionSet(BaseModel):
    questions: List[SetQuestion] = Field(..., min_length=1)
