"""add progress aggregate index

Revision ID: a8b9c0d1e2f3
Revises: f7a8b9c0d1e2
Create Date: 2026-10-13
"""
from typing import Sequence, Union

from alembic import op


revision: str = "a8b9c0d1e2f3"
down_revision: Union[str, None] = "f7a8b9c0d1e2"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_index(
        "ix_exam_submissions_user_exam_type",
        "exam_submissions",
        ["user_id", "exam_type"],
    )


def downgrade() -> None:
    op.drop_index("ix_exam_submissions_user_exam_type", table_name="exam_submissions")
