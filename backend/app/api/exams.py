from fastapi import APIRouter
from app.schemas.exam import ExamGenerateRequest, ExamGenerateResponse
from app.services.exam_service import generate_mock_exam

router = APIRouter(prefix="/api/exams", tags=["exams"])


@router.post("/generate", response_model=ExamGenerateResponse)
def generate_exam(request: ExamGenerateRequest):
    return generate_mock_exam(request)