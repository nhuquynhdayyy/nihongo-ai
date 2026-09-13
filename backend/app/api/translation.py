from fastapi import APIRouter
from app.schemas.rubric import TranslationGradeRequest, TranslationGradeResponse
from app.services.translation_service import grade_translation

router = APIRouter(prefix="/api/translation", tags=["translation"])


@router.post("/grade", response_model=TranslationGradeResponse)
async def grade(request: TranslationGradeRequest):
    return await grade_translation(request)