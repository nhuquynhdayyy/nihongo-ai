"""Store unlocked badges permanently.

Revision ID: a1b2c3d4e5f7
Revises: c7d8e9f0a1b2
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql


revision: str = "a1b2c3d4e5f7"
down_revision: Union[str, None] = "c7d8e9f0a1b2"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "user_badges",
        sa.Column("user_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("users.id", ondelete="CASCADE"), primary_key=True),
        sa.Column("badge_id", sa.String(length=50), primary_key=True),
        sa.Column("unlocked_at", sa.DateTime(), nullable=False),
    )


def downgrade() -> None:
    op.drop_table("user_badges")
