"""add dashboard activity and weakness metrics

Revision ID: d5e6f7a8b9c0
Revises: c4f1d2e3a4b5
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql


revision: str = "d5e6f7a8b9c0"
down_revision: Union[str, None] = "c4f1d2e3a4b5"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column("user_weakness_tracking", sa.Column("item_label", sa.Text(), nullable=True))
    op.add_column("user_weakness_tracking", sa.Column("attempt_count", sa.Integer(), nullable=False, server_default="0"))
    op.add_column("user_weakness_tracking", sa.Column("correct_count", sa.Integer(), nullable=False, server_default="0"))
    op.create_unique_constraint(
        "uq_user_weakness_item", "user_weakness_tracking", ["user_id", "item_type", "item_id"]
    )
    op.create_index("ix_user_weakness_tracking_user_id", "user_weakness_tracking", ["user_id"])

    op.create_table(
        "daily_task_progress",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("user_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("task_date", sa.Date(), nullable=False),
        sa.Column("task_id", sa.String(length=30), nullable=False),
        sa.Column("current", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("target", sa.Integer(), nullable=False, server_default="1"),
        sa.Column("updated_at", sa.DateTime(), nullable=False),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("user_id", "task_date", "task_id", name="uq_daily_task_progress"),
    )
    op.create_index("ix_daily_task_progress_user_id", "daily_task_progress", ["user_id"])
    op.create_index("ix_daily_task_progress_task_date", "daily_task_progress", ["task_date"])
    op.create_index("ix_exam_submissions_user_submitted_at", "exam_submissions", ["user_id", "submitted_at"])


def downgrade() -> None:
    op.drop_index("ix_exam_submissions_user_submitted_at", table_name="exam_submissions")
    op.drop_index("ix_daily_task_progress_task_date", table_name="daily_task_progress")
    op.drop_index("ix_daily_task_progress_user_id", table_name="daily_task_progress")
    op.drop_table("daily_task_progress")
    op.drop_index("ix_user_weakness_tracking_user_id", table_name="user_weakness_tracking")
    op.drop_constraint("uq_user_weakness_item", "user_weakness_tracking", type_="unique")
    op.drop_column("user_weakness_tracking", "correct_count")
    op.drop_column("user_weakness_tracking", "attempt_count")
    op.drop_column("user_weakness_tracking", "item_label")
