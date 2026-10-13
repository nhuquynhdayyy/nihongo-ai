"""
ai.py — Hỗ trợ Gemini API (OpenAI-compatible) với Fallback tự động về Ollama Local.
Giữ nguyên giao diện ai_client.chat_json để toàn bộ router khác không cần sửa code.
"""

from __future__ import annotations
import asyncio
import json
import logging
import re

import httpx
from pydantic import BaseModel

from app.core.config import settings
from app.core.ai_exceptions import AIConnectionError, AIInvalidResponseError

logger = logging.getLogger("nihongo_ai.ai_client")

# Alias tương thích ngược
OllamaConnectionError = AIConnectionError
OllamaInvalidResponseError = AIInvalidResponseError


def _clean_json_string(raw_str: str) -> str:
    """Loại bỏ bọc markdown ```json ... ``` nếu AI trả về kèm định dạng text."""
    trimmed = raw_str.strip()
    match = re.search(r"```(?:json)?\s*([\s\S]*?)\s*```", trimmed)
    if match:
        return match.group(1).strip()
    return trimmed


class AIUnifiedClient:
    def __init__(self) -> None:
        self.provider = settings.AI_PROVIDER
        self.gemini_key = settings.GEMINI_API_KEY
        self.gemini_base_url = settings.GEMINI_BASE_URL.rstrip("/")
        self.gemini_model = settings.GEMINI_MODEL

        self.ollama_base_url = settings.OLLAMA_BASE_URL.rstrip("/")
        self.ollama_model = settings.OLLAMA_MODEL
        self.ollama_timeout = settings.OLLAMA_TIMEOUT_SECONDS

    async def _call_gemini_openai_compatible(
        self,
        messages: list[dict],
        temperature: float,
        num_predict: int,
        ollama_schema: dict | None = None,
    ) -> dict:
        """Gọi Gemini qua endpoint OpenAI-compatible /chat/completions."""
        headers = {
            "Authorization": f"Bearer {self.gemini_key}",
            "Content-Type": "application/json",
        }

        # Nếu có schema, thêm system instruction hướng dẫn trả về đúng JSON structure
        prepared_messages = list(messages)
        if ollama_schema:
            schema_instruction = (
                f"You MUST reply with a valid JSON object strictly matching this schema: "
                f"{json.dumps(ollama_schema, ensure_ascii=False)}. Do not include any explanations."
            )
            prepared_messages.insert(0, {"role": "system", "content": schema_instruction})

        payload = {
            "model": self.gemini_model,
            "messages": prepared_messages,
            "temperature": temperature,
            "max_tokens": num_predict,
            "response_format": {"type": "json_object"},
        }

        custom_timeout = httpx.Timeout(timeout=30.0, connect=10.0, read=30.0)

        async with httpx.AsyncClient(timeout=custom_timeout) as client:
            resp = await client.post(
                f"{self.gemini_base_url}/chat/completions",
                json=payload,
                headers=headers,
            )
            resp.raise_for_status()
            data = resp.json()

        content_raw = data.get("choices", [{}])[0].get("message", {}).get("content", "")
        cleaned_content = _clean_json_string(content_raw)

        try:
            return json.loads(cleaned_content)
        except json.JSONDecodeError as err:
            raise AIInvalidResponseError(
                f"Gemini trả về chuỗi không phải JSON: {content_raw[:200]}..."
            ) from err

    async def _call_ollama(
        self,
        messages: list[dict],
        temperature: float,
        ollama_schema: dict,
        num_predict: int,
    ) -> dict:
        """Gọi Ollama local truyền thống."""
        payload = {
            "model": self.ollama_model,
            "messages": messages,
            "format": ollama_schema,
            "options": {
                "temperature": temperature,
                "num_ctx": 4096,
                "num_predict": num_predict,
            },
            "stream": False,
        }

        custom_timeout = httpx.Timeout(
            timeout=self.ollama_timeout,
            connect=15.0,
            read=self.ollama_timeout,
            write=30.0,
            pool=self.ollama_timeout,
        )

        last_error: Exception | None = None
        for attempt in range(1, settings.MAX_CONNECTION_RETRIES + 2):
            try:
                async with httpx.AsyncClient(timeout=custom_timeout) as client:
                    resp = await client.post(
                        f"{self.ollama_base_url}/api/chat",
                        json=payload,
                        timeout=custom_timeout,
                    )
                    resp.raise_for_status()
                    data = resp.json()
                    content_str = data.get("message", {}).get("content", "")
                    cleaned_content = _clean_json_string(content_str)
                    return json.loads(cleaned_content)
            except (httpx.ConnectError, httpx.TimeoutException) as err:
                last_error = err
                logger.warning(
                    "Ollama retry %d/%d thất bại: %s",
                    attempt,
                    settings.MAX_CONNECTION_RETRIES + 1,
                    err,
                )
                if attempt <= settings.MAX_CONNECTION_RETRIES:
                    await asyncio.sleep(1.0 * attempt)
                    continue
                raise AIConnectionError(
                    f"Không thể kết nối Ollama tại {self.ollama_base_url}: {err}"
                ) from err
            except httpx.HTTPStatusError as err:
                raise AIConnectionError(
                    f"Ollama trả về HTTP {err.response.status_code}: {err.response.text}"
                ) from err
            except json.JSONDecodeError as err:
                raise AIInvalidResponseError(
                    f"Ollama trả về JSON không hợp lệ: {err}"
                ) from err

        raise AIConnectionError(str(last_error))

    async def chat_json(
        self,
        messages: list[dict],
        temperature: float,
        *,
        ollama_schema: dict,
        num_predict: int = 1024,
        response_model: type[BaseModel] | None = None,
    ) -> dict:
        """
        Giao diện chung duy nhất được gọi từ các API router.
        """
        # 1. Thử gọi Gemini nếu provider là gemini và có API Key
        if self.provider == "gemini" and self.gemini_key:
            try:
                return await self._call_gemini_openai_compatible(
                    messages=messages,
                    temperature=temperature,
                    num_predict=num_predict,
                    ollama_schema=ollama_schema,
                )
            except Exception as e:
                logger.warning(
                    "Gọi Gemini thất bại (%s), tự động chuyển sang Ollama local dự phòng...",
                    e,
                )

        # 2. Chạy Ollama nếu provider=ollama hoặc khi Gemini bị lỗi (Fallback)
        return await self._call_ollama(
            messages=messages,
            temperature=temperature,
            ollama_schema=ollama_schema,
            num_predict=num_predict,
        )


# Giữ nguyên tên class và instance để không gãy import ở các file khác
OllamaClient = AIUnifiedClient
ai_client = AIUnifiedClient()