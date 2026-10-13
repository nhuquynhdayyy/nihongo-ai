from datetime import date, datetime, timedelta

from fastapi import APIRouter, Depends, Query
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.api.auth import get_current_user
from app.api.user import _completed_task_dates
from app.core.database import get_db
from app.models.database import ExamSubmission, User, UserAttempt, UserNotebook, UserWeaknessTracking
from app.services.skill_analysis_service import analyze_skill_scores


router = APIRouter(tags=["progress"])
JLPT_TARGET_DATE = date(2026, 12, 6)


class SkillBreakdownItem(BaseModel):
    id: str
    label: str
    value: int
    color: str


class SkillAnalysisOut(BaseModel):
    skills: list[SkillBreakdownItem]
    summary: str
    focus_skill: str
    advice: str
    ai_available: bool
    total_submissions: int


class RoadmapItem(BaseModel):
    id: str
    title: str
    description: str
    status: str
    week_start: int
    week_end: int


class ActivityDay(BaseModel):
    date: str
    count: int
    level: int


class BadgeOut(BaseModel):
    id: str
    name: str
    kanji: str
    unlocked: bool


def _today() -> date:
    return datetime.now().date()


def _score(values: list[float]) -> int:
    return round(sum(values) / len(values)) if values else 0


def _skill_items(db: Session, user_id) -> tuple[list[SkillBreakdownItem], int]:
    submissions = db.query(ExamSubmission).filter(ExamSubmission.user_id == user_id).all()
    by_type = {
        exam_type: _score([float(item.score) for item in submissions if item.exam_type == exam_type])
        for exam_type in ("vocab", "grammar", "reading")
    }
    kanji_errors = sum(
        item.incorrect_count or 0
        for item in db.query(UserWeaknessTracking)
        .filter(UserWeaknessTracking.user_id == user_id, UserWeaknessTracking.item_type == "KANJI")
        .all()
    )
    kanji_score = max(0, 100 - min(100, kanji_errors * 10)) if kanji_errors else 0
    return [
        SkillBreakdownItem(id="vocab", label="Từ vựng", value=by_type["vocab"], color="green"),
        SkillBreakdownItem(id="kanji", label="Hán tự", value=kanji_score, color="yellow"),
        SkillBreakdownItem(id="grammar", label="Ngữ pháp", value=by_type["grammar"], color="pink"),
        SkillBreakdownItem(id="reading", label="Đọc hiểu", value=by_type["reading"], color="blue"),
        SkillBreakdownItem(id="listening", label="Nghe", value=0, color="gray"),
    ], len(submissions)


def _activity_dates(db: Session, user_id) -> set[date]:
    return _completed_task_dates(db, user_id)


def _streak(activity_dates: set[date]) -> int:
    cursor = _today()
    if cursor not in activity_dates:
        cursor -= timedelta(days=1)
    count = 0
    while cursor in activity_dates:
        count += 1
        cursor -= timedelta(days=1)
    return count


@router.get("/api/progress/skill-breakdown", response_model=list[SkillBreakdownItem])
def skill_breakdown(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    skills, _ = _skill_items(db, current_user.id)
    return skills

    # Legacy implementation kept below for reference during migration.
    submissions = db.query(ExamSubmission).filter(ExamSubmission.user_id == current_user.id).all()
    by_type = {
        exam_type: _score([float(item.score) for item in submissions if item.exam_type == exam_type])
        for exam_type in ("vocab", "grammar", "reading")
    }
    kanji_errors = sum(
        item.incorrect_count or 0
        for item in db.query(UserWeaknessTracking)
        .filter(UserWeaknessTracking.user_id == current_user.id, UserWeaknessTracking.item_type == "KANJI")
        .all()
    )
    kanji_score = max(0, 100 - min(100, kanji_errors * 10)) if kanji_errors else 0
    return [
        SkillBreakdownItem(id="vocab", label="Từ vựng", value=by_type["vocab"], color="green"),
        SkillBreakdownItem(id="kanji", label="Hán tự", value=kanji_score, color="yellow"),
        SkillBreakdownItem(id="grammar", label="Ngữ pháp", value=by_type["grammar"], color="pink"),
        SkillBreakdownItem(id="reading", label="Đọc hiểu", value=by_type["reading"], color="blue"),
        SkillBreakdownItem(id="listening", label="Nghe", value=0, color="gray"),
    ]


@router.get("/api/progress/skill-analysis", response_model=SkillAnalysisOut)
async def skill_analysis(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    skills, total_submissions = _skill_items(db, current_user.id)
    analysis = await analyze_skill_scores(
        [skill.model_dump() for skill in skills],
        total_submissions,
    )
    return SkillAnalysisOut(skills=skills, total_submissions=total_submissions, **analysis)


@router.get("/api/progress/roadmap", response_model=list[RoadmapItem])
def roadmap(current_user: User = Depends(get_current_user)):
    today = _today()
    start = (current_user.created_at or datetime.now()).date()
    current_week = max(1, min(10, ((today - start).days // 7) + 1))
    milestones = [
        ("foundation", "Tuần 1 - 3 · Nền tảng", "300 từ và 40 Hán tự N2", 1, 3),
        ("grammar", "Tuần 4 - 6 · Ngữ pháp trọng tâm", "30 mẫu câu hay nhầm", 4, 6),
        ("reading", "Tuần 7 - 9 · Đọc hiểu", "Bài dài, tốc độ và tìm ý chính", 7, 9),
        ("mock-test", "Tuần 10 · Thi thử toàn phần", "Bấm giờ như thi thật", 10, 10),
    ]
    return [
        RoadmapItem(
            id=item_id,
            title=title,
            description=description,
            status="completed" if current_week > week_end else "current" if current_week >= week_start else "upcoming",
            week_start=week_start,
            week_end=week_end,
        )
        for item_id, title, description, week_start, week_end in milestones
    ]


@router.get("/api/user/activity-matrix", response_model=list[ActivityDay])
def activity_matrix(
    weeks: int = Query(default=15, ge=1, le=52),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    today = _today()
    first_day = today - timedelta(days=weeks * 7 - 1)
    counts: dict[date, int] = {}
    for item in db.query(ExamSubmission).filter(ExamSubmission.user_id == current_user.id).all():
        if item.submitted_at:
            day = item.submitted_at.date()
            if first_day <= day <= today:
                counts[day] = counts.get(day, 0) + max(item.total_questions, 1)
    for item in db.query(UserAttempt).filter(UserAttempt.user_id == current_user.id).all():
        if item.submitted_at:
            day = item.submitted_at.date()
            if first_day <= day <= today:
                counts[day] = counts.get(day, 0) + 1
    return [
        ActivityDay(date=(first_day + timedelta(days=offset)).isoformat(), count=counts.get(first_day + timedelta(days=offset), 0), level=min(4, (counts.get(first_day + timedelta(days=offset), 0) + 2) // 3))
        for offset in range(weeks * 7)
    ]


@router.get("/api/user/badges", response_model=list[BadgeOut])
def badges(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    submissions = db.query(ExamSubmission).filter(ExamSubmission.user_id == current_user.id).all()
    streak = _streak(_activity_dates(db, current_user.id))
    notebook_count = db.query(UserNotebook).filter(UserNotebook.user_id == current_user.id).count()
    return [
        BadgeOut(id="streak_5", name="Chuỗi 5 ngày", kanji="火", unlocked=streak >= 5),
        BadgeOut(id="saved_100", name="100 từ đã lưu", kanji="百", unlocked=notebook_count >= 100),
        BadgeOut(id="first_test", name="Thi thử đầu tiên", kanji="試", unlocked=bool(submissions)),
        BadgeOut(id="streak_7", name="Chuỗi 7 ngày", kanji="週", unlocked=streak >= 7),
        BadgeOut(id="perfect_score", name="Điểm tuyệt đối", kanji="満", unlocked=any(float(item.score) >= 100 for item in submissions)),
    ]
