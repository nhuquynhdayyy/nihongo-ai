from __future__ import annotations
from fastapi import APIRouter, HTTPException, status
from app.schemas.reading_custom import (
    CustomReadingGenerateRequest,
    CustomReadingQuizResponse,
    CustomReadingEvaluateRequest,
    CustomReadingEvaluateResponse,
)
from app.services.reading_custom_service import (
    generate_custom_quiz,
    evaluate_custom_quiz,
)

router = APIRouter(prefix="/reading/custom", tags=["Custom Reading"])


@router.post("/generate-quiz", response_model=CustomReadingQuizResponse)
async def api_generate_custom_quiz(request: CustomReadingGenerateRequest):
    try:
        return await generate_custom_quiz(request)
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Không thể sinh câu hỏi từ đoạn văn: {str(e)}",
        )


@router.post("/evaluate", response_model=CustomReadingEvaluateResponse)
async def api_evaluate_custom_quiz(request: CustomReadingEvaluateRequest):
    try:
        return await evaluate_custom_quiz(request)
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Lỗi khi đánh giá và trích xuất dẫn chứng: {str(e)}",
        )
    
from fastapi import APIRouter, HTTPException, UploadFile, File, status
from app.services.reading_custom_service import extract_passage_from_file

# Thêm endpoint này vào router:
@router.post("/extract-file")
async def api_extract_file(file: UploadFile = File(...)):
    try:
        text = await extract_passage_from_file(file)
        if not text:
            raise ValueError("Không thể trích xuất được văn bản từ file đã tải lên.")
        return {"passage": text}
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Lỗi trích xuất file: {str(e)}",
        )