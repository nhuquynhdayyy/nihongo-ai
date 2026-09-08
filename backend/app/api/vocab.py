from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.schemas.question import QuestionOut
from app.schemas.vocab import VocabGenerateRequest
from app.services.vocab_ai import generate_vocab_questions

router = APIRouter(prefix="/api/vocab", tags=["vocab"])


@router.post("/generate-questions", response_model=list[QuestionOut])
def generate(request: VocabGenerateRequest, db: Session = Depends(get_db)):
    try:
        return generate_vocab_questions(db, request)
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))