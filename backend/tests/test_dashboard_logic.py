from datetime import date, timedelta
from types import SimpleNamespace
from uuid import uuid4

from app.api.user import _activity_bounds, _activity_dates, _streak, _tasks, weak_points
from app.models.database import DailyTaskProgress
from app.services.daily_activity import record_daily_task


class FakeQuery:
    def __init__(self, rows):
        self.rows = rows

    def filter(self, *_expressions):
        return self

    def filter_by(self, **_values):
        return self

    def order_by(self, *_expressions):
        return self

    def limit(self, *_values):
        return self

    def first(self):
        return self.rows[0] if self.rows else None

    def all(self):
        return self.rows


class FakeDb:
    def __init__(self, rows=None):
        self.rows = rows or []

    def query(self, _model):
        return FakeQuery(self.rows)

    def add(self, row):
        self.rows.append(row)


def test_streak_allows_today_or_previous_day_but_stops_at_gap():
    today = date(2026, 10, 13)
    assert _streak({today, today - timedelta(days=1)}, today) == 2
    assert _streak({today - timedelta(days=1), today - timedelta(days=2), today - timedelta(days=4)}, today) == 2


def test_activity_bounds_cover_today_and_previous_400_days():
    today = date(2026, 10, 13)
    start, end = _activity_bounds(today)
    assert start < end
    assert start.date() == date(2025, 9, 7)
    assert end.date() == date(2026, 10, 13)


def test_streak_activity_requires_all_daily_tasks():
    user_id = uuid4()
    complete_day = date(2026, 10, 13)
    incomplete_day = date(2026, 10, 12)
    rows = [
        SimpleNamespace(user_id=user_id, task_date=complete_day, task_id="practice", current=1),
        SimpleNamespace(user_id=user_id, task_date=complete_day, task_id="review", current=5),
        SimpleNamespace(user_id=user_id, task_date=complete_day, task_id="reading", current=1),
        SimpleNamespace(user_id=user_id, task_date=incomplete_day, task_id="practice", current=1),
        SimpleNamespace(user_id=user_id, task_date=incomplete_day, task_id="review", current=5),
    ]
    assert _activity_dates(FakeDb(rows), user_id) == {complete_day}
    assert _streak(_activity_dates(FakeDb(rows), user_id), complete_day) == 1


def test_daily_tasks_are_independent_and_use_progress_rows():
    user_id = uuid4()
    rows = [
        SimpleNamespace(task_id="practice", current=1),
        SimpleNamespace(task_id="review", current=3),
    ]
    tasks = _tasks(FakeDb(rows), user_id)
    by_id = {task.task_id: task for task in tasks}
    assert by_id["practice"].is_done is True
    assert by_id["review"].current == 3
    assert by_id["review"].is_done is False
    assert by_id["reading"].current == 0
    assert by_id["reading"].is_done is False


def test_weak_points_only_returns_items_below_fifty_percent_with_specific_label():
    row = SimpleNamespace(
        item_id=uuid4(), item_type="GRAMMAR", item_label="〜ものの",
        incorrect_count=3, attempt_count=4, correct_count=1,
    )
    result = weak_points(FakeDb([row]), SimpleNamespace(id=uuid4()))
    assert len(result) == 1
    assert result[0].label == "〜ものの"
    assert result[0].attempt_count == 4


def test_record_daily_task_accumulates_and_caps_at_target():
    db = FakeDb()
    user_id = uuid4()
    task_day = date(2026, 10, 13)
    record_daily_task(db, user_id, "review", amount=3, task_date=task_day, target=5)
    record_daily_task(db, user_id, "review", amount=4, task_date=task_day, target=5)
    progress = [row for row in db.rows if isinstance(row, DailyTaskProgress)][0]
    assert progress.current == 5
