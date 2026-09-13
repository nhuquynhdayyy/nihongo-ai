"""
ai.py — CHỐT KIẾN TRÚC: chỉ dùng Ollama local, không còn Gemini/provider
abstraction. Đây là interface DUY NHẤT mà 4 service (vocabulary_service,
grammar_service, reading_service, translation_service) và prompts.py
đang gọi tới — KHÔNG đổi chữ ký hàm để không phải sửa lại 4 service đó.

Gọi thẳng /api/chat native của Ollama với tham số `format` để ép JSON
schema (đã kiểm chứng thực tế). Tham số `response_model` được nhận vào
cho khớp interface nhưng KHÔNG dùng ở đây — validate bằng Pydantic là
việc của tầng service (mỗi service tự gọi `SomeSchema.model_validate(raw)`
sau khi nhận dict thô từ đây), giữ đúng nguyên tắc tách lớp:
    ai.py       -> chỉ gọi model, trả dict thô
    service.py  -> validate + business logic + retry nội dung

CODE CÓ THỂ CHẠY (cần: pip install httpx --break-system-packages)
"""

from __future__ import annotations
import asyncio
import json
import logging

import httpx
from pydantic import BaseModel

from app.core.config import settings
from app.core.ai_exceptions import AIConnectionError, AIInvalidResponseError

logger = logging.getLogger("nihongo_ai.ollama_client")

# Alias để tương thích ngược nếu nơi nào còn import tên cũ
OllamaConnectionError = AIConnectionError
OllamaInvalidResponseError = AIInvalidResponseError


class OllamaClient:
    def __init__(
        self,
        base_url: str | None = None,
        model: str | None = None,
        timeout: float | None = None,
    ) -> None:
        self.base_url = (base_url or settings.OLLAMA_BASE_URL).rstrip("/")
        self.model = model or settings.OLLAMA_MODEL
        self.timeout = float(timeout or settings.OLLAMA_TIMEOUT_SECONDS)

    async def chat_json(
        self,
        messages: list[dict],
        temperature: float,
        *,
        ollama_schema: dict,
        response_model: type[BaseModel] | None = None,  # không dùng, giữ để khớp call site
    ) -> dict:
        """
        Gọi /api/chat với format=ollama_schema, trả về dict đã parse.
        Raise AIConnectionError / AIInvalidResponseError khi lỗi.
        """
        payload = {
            "model": self.model,
            "messages": messages,
            "format": ollama_schema,
            "options": {
                "temperature": temperature,
                "num_ctx": 4096,
                "num_predict": 1024,  # Đảm bảo không bị cắt cụt câu văn giải thích
            },
            "stream": False,
        }

        # Thiết lập rõ ràng toàn bộ chỉ số timeout, đặc biệt là read timeout
        custom_timeout = httpx.Timeout(
            timeout=self.timeout,
            connect=15.0,
            read=self.timeout,
            write=30.0,
            pool=self.timeout,
        )

        last_error: Exception | None = None
        for attempt in range(1, settings.MAX_CONNECTION_RETRIES + 2):
            try:
                async with httpx.AsyncClient(timeout=custom_timeout) as client:
                    response = await client.post(
                        f"{self.base_url}/api/chat",
                        json=payload,
                        timeout=custom_timeout,
                    )
                    response.raise_for_status()
                    data = response.json()
                    break
            except (httpx.ConnectError, httpx.TimeoutException) as e:
                last_error = e
                logger.warning(
                    "Ollama connection attempt %d/%d thất bại: %s",
                    attempt,
                    settings.MAX_CONNECTION_RETRIES + 1,
                    e,
                )
                if attempt <= settings.MAX_CONNECTION_RETRIES:
                    await asyncio.sleep(1.0 * attempt)  # backoff tuyến tính đơn giản
                    continue
                raise AIConnectionError(
                    f"Không kết nối được Ollama tại {self.base_url} sau "
                    f"{settings.MAX_CONNECTION_RETRIES + 1} lần thử: {e}"
                ) from e
            except httpx.HTTPStatusError as e:
                raise AIConnectionError(
                    f"Ollama trả về lỗi HTTP {e.response.status_code}: {e.response.text}"
                ) from e
        else:
            raise AIConnectionError(str(last_error))

        content_str = data.get("message", {}).get("content", "")
        try:
            return json.loads(content_str)
        except json.JSONDecodeError as e:
            raise AIInvalidResponseError(
                f"Ollama trả về content không phải JSON hợp lệ dù đã dùng "
                f"format constraint (hiếm gặp, thường do passage/instruction "
                f"quá dài vượt context window khiến output bị cắt cụt): "
                f"{content_str[:200]}..."
            ) from e


ai_client = OllamaClient()