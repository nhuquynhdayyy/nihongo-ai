import uuid

from sqlalchemy.orm import Session

from app.models.database import UserWeaknessTracking


def record_item_result(
    db: Session,
    user_id: uuid.UUID,
    item_type: str,
    item_id: uuid.UUID,
    item_label: str,
    is_correct: bool,
) -> UserWeaknessTracking:
    row = (
        db.query(UserWeaknessTracking)
        .filter_by(user_id=user_id, item_type=item_type, item_id=item_id)
        .first()
    )
    if row is None:
        row = UserWeaknessTracking(
            id=uuid.uuid4(), user_id=user_id, item_type=item_type,
            item_id=item_id, item_label=item_label, attempt_count=0,
            correct_count=0, incorrect_count=0,
        )
        db.add(row)
    row.item_label = item_label or row.item_label
    row.attempt_count += 1
    if is_correct:
        row.correct_count += 1
    else:
        row.incorrect_count += 1
    return row
