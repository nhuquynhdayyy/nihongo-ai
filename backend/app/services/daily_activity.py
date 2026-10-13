from datetime import date, datetime
import uuid

from sqlalchemy.orm import Session

from app.models.database import DailyTaskProgress


def record_daily_task(
    db: Session,
    user_id: uuid.UUID,
    task_id: str,
    amount: int = 1,
    task_date: date | None = None,
    target: int = 1,
) -> DailyTaskProgress:
    task_date = task_date or date.today()
    progress = (
        db.query(DailyTaskProgress)
        .filter_by(user_id=user_id, task_date=task_date, task_id=task_id)
        .first()
    )
    if progress is None:
        progress = DailyTaskProgress(
            id=uuid.uuid4(), user_id=user_id, task_date=task_date,
            task_id=task_id, current=0, target=target,
        )
        db.add(progress)
    progress.current = min(progress.current + amount, target)
    progress.updated_at = datetime.utcnow()
    return progress
