import json
import os
from typing import Type, TypeVar
from dotenv import load_dotenv
from google import genai
from google.genai import types
from pydantic import BaseModel

load_dotenv()

T = TypeVar("T", bound=BaseModel)


def get_gemini_client() -> genai.Client:
    api_key = os.getenv("GEMINI_API_KEY")
    if not api_key:
        raise ValueError(
            "GEMINI_API_KEY chưa được thiết lập. Hãy kiểm tra lại file .env."
        )
    return genai.Client(api_key=api_key)


def generate_structured_ai(
    prompt: str,
    response_schema: Type[T],
    temperature: float = 0.2,
    **kwargs,
) -> T:
    """Gọi Gemini API sử dụng Structured Output chuẩn (response_schema)."""
    client = get_gemini_client()
    model_name = os.getenv("GEMINI_MODEL", "gemini-3.6-flash")

    response = client.models.generate_content(
        model=model_name,
        contents=prompt,
        config=types.GenerateContentConfig(
            response_mime_type="application/json",
            response_schema=response_schema,
            temperature=temperature,
        ),
    )

    if hasattr(response, "parsed") and isinstance(response.parsed, response_schema):
        return response.parsed

    data = json.loads(response.text)
    return response_schema.model_validate(data)