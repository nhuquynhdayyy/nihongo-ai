import logging

from fastapi import APIRouter, HTTPException, Query
from pydantic import BaseModel, Field

from app.schemas.curriculum import CurriculumItem
from app.services import curriculum as service
from app.services import chat_line as chat_line_service

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api/curriculum", tags=["curriculum"])
KINDS = {"vocab", "grammar"}


class ChatLineRequest(BaseModel):
    group_id: str = Field(min_length=1, max_length=100)


def _validate(level: str, kind: str) -> tuple[str, str]:
    level, kind = level.upper(), kind.lower()
    if level not in {f"N{i}" for i in range(1, 6)} or kind not in KINDS:
        raise HTTPException(404, "Không tìm thấy mục giáo trình.")
    return level, kind


def _guard(call):
    try:
        return call()
    except service.CurriculumSourceError as exc:
        raise HTTPException(500, "Không thể đọc dữ liệu giáo trình.") from exc


@router.get("/alphabet")
def get_alphabet(alphabet_type: str | None = Query(default=None, pattern=r"^(Hiragana|Katakana)$")):
    return _guard(lambda: service.alphabet(alphabet_type))


@router.get("/{level}/{kind}/catalog")
def get_catalog(level: str, kind: str):
    level, kind = _validate(level, kind)
    return _guard(lambda: service.catalog(level, kind))


@router.get("/{level}/{kind}/items")
def get_items(
    level: str, kind: str,
    group_id: str | None = None,
    item_id: str | None = None,
    offset: int = Query(0, ge=0),
    limit: int = Query(100, ge=1, le=2000),
):
    level, kind = _validate(level, kind)
    def collect():
        rows = service.items(level, kind)
        if item_id:
            rows = [row for row in rows if row["id"] == item_id]
        elif group_id:
            rows = [row for row in rows if row["group_id"] == group_id]
        return [CurriculumItem.model_validate(row).model_dump(exclude={"raw"}) for row in rows[offset:offset + limit]]
    return _guard(collect)


@router.get("/{level}/{kind}/games")
def get_games(level: str, kind: str, group_id: str | None = None):
    level, kind = _validate(level, kind)
    def build():
        rows = [r for r in service.items(level, kind) if group_id is None or r["group_id"] == group_id]
        if not rows:
            return []
        if kind == "vocab":
            distinct = []
            for row in rows:
                if not (row.get("word") and row.get("furigana") and row.get("meaning_vi")):
                    continue
                if any(old.get("word") == row.get("word") or old.get("furigana") == row.get("furigana") for old in distinct):
                    continue
                distinct.append(row)
            blank = [r for r in rows if r.get("blank_ok")]
            pairs = len({(r.get("word"), r.get("furigana")) for r in distinct})
            specs = [(1, "Flashcard lật thẻ", len(distinct) >= 1, len(distinct)),
                     (2, "Trắc nghiệm", pairs >= 4, pairs),
                     (3, "Điền từ", len(blank) >= 5, len(blank)),
                     (4, "Nối cặp", pairs >= 4, pairs),
                     (5, "Chạy đua 60 giây có combo", pairs >= 4, pairs),
                     (11, "Gấu trúc hái tre", len(distinct) >= 4, len(distinct)),
                     (13, "Đua với bot", pairs >= 4, pairs),
                     (14, "Truyện điền từ", len(blank) >= 6, len(blank))]
        else:
            examples = [e for r in rows for e in r.get("examples", []) if e.get("jp") and e.get("vi")]
            chat_items = [r for r in rows if r.get("grammar_point") and (r.get("meaning_vi") or r.get("structure"))]
            valid = len(examples) >= 3
            specs = [(6, "Thám tử ngữ pháp", valid, len(examples)), (7, "Điền mẫu ngữ pháp", valid, len(examples)),
                     (8, "Ghép câu kéo thả", len(examples) >= 3, len(examples)), (9, "Dịch câu chọn đáp án JP↔VI", valid, len(examples)),
                     (12, "Chat LINE", len(chat_items) > 0, len(chat_items))]
        return [{"id": n, "name": name, "available": bool(ok), "available_count": count if ok else 0} for n, name, ok, count in specs]
    return _guard(build)


@router.post("/{level}/grammar/chat-line")
async def create_chat_line(level: str, request: ChatLineRequest):
    level, _ = _validate(level, "grammar")
    try:
        return await chat_line_service.generate_scenario(level, request.group_id)
    except chat_line_service.ChatLineInputError as exc:
        raise HTTPException(422, str(exc)) from exc
    except Exception as exc:
        logger.exception("Chat LINE generation failed for %s/%s", level, request.group_id)
        raise HTTPException(502, "Chưa tạo được hội thoại. Hãy thử lại.") from exc
