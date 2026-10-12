from datetime import date, datetime, timedelta

from fastapi import APIRouter, Depends
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.api.auth import get_current_user
from app.core.database import get_db
from app.models.database import ExamSubmission, User, UserAttempt, UserWeaknessTracking


router = APIRouter(prefix="/api/user", tags=["user dashboard"])
JLPT_TARGET_DATE = date(2026, 12, 6)


class DailyDashboardOut(BaseModel):
    display_name: str
    exam_label: str
    exam_date: str
    days_remaining: int
    streak_count: int
    mission_total: int
    mission_completed: int
    recent_days: list[bool]


class DailyTaskOut(BaseModel):
    task_id: str
    name: str
    target: int
    current: int
    is_done: bool
    route: str


class WeakPointOut(BaseModel):
    item_id: str
    item_type: str
    label: str
    incorrect_count: int


def _today() -> date:
    return datetime.now().date()


def _activity_dates(db: Session, user_id) -> set[date]:
    dates = {item.submitted_at.date() for item in db.query(ExamSubmission).filter(ExamSubmission.user_id == user_id).all() if item.submitted_at}
    dates.update(item.submitted_at.date() for item in db.query(UserAttempt).filter(UserAttempt.user_id == user_id).all() if item.submitted_at)
    return dates


def _streak(activity_dates: set[date]) -> int:
    cursor = _today()
    if cursor not in activity_dates:
        cursor -= timedelta(days=1)
    count = 0
    while cursor in activity_dates:
        count += 1
        cursor -= timedelta(days=1)
    return count


def _tasks(db: Session, user_id) -> list[DailyTaskOut]:
    today = _today()
    submissions_today = db.query(ExamSubmission).filter(ExamSubmission.user_id == user_id).all()
    attempts = sum(
        1
        for item in submissions_today
        if item.submitted_at
        and item.submitted_at.date() == today
        and item.exam_type in {"grammar", "vocab"}
    )
    submissions = sum(1 for item in submissions_today if item.submitted_at and item.submitted_at.date() == today)
    return [
        DailyTaskOut(task_id="practice", name="Làm một bài luyện ngắn", target=1, current=min(attempts, 1), is_done=attempts >= 1, route="/practice"),
        DailyTaskOut(task_id="review", name="Ôn lại từ trong sổ tay", target=5, current=min(submissions * 5, 5), is_done=submissions >= 1, route="/notebook"),
        DailyTaskOut(task_id="reading", name="Đọc một đoạn tiếng Nhật", target=1, current=min(submissions, 1), is_done=submissions >= 1, route="/reading"),
    ]


@router.get("/daily-dashboard", response_model=DailyDashboardOut)
def daily_dashboard(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    tasks = _tasks(db, current_user.id)
    activity_dates = _activity_dates(db, current_user.id)
    today = _today()
    return DailyDashboardOut(
        display_name=current_user.full_name or current_user.email.split("@")[0],
        exam_label="JLPT 12/2026",
        exam_date=JLPT_TARGET_DATE.isoformat(),
        days_remaining=max((JLPT_TARGET_DATE - _today()).days, 0),
        streak_count=_streak(_activity_dates(db, current_user.id)),
        mission_total=len(tasks),
        mission_completed=sum(task.is_done for task in tasks),
        recent_days=[today - timedelta(days=offset) in activity_dates for offset in range(6, -1, -1)],
    )


@router.get("/daily-tasks", response_model=list[DailyTaskOut])
def daily_tasks(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    return _tasks(db, current_user.id)


@router.get("/weak-points", response_model=list[WeakPointOut])
def weak_points(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    rows = (
        db.query(UserWeaknessTracking)
        .filter(UserWeaknessTracking.user_id == current_user.id)
        .order_by(UserWeaknessTracking.incorrect_count.desc())
        .limit(6)
        .all()
    )
    labels = {"GRAMMAR": "Mẫu ngữ pháp", "VOCAB": "Từ vựng", "KANJI": "Hán tự"}
    return [
        WeakPointOut(
            item_id=str(row.item_id),
            item_type=row.item_type,
            label=f"{labels.get(row.item_type, row.item_type)} cần ôn",
            incorrect_count=row.incorrect_count or 0,
        )
        for row in rows
    ]
