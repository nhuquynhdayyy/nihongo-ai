from datetime import datetime, timedelta, timezone
from typing import Optional
from uuid import UUID
from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy.orm import Session

from app.api.auth import get_current_user
from app.core.database import get_db
from app.models.database import User, UserNotebook
from app.schemas.notebook import NotebookAddRequest, NotebookEntryOut, NotebookListResponse
from app.services.notebook_service import (
    add_to_notebook,
    check_in_notebook,
    delete_from_notebook,
    get_notebook,
    toggle_hard,
    toggle_memorized,
    record_review,
)

router = APIRouter(prefix="/api/notebook", tags=["notebook"])
LOCAL_TZ = timezone(timedelta(hours=7))


@router.post("/add", response_model=NotebookEntryOut)
def add_vocab(
    request: NotebookAddRequest,
    response: Response,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    try:
        entry, created = add_to_notebook(db, current_user.id, request)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc
    if created:
        response.status_code = status.HTTP_201_CREATED
    else:
        response.status_code = status.HTTP_200_OK
    return entry


@router.get("", response_model=NotebookListResponse)
@router.get("/", response_model=NotebookListResponse)
def list_notebook(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    jlpt_level: Optional[str] = Query(default=None, pattern=r"^N[1-5]$"),
    status_filter: str = Query(default="all", alias="status", pattern=r"^(all|new|learning|mastered|hard)$"),
    sort_by: str = Query(default="created_at", pattern=r"^(created_at|level|memorized|hard)$"),
    sort_order: str = Query(default="desc", pattern=r"^(asc|desc)$"),
    hide_meaning: bool = Query(default=False),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return get_notebook(
        db=db,
        user_id=current_user.id,
        page=page,
        page_size=page_size,
        jlpt_level=jlpt_level,
        status_filter=status_filter,
        sort_by=sort_by,
        sort_order=sort_order,
        hide_meaning=hide_meaning,
    )


@router.get("/check")
def check_vocab_in_notebook(
    word: str = Query(..., min_length=1),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    is_added = check_in_notebook(db, current_user.id, word)
    return {"is_added": is_added}


@router.delete("/by-word", status_code=status.HTTP_204_NO_CONTENT)
def delete_vocab_by_word(
    word: str = Query(..., min_length=1),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    entry = (
        db.query(UserNotebook)
        .filter_by(user_id=current_user.id, vocab_word=word)
        .first()
    )
    if entry:
        db.delete(entry)
        db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.patch("/{entry_id}/toggle-memorized", response_model=NotebookEntryOut)
def toggle_memorized_status(
    entry_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    updated = toggle_memorized(db, current_user.id, entry_id)
    if not updated:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Không tìm thấy mục trong sổ tay hoặc không có quyền sửa.",
        )
    return updated


@router.patch("/{entry_id}/toggle-hard", response_model=NotebookEntryOut)
def toggle_hard_status(
    entry_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    updated = toggle_hard(db, current_user.id, entry_id)
    if not updated:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Không tìm thấy mục trong sổ tay hoặc không có quyền sửa.",
        )
    return updated


@router.post("/{entry_id}/review", response_model=NotebookEntryOut)
def review_vocab(
    entry_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    reviewed_at = datetime.now(timezone.utc).astimezone(LOCAL_TZ).date()
    updated = record_review(db, current_user.id, entry_id, reviewed_at)
    if not updated:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Không tìm thấy từ để ôn.")
    return updated


@router.delete("/{entry_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_vocab(
    entry_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    success = delete_from_notebook(db, current_user.id, entry_id)
    if not success:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Không tìm thấy mục trong sổ tay hoặc không có quyền xóa.",
        )
    return Response(status_code=status.HTTP_204_NO_CONTENT)
