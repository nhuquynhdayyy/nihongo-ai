"""Kiểm thử cơ chế dự phòng Gemini -> Ollama (giả lập mạng, không gọi API thật).
Chạy tại thư mục backend:  python kiem_thu_llm.py
"""

import asyncio
import json

import httpx

from app.core.ai import AIUnifiedClient
from app.core.ai_exceptions import AIConnectionError, AIInvalidResponseError

calls = []
plan = {}
# httpx bản cũ không có ConnectError mà dùng NetworkError
LoiMang = getattr(httpx, "ConnectError", None) or httpx.NetworkError
print("httpx", httpx.__version__)


async def fake_post(self, url, **kwargs):
    name = (
        "gemini" if "chat/completions" in url or "generateContent" in url else "ollama"
    )
    calls.append(name)
    queue = plan[name]
    action = queue.pop(0) if len(queue) > 1 else queue[0]
    if action == "mat_ket_noi":
        raise LoiMang("gia lap")
    request = httpx.Request("POST", url)
    if action == "http_500":
        return httpx.Response(500, request=request)
    content = "khong phai JSON" if action == "sai_json" else json.dumps({"nguon": name})
    body = (
        {"choices": [{"message": {"content": content}}]}
        if name == "gemini"
        else {"message": {"content": content}}
    )
    return httpx.Response(200, content=json.dumps(body).encode(), request=request)


async def no_sleep(*_):
    pass


httpx.AsyncClient.post = fake_post
asyncio.sleep = no_sleep


async def case(
    title,
    expected,
    gemini=("ok",),
    ollama=("ok",),
    provider="gemini",
    key="test",
    **extra,
):
    calls.clear()
    plan.update(gemini=list(gemini), ollama=list(ollama))
    client = AIUnifiedClient()
    client.provider, client.gemini_key = provider, key
    try:
        result = (
            await client.chat_json(
                [{"role": "user", "content": "x"}],
                0.1,
                ollama_schema={"type": "object"},
                **extra,
            )
        )["nguon"]
    except Exception as e:
        result = type(e).__name__
    status = "ĐẠT" if result == expected else "KHÔNG ĐẠT"
    print(
        f"[{status}] {title} | mong đợi: {expected} | thực tế: {result} "
        f"| gọi Gemini {calls.count('gemini')}, Ollama {calls.count('ollama')}"
    )


async def main():
    await case("1. Gemini hoạt động", "gemini")
    await case("2. Gemini trả HTTP 500", "ollama", gemini=["http_500"])
    await case("3. Gemini mất kết nối", "ollama", gemini=["mat_ket_noi"])
    await case("4. Gemini trả sai JSON", "ollama", gemini=["sai_json"])
    await case(
        "5. Gemini lỗi 1 lần, thử lại được", "gemini", gemini=["mat_ket_noi", "ok"]
    )
    await case("6. Không có API key", "ollama", key="")
    await case("7. Cấu hình provider=ollama", "ollama", provider="ollama")
    await case(
        "8. Cả hai mất kết nối",
        "AIConnectionError",
        gemini=["mat_ket_noi"],
        ollama=["mat_ket_noi"],
    )
    await case(
        "9. Ollama trả sai JSON",
        "AIInvalidResponseError",
        gemini=["http_500"],
        ollama=["sai_json"],
    )
    await case(
        "10. gemini_only, Gemini lỗi: không dự phòng",
        "AIConnectionError",
        gemini=["http_500"],
        gemini_only=True,
    )


asyncio.run(main())
