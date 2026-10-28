"""make one eight-word session equal one lesson chunk

Revision ID: d3a4b5c6d7e8
Revises: d2f3a4b5c6d7
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "d3a4b5c6d7e8"
down_revision: Union[str, None] = "d2f3a4b5c6d7"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.alter_column("user_lesson_progress", "sessions_per_chunk", server_default="1")
    op.execute(sa.text("UPDATE user_lesson_progress SET sessions_per_chunk = 1, chunk_count = GREATEST(1, CEIL(total_items / 8.0)::integer)"))


def downgrade() -> None:
    op.execute(sa.text("UPDATE user_lesson_progress SET sessions_per_chunk = 8, chunk_count = GREATEST(1, CEIL(total_items / 64.0)::integer)"))
    op.alter_column("user_lesson_progress", "sessions_per_chunk", server_default="8")
