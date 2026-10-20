"""add user attempt activity index

Revision ID: b9c0d1e2f3a4
Revises: a8b9c0d1e2f3
Create Date: 2026-10-20
"""
from typing import Sequence, Union

from alembic import op


revision: str = "b9c0d1e2f3a4"
down_revision: Union[str, None] = "a8b9c0d1e2f3"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_index(
        "ix_user_attempts_user_submitted_at",
        "user_attempts",
        ["user_id", "submitted_at"],
    )


def downgrade() -> None:
    op.drop_index("ix_user_attempts_user_submitted_at", table_name="user_attempts")
