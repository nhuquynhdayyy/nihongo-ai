import os
import json
from typing import Type, TypeVar
from pydantic import BaseModel
from dotenv import load_dotenv
from google import genai
from google.genai import types
from google.genai.errors import APIError
from tenacity import retry, stop_after_attempt, wait_exponential, retry_if_exception_type

load_dotenv()

T = TypeVar("T", bound=BaseModel)

def get_gemini_client() -> genai.Client:
    api_key = os.getenv("GEMINI_API_KEY")
    if not api_key:
        raise ValueError("GEMINI_API_KEY chưa được thiết lập.")
    return genai.Client(api_key=api_key)

# Tự động thử lại tối đa 3 lần với khoảng cách chờ tăng dần (1s, 2s, 4s...) nếu Google quá tải
@retry(
    stop=stop_after_attempt(3),
    wait=wait_exponential(multiplier=1, min=2, max=10),
    retry=retry_if_exception_type(APIError),
    reraise=True
)
def _call_gemini_api(client, model_name, prompt, response_schema, temperature):
    return client.models.generate_content(
        model=model_name,
        contents=prompt,
        config=types.GenerateContentConfig(
            response_mime_type="application/json",
            response_schema=response_schema,
            temperature=temperature,
        ),
    )

def generate_structured_ai(
    prompt: str,
    response_schema: Type[T],
    temperature: float = 0.2,
    **kwargs
) -> T:
    client = get_gemini_client()
    model_name = os.getenv("GEMINI_MODEL", "gemini-3.6-flash")

    response = _call_gemini_api(client, model_name, prompt, response_schema, temperature)

    if hasattr(response, "parsed") and isinstance(response.parsed, response_schema):
        return response.parsed

    data = json.loads(response.text)
    return response_schema.model_validate(data)