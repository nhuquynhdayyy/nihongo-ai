from typing import Literal
from uuid import UUID

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from app.schemas.question import QuestionOut
from app.services.grammar_ai import check_grammar_answer, generate_grammar_questions_batch


router = APIRouter(prefix="/api/grammar", tags=["grammar"])


class GrammarQuestionRequest(BaseModel):
    level: Literal["N5", "N4", "N3"]
    count: int = Field(default=5, gt=0, le=20)
    question_type: Literal["PARTICLE", "VERB_FORM"] = "PARTICLE"


class GrammarAnswerRequest(BaseModel):
    question_id: UUID
    selected_option: Literal["A", "B", "C", "D"]


class GrammarAnswerResponse(BaseModel):
    is_correct: bool
    correct_option: Literal["A", "B", "C", "D"]
    explanation: str


@router.post("/generate-questions", response_model=list[QuestionOut])
async def generate_questions(request: GrammarQuestionRequest):
    try:
        return await generate_grammar_questions_batch(request.level, request.count, request.question_type.lower())
    except Exception as exc:
        raise HTTPException(
            status_code=500,
            detail=f"Could not generate grammar questions: {exc}",
        )


@router.post("/check-answer", response_model=GrammarAnswerResponse)
def check_answer(request: GrammarAnswerRequest):
    result = check_grammar_answer(request.question_id, request.selected_option)
    if result is None:
        raise HTTPException(status_code=404, detail="Grammar question was not found or has expired")

    is_correct, correct_option, explanation = result
    return GrammarAnswerResponse(
        is_correct=is_correct,
        correct_option=correct_option,
        explanation=explanation,
    )