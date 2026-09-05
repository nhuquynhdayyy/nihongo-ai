from pydantic import BaseModel, Field, ConfigDict
from uuid import UUID

class ReadingQuestionSchema(BaseModel):
    """Schema ép AI trả về — 1 câu hỏi kèm dẫn chứng trích từ bài."""
    question_text: str
    option_a: str
    option_b: str
    option_c: str
    option_d: str
    correct_option: str = Field(..., pattern="^[ABCD]$")
    evidence: str = Field(..., description="Câu/đoạn TRÍCH NGUYÊN VĂN từ bài đọc chứng minh đáp án đúng")
    explanation: str

class ReadingQuestionSetSchema(BaseModel):
    """Ép AI trả về danh sách câu hỏi cùng lúc"""
    questions: list[ReadingQuestionSchema]

class ReadingGenerateRequest(BaseModel):
    passage_id: UUID
    num_questions: int = Field(default=3, ge=1, le=10)

class ReadingPassageOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    title: str
    clean_content: str
    jlpt_level: str