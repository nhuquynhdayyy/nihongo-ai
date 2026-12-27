from datetime import date, timedelta


def _first_sunday(year: int, month: int) -> date:
    first_day = date(year, month, 1)
    days_until_sunday = (6 - first_day.weekday()) % 7
    return first_day + timedelta(days=days_until_sunday)


def next_jlpt_exam_date(today: date, configured_date: date | None = None) -> date:
    """Return the configured future exam date or the next usual JLPT sitting.

    The usual July and December sittings are modeled as the first Sunday of
    each month. A confirmed user-specific date takes precedence while current.
    """
    if configured_date is not None and configured_date >= today:
        return configured_date

    candidates = [
        _first_sunday(year, month)
        for year in range(today.year, today.year + 3)
        for month in (7, 12)
    ]
    return min(candidate for candidate in candidates if candidate >= today)
