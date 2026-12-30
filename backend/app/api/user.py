from datetime import date, datetime, time, timedelta, timezone

from fastapi import APIRouter, Depends
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.api.auth import get_current_user
from app.core.database import get_db
from app.models.database import DailyTaskProgress, ExamSubmission, User, UserAttempt, UserWeaknessTracking
from app.services.jlpt_calendar import next_jlpt_exam_date


router = APIRouter(prefix="/api/user", tags=["user dashboard"])
LOCAL_TZ = timezone(timedelta(hours=7))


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
    attempt_count: int
    correct_count: int


def _today() -> date:
    return datetime.now(LOCAL_TZ).date()


def _utc_naive_bounds(day: date) -> tuple[datetime, datetime]:
    start = datetime.combine(day, time.min, tzinfo=LOCAL_TZ).astimezone(timezone.utc).replace(tzinfo=None)
    end = datetime.combine(day + timedelta(days=1), time.min, tzinfo=LOCAL_TZ).astimezone(timezone.utc).replace(tzinfo=None)
    return start, end


def _local_date(value: datetime) -> date:
    if value.tzinfo is None:
        value = value.replace(tzinfo=timezone.utc)
    return value.astimezone(LOCAL_TZ).date()


def _activity_bounds(today: date | None = None) -> tuple[datetime, datetime]:
    current_day = today or _today()
    start, _ = _utc_naive_bounds(current_day - timedelta(days=400))
    _, end = _utc_naive_bounds(current_day)
    return start, end


def _streak(activity_dates: set[date], today: date | None = None) -> int:
    cursor = today or _today()
    if cursor not in activity_dates:
        cursor -= timedelta(days=1)
    count = 0
    while cursor in activity_dates:
        count += 1
        cursor -= timedelta(days=1)
    return count


TASK_META = {
    "practice": ("Làm một bài luyện ngắn", 1, "/practice"),
    "review": ("Ôn lại từ trong sổ tay", 5, "/notebook"),
    "reading": ("Đọc một đoạn tiếng Nhật", 1, "/reading"),
}


def _completed_task_dates(db: Session, user_id, days: int | None = 400) -> set[date]:
    today = _today()
    first_day = today - timedelta(days=days) if days is not None else date.min
    rows = (
        db.query(DailyTaskProgress)
        .filter(
            DailyTaskProgress.user_id == user_id,
            DailyTaskProgress.task_date >= first_day,
            DailyTaskProgress.task_date <= today,
        )
        .all()
    )
    progress_by_date: dict[date, dict[str, int]] = {}
    for row in rows:
        progress_by_date.setdefault(row.task_date, {})[row.task_id] = row.current
    return {
        task_date
        for task_date, progress in progress_by_date.items()
        if all(progress.get(task_id, 0) >= target for task_id, (_, target, _) in TASK_META.items())
    }


def _activity_dates(db: Session, user_id) -> set[date]:
    return _completed_task_dates(db, user_id)


def _tasks(db: Session, user_id) -> list[DailyTaskOut]:
    rows = {
        row.task_id: row
        for row in db.query(DailyTaskProgress)
        .filter(DailyTaskProgress.user_id == user_id, DailyTaskProgress.task_date == _today())
        .all()
    }
    return [
        DailyTaskOut(
            task_id=task_id,
            name=name,
            target=target,
            current=min(rows[task_id].current, target) if task_id in rows else 0,
            is_done=task_id in rows and rows[task_id].current >= target,
            route=route,
        )
        for task_id, (name, target, route) in TASK_META.items()
    ]


@router.get("/daily-dashboard", response_model=DailyDashboardOut)
def daily_dashboard(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    tasks = _tasks(db, current_user.id)
    activity_dates = _activity_dates(db, current_user.id)
    today = _today()
    exam_date = next_jlpt_exam_date(today, current_user.target_exam_date)
    return DailyDashboardOut(
        display_name=current_user.full_name or current_user.email.split("@")[0],
        exam_label=f"JLPT {exam_date.month:02}/{exam_date.year}",
        exam_date=exam_date.isoformat(),
        days_remaining=max((exam_date - today).days, 0),
        streak_count=_streak(activity_dates, today),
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
        .filter(
            UserWeaknessTracking.user_id == current_user.id,
            UserWeaknessTracking.attempt_count > 0,
            UserWeaknessTracking.correct_count * 2 < UserWeaknessTracking.attempt_count,
        )
        .order_by(UserWeaknessTracking.incorrect_count.desc())
        .limit(6)
        .all()
    )
    labels = {"GRAMMAR": "Mẫu ngữ pháp", "VOCAB": "Từ vựng", "KANJI": "Hán tự", "READING": "Đọc hiểu"}
    return [
        WeakPointOut(
            item_id=str(row.item_id),
            item_type=row.item_type,
            label=row.item_label or f"{labels.get(row.item_type, row.item_type)} cần ôn",
            incorrect_count=row.incorrect_count or 0,
            attempt_count=row.attempt_count or 0,
            correct_count=row.correct_count or 0,
        )
        for row in rows
    ]
