from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.schemas.rubric import (
    TranslationChallengeRequest,
    TranslationChallengeResponse,
    TranslationGradeRequest,
    TranslationGradeResponse,
)
from app.services.translation_service import (
    generate_translation_challenge,
    grade_translation,
)

router = APIRouter(prefix="/api/translation", tags=["translation"])


@router.post("/challenge", response_model=TranslationChallengeResponse)
async def get_challenge(
    request: TranslationChallengeRequest, db: Session = Depends(get_db)
):
    return await generate_translation_challenge(db, request)


@router.post("/grade", response_model=TranslationGradeResponse)
async def grade(request: TranslationGradeRequest):
    return await grade_translation(request)