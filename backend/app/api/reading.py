from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.models.database import ReadingPassage
from app.schemas.reading import ReadingGenerateRequest, ReadingPassageOut
from app.schemas.question import QuestionOut
from app.services.reading_service import generate_reading_questions

router = APIRouter(prefix="/api/reading", tags=["reading"])

@router.get("/passages", response_model=list[ReadingPassageOut])
def get_sample_passages(db: Session = Depends(get_db)):
    """Lấy danh sách bài đọc mẫu đã seed trong DB để lấy ID test."""
    return db.query(ReadingPassage).all()

@router.post("/generate-questions", response_model=list[QuestionOut])
def generate(request: ReadingGenerateRequest, db: Session = Depends(get_db)):
    try:
        return generate_reading_questions(db, request)
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))