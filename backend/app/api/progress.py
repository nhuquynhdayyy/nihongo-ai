from datetime import date, datetime, time, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel
from sqlalchemy import Date as SQLDate, case, cast, exists, func, text
from sqlalchemy.orm import Session

from app.api.auth import get_current_user
from app.api.user import _completed_task_dates
from app.core.database import get_db
from app.models.database import ExamSubmission, User, UserAttempt, UserGameScore, UserNotebook, UserWeaknessTracking
from app.services.jlpt_calendar import next_jlpt_exam_date
from app.services.skill_analysis_service import analyze_skill_scores


router = APIRouter(tags=["progress"])
LOCAL_TZ = timezone(timedelta(hours=7))


class SkillBreakdownItem(BaseModel):
    id: str
    label: str
    value: int | None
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
    description: str
    current: int
    target: int
    unit: str


class GameScoreIn(BaseModel):
    score: int


class GameScoreOut(BaseModel):
    game_id: str
    best_score: int


def _today() -> date:
    return datetime.now(LOCAL_TZ).date()


def _local_date(value: datetime) -> date:
    if value.tzinfo is None:
        value = value.replace(tzinfo=timezone.utc)
    return value.astimezone(LOCAL_TZ).date()


def _skill_items(db: Session, user_id) -> tuple[list[SkillBreakdownItem], int]:
    score_rows = (
        db.query(ExamSubmission.exam_type, func.avg(ExamSubmission.score))
        .filter(ExamSubmission.user_id == user_id)
        .group_by(ExamSubmission.exam_type)
        .all()
    )
    scores = {exam_type: round(float(average)) for exam_type, average in score_rows}
    total_submissions = int(
        db.query(func.count(ExamSubmission.id))
        .filter(ExamSubmission.user_id == user_id)
        .scalar()
        or 0
    )
    correct_count, attempt_count = (
        db.query(
            func.coalesce(func.sum(UserWeaknessTracking.correct_count), 0),
            func.coalesce(func.sum(UserWeaknessTracking.attempt_count), 0),
        )
        .filter(
            UserWeaknessTracking.user_id == user_id,
            UserWeaknessTracking.item_type == "KANJI",
        )
        .one()
    )
    kanji_score = round(int(correct_count) * 100 / int(attempt_count)) if attempt_count else None
    return [
        SkillBreakdownItem(id="vocab", label="Từ vựng", value=scores.get("vocab"), color="green"),
        SkillBreakdownItem(id="kanji", label="Hán tự", value=kanji_score, color="yellow"),
        SkillBreakdownItem(id="grammar", label="Ngữ pháp", value=scores.get("grammar"), color="pink"),
        SkillBreakdownItem(id="reading", label="Đọc hiểu", value=scores.get("reading"), color="blue"),
        SkillBreakdownItem(id="listening", label="Nghe", value=None, color="gray"),
    ], total_submissions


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
    start = current_user.study_plan_started_at or (current_user.created_at or datetime.now()).date()
    target_level = current_user.target_level or "N3"
    target_exam_date = next_jlpt_exam_date(today, current_user.target_exam_date)
    remaining_days = (target_exam_date - today).days
    elapsed_days = max((today - start).days, 0)
    current_week = elapsed_days // 7 + 1
    milestones = [
        ("foundation", "Tuần 1 - 3 · Nền tảng", f"300 từ và 40 Hán tự {target_level}", 1, 3),
        ("grammar", "Tuần 4 - 6 · Ngữ pháp trọng tâm", "30 mẫu câu hay nhầm", 4, 6),
        ("reading", "Tuần 7 - 9 · Đọc hiểu", "Bài dài, tốc độ và tìm ý chính", 7, 9),
        ("mock-test", "Tuần 10 · Thi thử toàn phần", "Bấm giờ như thi thật", 10, 10),
    ]
    return [
        RoadmapItem(
            id=item_id,
            title=title,
            description=description,
            status=(
                "expired" if remaining_days < 0
                else "completed" if current_week > week_end
                else "current" if current_week >= week_start
                else "upcoming"
            ),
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
    first_day = today - timedelta(days=today.weekday(), weeks=weeks - 1)
    utc_start = datetime.combine(first_day, time.min) - timedelta(hours=7)
    utc_end = datetime.combine(today + timedelta(days=1), time.min) - timedelta(hours=7)
    local_day_submission = cast(
        ExamSubmission.submitted_at + text("interval '7 hours'"),
        SQLDate,
    ).label("day")
    submission_rows = (
        db.query(
            local_day_submission,
            func.sum(case((ExamSubmission.total_questions > 0, ExamSubmission.total_questions), else_=1)),
        )
        .filter(
            ExamSubmission.user_id == current_user.id,
            ExamSubmission.submitted_at >= utc_start,
            ExamSubmission.submitted_at < utc_end,
        )
        .group_by(local_day_submission)
        .all()
    )
    counts = {day: int(total or 0) for day, total in submission_rows}

    submitted_exam = exists().where(
        ExamSubmission.user_id == current_user.id,
        ExamSubmission.exam_id == UserAttempt.exam_id,
    )
    local_day_attempt = cast(
        UserAttempt.submitted_at + text("interval '7 hours'"),
        SQLDate,
    ).label("day")
    attempt_rows = (
        db.query(local_day_attempt, func.count(UserAttempt.id))
        .filter(
            UserAttempt.user_id == current_user.id,
            UserAttempt.submitted_at >= utc_start,
            UserAttempt.submitted_at < utc_end,
            ~submitted_exam,
        )
        .group_by(local_day_attempt)
        .all()
    )
    for day, total in attempt_rows:
        counts[day] = counts.get(day, 0) + int(total or 0)

    total_days = weeks * 7
    return [
        ActivityDay(
            date=(first_day + timedelta(days=offset)).isoformat(),
            count=counts.get(first_day + timedelta(days=offset), 0),
            level=min(4, (counts.get(first_day + timedelta(days=offset), 0) + 2) // 3),
        )
        for offset in range(total_days)
    ]


@router.get("/api/user/badges", response_model=list[BadgeOut])
def badges(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    submissions = db.query(ExamSubmission).filter(ExamSubmission.user_id == current_user.id).all()
    streak = _streak(_activity_dates(db, current_user.id))
    notebook_count = db.query(UserNotebook).filter(UserNotebook.user_id == current_user.id).count()
    best_reaction_score = int(
        db.query(func.max(UserGameScore.best_score))
        .filter(UserGameScore.user_id == current_user.id, UserGameScore.game_id == "reaction")
        .scalar()
        or 0
    )
    perfect_score = max((float(item.score) for item in submissions), default=0)

    def badge(
        badge_id: str,
        name: str,
        kanji: str,
        description: str,
        current: int,
        target: int,
        unit: str,
    ) -> BadgeOut:
        current = max(0, min(current, target))
        return BadgeOut(
            id=badge_id,
            name=name,
            kanji=kanji,
            unlocked=current >= target,
            description=description,
            current=current,
            target=target,
            unit=unit,
        )

    return [
        badge("streak_5", "Chuỗi 5 ngày", "火", "Học 5 ngày liên tiếp", streak, 5, "ngày"),
        badge("saved_100", "100 từ đã lưu", "百", "Lưu 100 từ vào sổ", notebook_count, 100, "từ"),
        badge("first_test", "Thi thử đầu tiên", "試", "Hoàn thành 1 bài thi thử", int(bool(submissions)), 1, "bài"),
        badge("streak_7", "Chuỗi 7 ngày", "週", "Học 7 ngày liên tiếp", streak, 7, "ngày"),
        badge("perfect_score", "Điểm tuyệt đối", "満", "Đạt điểm tuyệt đối", int(perfect_score), 100, "điểm"),
        badge("seed_first", "Hạt giống đầu tiên", "種", "Lưu 10 từ vào sổ", notebook_count, 10, "từ"),
        badge("fuji_peak", "Đỉnh Phú Sĩ", "山", "Học 30 ngày liên tiếp", streak, 30, "ngày"),
        badge("torii_gate", "Cổng torii", "鳥", "Lưu 500 từ vào sổ", notebook_count, 500, "từ"),
        badge("quick_reaction", "Phản xạ nhanh", "速", "Đạt 100 điểm ở game phản xạ", best_reaction_score, 100, "điểm"),
    ]


@router.post("/api/user/game-scores/{game_id}", response_model=GameScoreOut)
def save_game_score(
    game_id: str,
    payload: GameScoreIn,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if game_id != "reaction":
        raise HTTPException(status_code=404, detail="Không tìm thấy game.")
    if payload.score < 0:
        raise HTTPException(status_code=422, detail="Điểm không hợp lệ.")

    row = (
        db.query(UserGameScore)
        .filter(UserGameScore.user_id == current_user.id, UserGameScore.game_id == game_id)
        .first()
    )
    if row is None:
        row = UserGameScore(user_id=current_user.id, game_id=game_id, best_score=payload.score)
        db.add(row)
    elif payload.score > row.best_score:
        row.best_score = payload.score

    db.commit()
    db.refresh(row)
    return GameScoreOut(game_id=row.game_id, best_score=row.best_score)
