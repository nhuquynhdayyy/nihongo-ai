from fastapi import APIRouter
from pydantic import BaseModel, Field

from app.core.ai import ai_client
from app.core.config import settings


router = APIRouter(prefix="/api/ai", tags=["ai"])


class SenseiRequest(BaseModel):
    word: str = Field(..., min_length=1)
    furigana: str = ""
    meaning: str = ""


class SenseiResponse(BaseModel):
    jp: str
    vi: str


class SenseiChatRequest(BaseModel):
    message: str = Field(..., min_length=1, max_length=1000)


class SenseiChatResponse(BaseModel):
    answer: str


@router.post("/ask-sensei", response_model=SenseiResponse)
async def ask_sensei(request: SenseiRequest):
    schema = SenseiResponse.model_json_schema()
    messages = [
        {
            "role": "system",
            "content": (
                "Bạn là Sensei tiếng Nhật. Hãy tạo đúng một câu ví dụ tự nhiên, "
                "ngắn gọn có chứa từ mục tiêu và bản dịch tiếng Việt. "
                "Chỉ trả về JSON với hai trường jp và vi."
            ),
        },
        {
            "role": "user",
            "content": (
                f"Từ: {request.word}\nCách đọc: {request.furigana}\n"
                f"Nghĩa: {request.meaning}"
            ),
        },
    ]
    result = await ai_client.chat_json(
        messages=messages,
        temperature=0.4,
        ollama_schema=schema,
        num_predict=120,
    )
    return SenseiResponse.model_validate(result)


@router.post("/chat-sensei", response_model=SenseiChatResponse)
async def chat_sensei(request: SenseiChatRequest):
    schema = SenseiChatResponse.model_json_schema()
    result = await ai_client.chat_json(
        messages=[
            {
                "role": "system",
                "content": "Bạn là Sensei tiếng Nhật thân thiện. Trả lời ngắn gọn, dễ hiểu bằng tiếng Việt; đưa ví dụ tiếng Nhật khi phù hợp. Chỉ trả về JSON với trường answer.",
            },
            {"role": "user", "content": request.message},
        ],
        temperature=0.4,
        ollama_schema=schema,
        num_predict=180,
    )
    return SenseiChatResponse.model_validate(result)
