from pydantic import BaseModel, ConfigDict
from uuid import UUID
from typing import Optional


class QuestionOptionOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: UUID
    option_key: str        # "A", "B", "C", "D"
    option_text: str
    # KHÔNG trả is_correct ở đây — chỉ lộ sau khi user nộp bài (dùng class bên dưới)


class QuestionOptionWithAnswer(QuestionOptionOut):
    is_correct: bool


class QuestionOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: UUID
    question_text: str
    question_type: str          # "VOCAB_READING" | "GRAMMAR_CHOICE" | "READING_COMP" | "TRANSLATION"
    options: list[QuestionOptionOut] = []   # rỗng nếu là câu tự luận dịch (TRANSLATION)
    # explanation, evidence, correct_answer: KHÔNG trả ở đây (tránh lộ đáp án qua Network tab)


class QuestionResultOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: UUID
    question_text: str
    question_type: str
    options: list[QuestionOptionWithAnswer] = []
    correct_answer: Optional[str] = None   # chỉ có giá trị khi question_type == "TRANSLATION"
    explanation: Optional[str] = None
    evidence: Optional[str] = None