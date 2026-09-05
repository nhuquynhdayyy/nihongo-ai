import os
from google import genai
from pydantic import BaseModel
from dotenv import load_dotenv

load_dotenv()

GEMINI_API_KEY = os.getenv("GEMINI_API_KEY", "")

def get_ai_client() -> genai.Client:
    """Khởi tạo AI client dùng chung"""
    if not GEMINI_API_KEY:
        raise ValueError("Chưa cấu hình GEMINI_API_KEY trong file .env!")
    return genai.Client(api_key=GEMINI_API_KEY)

def generate_structured_ai(
    prompt: str,
    response_schema: type[BaseModel],
    system_instruction: str = "Bạn là chuyên gia khảo thí tiếng Nhật JLPT chuẩn xác.",
    temperature: float = 0.2
):
    """
    Hàm tiện ích dùng chung cho cả 3 thành viên:
    - Sử dụng model gemini-3.6-flash với Interactions API
    - Ép kiểu JSON Schema qua Pydantic model_json_schema()
    - Trả về trực tiếp instance của response_schema
    """
    client = get_ai_client()

    # Truyền schema đúng chuẩn của Interactions API
    interaction = client.interactions.create(
        model="gemini-3.6-flash",
        system_instruction=system_instruction,
        input=prompt,
        response_format={
            "type": "text",
            "mime_type": "application/json",
            "schema": response_schema.model_json_schema()
        }
    )

    # Lấy chuỗi JSON từ kết quả trả về và parse vào Pydantic object
    output_text = interaction.output_text
    return response_schema.model_validate_json(output_text)