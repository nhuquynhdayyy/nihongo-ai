import asyncio
import inspect
import logging

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from googletrans import Translator as GoogleTranslatorClient
from deep_translator import MyMemoryTranslator
from app.core.ai import ai_client

logger = logging.getLogger(__name__)

# MyMemory dùng mã ngôn ngữ khác Google
MYMEMORY_CODES = {"ja": "ja-JP", "vi": "vi-VN"}

router = APIRouter(prefix="/api/instant-translate", tags=["Instant Translate"])


class InstantTranslateRequest(BaseModel):
    text: str
    source_lang: str = "ja"
    target_lang: str = "vi"


google_translator = GoogleTranslatorClient()


@router.post("")
async def instant_translate(req: InstantTranslateRequest):
    text_to_translate = req.text.strip()
    if not text_to_translate:
        return {"translated_text": ""}

    src = "ja" if req.source_lang == "ja" else "vi"
    tgt = "vi" if req.target_lang == "vi" else "ja"

    # Lớp 1: Thử dịch qua Google Translator Engine (Googletrans)
    try:
        res = google_translator.translate(text_to_translate, src=src, dest=tgt)
        # googletrans bản mới trả về coroutine (phải await), bản cũ trả kết quả ngay
        if inspect.isawaitable(res):
            res = await asyncio.wait_for(res, timeout=8)
        if res and res.text:
            return {
                "original_text": text_to_translate,
                "translated_text": res.text,
                "source_lang": req.source_lang,
                "target_lang": req.target_lang,
                "engine": "google",
            }
    except Exception:
        logger.warning("Google dịch lỗi, chuyển sang MyMemory", exc_info=True)

    # Lớp 2: Thử dịch qua MyMemory Engine (Free & Không giới hạn request ngắn)
    try:
        translator = MyMemoryTranslator(
            source=MYMEMORY_CODES[src], target=MYMEMORY_CODES[tgt]
        )
        # Thư viện này chạy đồng bộ, đưa sang luồng riêng để không chặn server
        translated = await asyncio.to_thread(translator.translate, text_to_translate)
        if translated:
            return {
                "original_text": text_to_translate,
                "translated_text": translated,
                "source_lang": req.source_lang,
                "target_lang": req.target_lang,
                "engine": "mymemory",
            }
    except Exception:
        logger.warning("MyMemory lỗi, chuyển sang AI", exc_info=True)

    # Lớp 3: Fallback về Gemini Flash AI
    try:
        prompt = (
            f"Dịch chính xác câu sau từ {src} sang {tgt}. "
            f"Chỉ trả về bản dịch thuần túy, không kèm giải thích hay ngoặc kép:\n{text_to_translate}"
        )
        messages = [{"role": "user", "content": prompt}]
        result = await ai_client.chat_json(
            messages=messages,
            temperature=0.1,
            ollama_schema={
                "type": "object",
                "properties": {"translation": {"type": "string"}},
                "required": ["translation"],
            },
        )
        translated_ai = result["translation"]
        return {
            "original_text": text_to_translate,
            "translated_text": translated_ai.strip(),
            "source_lang": req.source_lang,
            "target_lang": req.target_lang,
            "engine": "gemini_fallback",
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Lỗi dịch máy: {str(e)}")
