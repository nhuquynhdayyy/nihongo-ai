from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.schemas.exam import ExamGenerateRequest, ExamGenerateResponse
from app.services.exam_composer import compose_exam

router = APIRouter(prefix="/api/exams", tags=["exams"])

@router.post("/generate", response_model=ExamGenerateResponse)
async def generate_exam(request: ExamGenerateRequest, db: Session = Depends(get_db)):
    return await compose_exam(db, request)