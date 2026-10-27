import httpx
import pytest

from app.core import ai
from app.core.ai_exceptions import AIConnectionError


class TimeoutClient:
    def __init__(self, *args, **kwargs):
        pass

    async def __aenter__(self):
        return self

    async def __aexit__(self, *args):
        return None

    async def post(self, *args, **kwargs):
        raise httpx.ReadTimeout("test timeout")


@pytest.mark.asyncio
async def test_ollama_timeout_is_reported_without_missing_httpx_exception(monkeypatch):
    monkeypatch.setattr(ai.httpx, "AsyncClient", TimeoutClient)
    monkeypatch.setattr(ai.settings, "MAX_CONNECTION_RETRIES", 0)
    client = ai.AIUnifiedClient()
    with pytest.raises(AIConnectionError, match="ReadTimeout"):
        await client._call_ollama([], 0.1, {}, 10)
