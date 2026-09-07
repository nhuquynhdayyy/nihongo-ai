from typing import Literal

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from app.schemas.question import QuestionOut
from app.services.grammar_ai import generate_grammar_questions_batch


router = APIRouter(prefix="/api/grammar", tags=["grammar"])


class GrammarQuestionRequest(BaseModel):
    level: Literal["N5", "N4", "N3"]
    count: int = Field(default=5, gt=0, le=20)


@router.post("/generate-questions", response_model=list[QuestionOut])
def generate_questions(request: GrammarQuestionRequest):
    try:
        return generate_grammar_questions_batch(request.level, request.count)
    except Exception as exc:
        raise HTTPException(
            status_code=500,
            detail=f"Could not generate grammar questions: {exc}",
        )
