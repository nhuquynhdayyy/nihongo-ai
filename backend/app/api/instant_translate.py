from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from googletrans import Translator as GoogleTranslatorClient
from deep_translator import MyMemoryTranslator
from app.core.ai import ai_client
from app.core.ai_exceptions import AIConnectionError, AIInvalidResponseError

router = APIRouter(prefix="/api/instant-translate", tags=["Instant Translate"])


class InstantTranslateRequest(BaseModel):
    text: str
    source_lang: str = "ja"
    target_lang: str = "vi"


google_translator = GoogleTranslatorClient()
TRANSLATION_SCHEMA = {
    "type": "object",
    "properties": {"translation": {"type": "string"}},
    "required": ["translation"],
    "additionalProperties": False,
}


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
        if res and res.text:
            return {
                "original_text": text_to_translate,
                "translated_text": res.text,
                "source_lang": req.source_lang,
                "target_lang": req.target_lang,
                "engine": "google",
            }
    except Exception:
        pass  # Nếu Google chặn rate limit, chuyển sang Lớp 2

    # Lớp 2: Thử dịch qua MyMemory Engine (Free & Không giới hạn request ngắn)
    try:
        translated = MyMemoryTranslator(source=src, target=tgt).translate(
            text_to_translate
        )
        if translated:
            return {
                "original_text": text_to_translate,
                "translated_text": translated,
                "source_lang": req.source_lang,
                "target_lang": req.target_lang,
                "engine": "mymemory",
            }
    except Exception:
        pass  # Nếu Lớp 2 lỗi, chuyển sang Lớp 3 (Gemini AI)

    # Lớp 3: Fallback về Gemini Flash AI
    try:
        prompt = (
            f"Dịch chính xác câu sau từ {src} sang {tgt}. "
            "Return a JSON object with a single string field named translation. "
            f"Only include the translation, without explanations:\n{text_to_translate}"
        )
        messages = [{"role": "user", "content": prompt}]
        result = await ai_client.chat_json(
            messages=messages,
            temperature=0.1,
            ollama_schema=TRANSLATION_SCHEMA,
            num_predict=512,
        )
        translated_ai = (
            result.get("translation") if isinstance(result, dict) else None
        )
        if not isinstance(translated_ai, str) or not translated_ai.strip():
            raise AIInvalidResponseError("AI trả về bản dịch rỗng.")
        translated_ai = translated_ai.strip()
        return {
            "original_text": text_to_translate,
            "translated_text": translated_ai.strip(),
            "source_lang": req.source_lang,
            "target_lang": req.target_lang,
            "engine": "gemini_fallback",
        }
    except (AIConnectionError, AIInvalidResponseError) as e:
        raise HTTPException(
            status_code=503,
            detail="Dịch nhanh hiện không khả dụng. Vui lòng thử lại.",
        ) from e
    except Exception as e:
        raise HTTPException(status_code=500, detail="Lỗi dịch máy.") from e
