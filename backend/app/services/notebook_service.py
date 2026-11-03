import uuid
from datetime import datetime
from typing import Optional
from sqlalchemy.orm import Session
from sqlalchemy import asc, desc
from app.models.database import UserNotebook, Vocabulary
from app.schemas.notebook import NotebookAddRequest, NotebookEntryOut, NotebookListResponse
from app.services.daily_activity import record_daily_task


def add_to_notebook(
    db: Session,
    user_id: uuid.UUID,
    request: NotebookAddRequest
) -> tuple[NotebookEntryOut, bool]:
    """
    Thêm từ vựng vào sổ tay cá nhân.
    Nếu từ đã tồn tại đối với user_id này, trả về entry đã có và created=False (không raise lỗi).
    """
    vocabulary = db.get(Vocabulary, request.word_id) if request.word_id else None
    if request.word_id and not vocabulary:
        raise ValueError("Không tìm thấy từ vựng")
    word = vocabulary.word if vocabulary else request.vocab_word
    existing_query = db.query(UserNotebook).filter(UserNotebook.user_id == user_id)
    if vocabulary:
        existing_query = existing_query.filter(UserNotebook.vocabulary_id == vocabulary.id)
    else:
        existing_query = existing_query.filter(UserNotebook.vocab_word == word)
    existing_entry = existing_query.first()
    if existing_entry:
        return NotebookEntryOut.model_validate(existing_entry), False

    new_entry = UserNotebook(
        id=uuid.uuid4(),
        user_id=user_id,
        vocabulary_id=vocabulary.id if vocabulary else None,
        vocab_word=word or "",
        vocab_reading=request.vocab_reading or (vocabulary.furigana if vocabulary else ""),
        vocab_meaning=request.vocab_meaning or (vocabulary.meaning_vi if vocabulary else ""),
        jlpt_level=request.jlpt_level or (vocabulary.jlpt_level if vocabulary else None),
        is_memorized=False,
        created_at=datetime.utcnow()
    )
    db.add(new_entry)
    db.commit()
    db.refresh(new_entry)

    return NotebookEntryOut.model_validate(new_entry), True


def get_notebook(
    db: Session,
    user_id: uuid.UUID,
    page: int = 1,
    page_size: int = 20,
    jlpt_level: Optional[str] = None,
    status_filter: str = "all",
    sort_by: str = "created_at",
    sort_order: str = "desc",
    hide_meaning: bool = False,
) -> NotebookListResponse:
    """
    Lấy danh sách sổ tay của user có phân trang và lọc theo jlpt_level (nếu có).
    Sắp xếp giảm dần theo created_at.
    """
    query = db.query(UserNotebook).filter(UserNotebook.user_id == user_id)

    if jlpt_level:
        query = query.filter(UserNotebook.jlpt_level == jlpt_level)

    counts = {
        "all": query.count(),
        "new": query.filter(UserNotebook.is_memorized.is_(False)).count(),
        "learning": query.filter(UserNotebook.is_memorized.is_(False)).count(),
        "mastered": query.filter(UserNotebook.is_memorized.is_(True)).count(),
        "hard": query.filter(UserNotebook.is_hard.is_(True)).count(),
    }

    if status_filter == "mastered":
        query = query.filter(UserNotebook.is_memorized.is_(True))
    elif status_filter in {"new", "learning"}:
        query = query.filter(UserNotebook.is_memorized.is_(False))
    elif status_filter == "hard":
        query = query.filter(UserNotebook.is_hard.is_(True))

    sort_column = {
        "created_at": UserNotebook.created_at,
        "level": UserNotebook.jlpt_level,
        "memorized": UserNotebook.is_memorized,
        "hard": UserNotebook.is_hard,
    }.get(sort_by, UserNotebook.created_at)
    ordering = desc(sort_column) if sort_order == "desc" else asc(sort_column)

    total = query.count()
    offset = (page - 1) * page_size

    items = (
        query.order_by(ordering, UserNotebook.id)
        .offset(offset)
        .limit(page_size)
        .all()
    )

    entries = []
    for item in items:
        entry = NotebookEntryOut.model_validate(item)
        if hide_meaning:
            entry.vocab_meaning = None
        entries.append(entry)

    return NotebookListResponse(
        items=entries,
        total=total,
        page=page,
        page_size=page_size,
        counts=counts,
    )


def delete_from_notebook(
    db: Session,
    user_id: uuid.UUID,
    entry_id: uuid.UUID
) -> bool:
    """
    Xóa 1 từ khỏi sổ tay.
    Xác nhận entry thuộc đúng user_id đang gọi. Trả về False nếu không tìm thấy/không đúng chủ.
    """
    entry = (
        db.query(UserNotebook)
        .filter_by(id=entry_id, user_id=user_id)
        .first()
    )
    if not entry:
        return False

    db.delete(entry)
    db.commit()
    return True


def toggle_memorized(
    db: Session,
    user_id: uuid.UUID,
    entry_id: uuid.UUID
) -> Optional[NotebookEntryOut]:
    """
    Đánh dấu đã thuộc / chưa thuộc cho 1 từ trong sổ tay.
    """
    entry = (
        db.query(UserNotebook)
        .filter_by(id=entry_id, user_id=user_id)
        .first()
    )
    if not entry:
        return None

    entry.is_memorized = not entry.is_memorized
    db.commit()
    db.refresh(entry)
    return NotebookEntryOut.model_validate(entry)


def toggle_hard(
    db: Session,
    user_id: uuid.UUID,
    entry_id: uuid.UUID,
) -> Optional[NotebookEntryOut]:
    entry = (
        db.query(UserNotebook)
        .filter_by(id=entry_id, user_id=user_id)
        .first()
    )
    if not entry:
        return None

    entry.is_hard = not entry.is_hard
    db.commit()
    db.refresh(entry)
    return NotebookEntryOut.model_validate(entry)


def check_in_notebook(db: Session, user_id: uuid.UUID, word: str) -> bool:
    """
    Kiểm tra xem từ vựng đã có trong sổ tay của user hay chưa.
    """
    entry = (
        db.query(UserNotebook)
        .filter_by(user_id=user_id, vocab_word=word)
        .first()
    )
    return entry is not None


def record_review(
    db: Session,
    user_id: uuid.UUID,
    entry_id: uuid.UUID,
    task_date,
) -> Optional[NotebookEntryOut]:
    entry = db.query(UserNotebook).filter_by(id=entry_id, user_id=user_id).first()
    if not entry:
        return None
    record_daily_task(db, user_id, "review", amount=1, target=5, task_date=task_date)
    db.commit()
    db.refresh(entry)
    return NotebookEntryOut.model_validate(entry)


