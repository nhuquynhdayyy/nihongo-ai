"""add user study plan dates

Revision ID: f7a8b9c0d1e2
Revises: e6f7a8b9c0d1
Create Date: 2026-10-13
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "f7a8b9c0d1e2"
down_revision: Union[str, None] = "e6f7a8b9c0d1"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column("users", sa.Column("study_plan_started_at", sa.Date(), nullable=True))
    op.add_column("users", sa.Column("target_exam_date", sa.Date(), nullable=True))
    op.execute("UPDATE users SET study_plan_started_at = created_at::date WHERE study_plan_started_at IS NULL")
    op.execute("UPDATE users SET target_exam_date = '2026-12-06' WHERE target_exam_date IS NULL")


def downgrade() -> None:
    op.drop_column("users", "target_exam_date")
    op.drop_column("users", "study_plan_started_at")
