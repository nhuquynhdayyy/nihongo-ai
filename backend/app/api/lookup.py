import logging

from fastapi import APIRouter, HTTPException, Query

from app.services.vocab_service import lookup_kanji, lookup_words

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api/lookup", tags=["lookup"])
_last_status = {"loaded": False, "count": 0, "elapsed_ms": None, "first_lookup_over_3s": False}


@router.get("/words")
def words(q: str = Query(..., min_length=1), limit: int = Query(20, ge=1, le=100), offset: int = Query(0, ge=0)):
    global _last_status
    try:
        results, status = lookup_words(q, limit, offset)
        _last_status = {**status, "loaded": True}
        return results
    except Exception as exc:
        logger.exception("Dictionary lookup failed")
        raise HTTPException(status_code=503, detail="Không thể đọc từ điển. Vui lòng thử lại.") from exc


@router.get("/kanji/{character}")
def kanji(character: str):
    try:
        result = lookup_kanji(character)
        if result is None:
            raise HTTPException(status_code=404, detail="Không tìm thấy kanji.")
        return result
    except HTTPException:
        raise
    except Exception as exc:
        logger.exception("Kanji lookup failed")
        raise HTTPException(status_code=503, detail="Không thể đọc dữ liệu kanji. Vui lòng thử lại.") from exc


@router.get("/status")
def status():
    return _last_status
