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

# Các lỗi mạng/timeout, dùng được cho cả httpx cũ (0.13) và mới
NETWORK_ERRORS = tuple(
    cls
    for cls in (
        getattr(httpx, name, None)
        for name in (
            "TransportError",
            "NetworkError",
            "ProtocolError",
            "ConnectTimeout",
            "ReadTimeout",
            "WriteTimeout",
            "PoolTimeout",
        )
    )
    if cls
)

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


def _prepare_gemini_json_schema(schema: dict) -> dict:
    """Inline Pydantic refs and keep only keywords supported by Gemini JSON schema."""
    definitions = schema.get("$defs", {})
    allowed = {
        "type",
        "properties",
        "required",
        "items",
        "minItems",
        "maxItems",
        "enum",
        "anyOf",
        "oneOf",
        "title",
        "description",
        "additionalProperties",
        "format",
        "minimum",
        "maximum",
        "prefixItems",
        "propertyOrdering",
    }

    def clean(value):
        if isinstance(value, list):
            return [clean(item) for item in value]
        if not isinstance(value, dict):
            return value
        reference = value.get("$ref")
        if reference:
            definition_name = reference.rsplit("/", 1)[-1]
            if definition_name not in definitions:
                raise ValueError(f"Unsupported Gemini schema reference: {reference}")
            return clean(definitions[definition_name])
        return {
            key: (
                {name: clean(property_schema) for name, property_schema in item.items()}
                if key == "properties" and isinstance(item, dict)
                else clean(item)
            )
            for key, item in value.items()
            if key in allowed
        }

    return clean(schema)


class AIUnifiedClient:
    def __init__(self) -> None:
        self.provider = settings.AI_PROVIDER
        self.gemini_key = settings.GEMINI_API_KEY
        self.gemini_base_url = settings.GEMINI_BASE_URL.rstrip("/")
        self.gemini_native_base_url = settings.GEMINI_NATIVE_BASE_URL.rstrip("/")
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
            prepared_messages.insert(
                0, {"role": "system", "content": schema_instruction}
            )

        payload = {
            "model": self.gemini_model,
            "messages": prepared_messages,
            "temperature": temperature,
            "max_tokens": num_predict,
            "response_format": {"type": "json_object"},
        }

        custom_timeout = httpx.Timeout(float(settings.GEMINI_TIMEOUT_SECONDS))

        last_error: Exception | None = None
        for attempt in range(1, settings.MAX_CONNECTION_RETRIES + 2):
            try:
                async with httpx.AsyncClient(timeout=custom_timeout) as client:
                    resp = await client.post(
                        f"{self.gemini_base_url}/chat/completions",
                        json=payload,
                        headers=headers,
                    )
                    resp.raise_for_status()
                    data = resp.json()
                break
            except Exception as err:
                error_response = getattr(err, "response", None)
                if error_response is not None:
                    response_detail = getattr(error_response, "text", "")[:1200]
                    raise AIConnectionError(
                        f"Gemini returned HTTP {getattr(error_response, 'status_code', 'error')}: "
                        f"{response_detail or type(err).__name__}"
                    ) from err
                if not isinstance(err, NETWORK_ERRORS):
                    raise
                last_error = err
                logger.warning(
                    "Gemini connection attempt %d/%d failed (%s)",
                    attempt,
                    settings.MAX_CONNECTION_RETRIES + 1,
                    type(err).__name__,
                )
                if attempt <= settings.MAX_CONNECTION_RETRIES:
                    await asyncio.sleep(float(attempt))
                    continue
                raise AIConnectionError(
                    f"Không kết nối được Gemini tại {self.gemini_base_url} "
                    f"({type(err).__name__}); kiểm tra DNS, Internet hoặc proxy."
                ) from err

        content_raw = data.get("choices", [{}])[0].get("message", {}).get("content", "")
        cleaned_content = _clean_json_string(content_raw)

        try:
            return json.loads(cleaned_content)
        except json.JSONDecodeError as err:
            raise AIInvalidResponseError(
                f"Gemini trả về chuỗi không phải JSON: {content_raw[:200]}..."
            ) from err

    async def _call_gemini_with_schema(
        self,
        messages: list[dict],
        temperature: float,
        num_predict: int,
        schema: dict,
    ) -> dict:
        """Call Gemini's native generateContent API with constrained JSON output."""
        system_text = "\n".join(
            message["content"]
            for message in messages
            if message.get("role") == "system"
        )
        contents = [
            {
                "role": "model" if message.get("role") == "assistant" else "user",
                # content dạng list = parts gốc của Gemini (vd: đính kèm PDF)
                "parts": message["content"]
                if isinstance(message.get("content"), list)
                else [{"text": message.get("content", "")}],
            }
            for message in messages
            if message.get("role") in {"user", "assistant"}
        ]
        payload = {
            "contents": contents,
            "generationConfig": {
                "temperature": temperature,
                "maxOutputTokens": num_predict,
                "responseMimeType": "application/json",
                "responseJsonSchema": _prepare_gemini_json_schema(schema),
            },
        }
        if system_text:
            payload["systemInstruction"] = {"parts": [{"text": system_text}]}

        timeout = httpx.Timeout(float(settings.GEMINI_TIMEOUT_SECONDS))
        url = (
            f"{self.gemini_native_base_url}/models/{self.gemini_model}:generateContent"
        )
        last_error: Exception | None = None
        for attempt in range(1, settings.MAX_CONNECTION_RETRIES + 2):
            try:
                async with httpx.AsyncClient(timeout=timeout) as client:
                    response = await client.post(
                        url,
                        json=payload,
                        headers={"x-goog-api-key": self.gemini_key},
                    )
                    response.raise_for_status()
                data = response.json()
                text = "".join(
                    part.get("text", "")
                    for part in data.get("candidates", [{}])[0]
                    .get("content", {})
                    .get("parts", [])
                )
                try:
                    return json.loads(_clean_json_string(text))
                except json.JSONDecodeError as err:
                    raise AIInvalidResponseError(
                        f"Gemini native structured output trả JSON không hợp lệ: {text[:200]}..."
                    ) from err
            except Exception as err:
                error_response = getattr(err, "response", None)
                if error_response is not None:
                    response_detail = getattr(error_response, "text", "")[:1200]
                    raise AIConnectionError(
                        f"Gemini returned HTTP {getattr(error_response, 'status_code', 'error')}: "
                        f"{response_detail or type(err).__name__}"
                    ) from err
                if not isinstance(err, NETWORK_ERRORS):
                    raise
                last_error = err
                logger.warning(
                    "Gemini connection attempt %d/%d failed (%s)",
                    attempt,
                    settings.MAX_CONNECTION_RETRIES + 1,
                    type(err).__name__,
                )
                if attempt <= settings.MAX_CONNECTION_RETRIES:
                    await asyncio.sleep(float(attempt))
                    continue
                raise AIConnectionError(
                    f"Không kết nối được Gemini tại {self.gemini_native_base_url} "
                    f"({type(err).__name__}); kiểm tra DNS, Internet hoặc proxy."
                ) from err

        raise AIConnectionError(
            f"Không kết nối được Gemini: {type(last_error).__name__}"
        )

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

        custom_timeout = httpx.Timeout(float(self.ollama_timeout))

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
            except (httpx.HTTPError, *NETWORK_ERRORS) as err:
                response = getattr(err, "response", None)
                if response is not None:
                    raise AIConnectionError(
                        f"Ollama returned HTTP {response.status_code}; check the local service."
                    ) from err
                last_error = err
                logger.warning(
                    "Ollama retry %d/%d thất bại (%s)",
                    attempt,
                    settings.MAX_CONNECTION_RETRIES + 1,
                    type(err).__name__,
                )
                if attempt <= settings.MAX_CONNECTION_RETRIES:
                    await asyncio.sleep(1.0 * attempt)
                    continue
                raise AIConnectionError(
                    f"Yêu cầu Ollama thất bại ({type(err).__name__}); kiểm tra Ollama đang chạy và thời gian phản hồi."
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
        gemini_only: bool = False,
    ) -> dict:
        """
        Giao diện chung duy nhất được gọi từ các API router.
        """
        # Các luồng cần dùng Gemini trực tiếp (không phụ thuộc Ollama).
        if gemini_only:
            if not self.gemini_key:
                raise AIConnectionError(
                    "Thiếu GEMINI_API_KEY; không thể tạo nội dung bằng Gemini."
                )
            return await self._call_gemini_with_schema(
                messages=messages,
                temperature=temperature,
                num_predict=num_predict,
                schema=ollama_schema,
            )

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
                status_error = getattr(httpx, "HTTPStatusError", None)
                if status_error is not None and isinstance(e, status_error):
                    error_kind = f"{type(e).__name__} HTTP {e.response.status_code}"
                else:
                    error_kind = type(e).__name__
                logger.warning(
                    "Gọi Gemini thất bại (%s), tự động chuyển sang Ollama local dự phòng...",
                    error_kind,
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
