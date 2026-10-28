"""add server step queues, mnemonic notes, and lesson chunks

Revision ID: d2f3a4b5c6d7
Revises: d1e2f3a4b5c6
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql


revision: str = "d2f3a4b5c6d7"
down_revision: Union[str, None] = "d1e2f3a4b5c6"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column("user_vocab_progress", sa.Column("mnemonic", sa.Text(), nullable=True))
    op.add_column("user_lesson_progress", sa.Column("sessions_completed", sa.Integer(), nullable=False, server_default="0"))
    op.add_column("user_lesson_progress", sa.Column("sessions_per_chunk", sa.Integer(), nullable=False, server_default="8"))
    op.add_column("user_lesson_progress", sa.Column("current_chunk", sa.Integer(), nullable=False, server_default="0"))
    op.add_column("user_lesson_progress", sa.Column("chunk_count", sa.Integer(), nullable=False, server_default="1"))

    op.add_column("learning_sessions", sa.Column("total_steps", sa.Integer(), nullable=False, server_default="0"))
    op.add_column("learning_sessions", sa.Column("completed_steps", sa.Integer(), nullable=False, server_default="0"))
    op.add_column("learning_sessions", sa.Column("chunk_index", sa.Integer(), nullable=False, server_default="0"))
    op.add_column("learning_sessions", sa.Column("chunk_session_index", sa.Integer(), nullable=False, server_default="0"))
    op.add_column("learning_sessions", sa.Column("steps", postgresql.JSONB(), nullable=False, server_default=sa.text("'[]'::jsonb")))
    op.add_column("learning_sessions", sa.Column("wrong_word_ids", postgresql.JSONB(), nullable=False, server_default=sa.text("'[]'::jsonb")))
    op.create_index("ix_learning_sessions_chunk", "learning_sessions", ["user_id", "level", "lesson_id", "chunk_index", "chunk_session_index"])


def downgrade() -> None:
    op.drop_index("ix_learning_sessions_chunk", table_name="learning_sessions")
    op.drop_column("learning_sessions", "steps")
    op.drop_column("learning_sessions", "wrong_word_ids")
    op.drop_column("learning_sessions", "chunk_session_index")
    op.drop_column("learning_sessions", "chunk_index")
    op.drop_column("learning_sessions", "completed_steps")
    op.drop_column("learning_sessions", "total_steps")
    op.drop_column("user_lesson_progress", "chunk_count")
    op.drop_column("user_lesson_progress", "current_chunk")
    op.drop_column("user_lesson_progress", "sessions_per_chunk")
    op.drop_column("user_lesson_progress", "sessions_completed")
    op.drop_column("user_vocab_progress", "mnemonic")
