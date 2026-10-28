"""add durable Memrise-style vocabulary learning state

Revision ID: d1e2f3a4b5c6
Revises: c0d1e2f3a4b5
Create Date: 2026-10-28
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "d1e2f3a4b5c6"
down_revision: Union[str, None] = "c0d1e2f3a4b5"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "user_vocab_progress",
        sa.Column("id", sa.UUID(), nullable=False),
        sa.Column("user_id", sa.UUID(), nullable=False),
        sa.Column("word_id", sa.String(length=255), nullable=False),
        sa.Column("level", sa.String(length=2), nullable=False),
        sa.Column("lesson_id", sa.String(length=100), nullable=False),
        sa.Column("state", sa.String(length=20), nullable=False, server_default="new"),
        sa.Column("leitner_box", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("correct_count", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("wrong_count", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("last_reviewed_at", sa.DateTime(), nullable=True),
        sa.Column("next_review_at", sa.DateTime(), nullable=True),
        sa.Column("created_at", sa.DateTime(), nullable=False),
        sa.Column("updated_at", sa.DateTime(), nullable=False),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("user_id", "word_id", name="uq_user_vocab_progress_word"),
        sa.CheckConstraint("leitner_box >= 0 AND leitner_box <= 5", name="ck_user_vocab_progress_box"),
        sa.CheckConstraint("state IN ('new', 'learning', 'known')", name="ck_user_vocab_progress_state"),
    )
    op.create_index("ix_user_vocab_progress_user_id", "user_vocab_progress", ["user_id"])
    op.create_index("ix_user_vocab_progress_level", "user_vocab_progress", ["level"])
    op.create_index("ix_user_vocab_progress_lesson_id", "user_vocab_progress", ["lesson_id"])
    op.create_index("ix_user_vocab_progress_next_review_at", "user_vocab_progress", ["next_review_at"])
    op.create_index("ix_user_vocab_progress_due", "user_vocab_progress", ["user_id", "next_review_at"])
    op.create_index("ix_user_vocab_progress_lesson", "user_vocab_progress", ["user_id", "level", "lesson_id"])

    op.create_table(
        "user_lesson_progress",
        sa.Column("id", sa.UUID(), nullable=False),
        sa.Column("user_id", sa.UUID(), nullable=False),
        sa.Column("level", sa.String(length=2), nullable=False),
        sa.Column("lesson_id", sa.String(length=100), nullable=False),
        sa.Column("total_items", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("known_items", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("is_unlocked", sa.Boolean(), nullable=False, server_default=sa.text("false")),
        sa.Column("is_completed", sa.Boolean(), nullable=False, server_default=sa.text("false")),
        sa.Column("updated_at", sa.DateTime(), nullable=False),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("user_id", "level", "lesson_id", name="uq_user_lesson_progress"),
    )
    op.create_index("ix_user_lesson_progress_user_id", "user_lesson_progress", ["user_id"])
    op.create_index("ix_user_lesson_progress_lookup", "user_lesson_progress", ["user_id", "level", "lesson_id"])

    op.create_table(
        "learning_sessions",
        sa.Column("id", sa.UUID(), nullable=False),
        sa.Column("user_id", sa.UUID(), nullable=False),
        sa.Column("level", sa.String(length=2), nullable=False),
        sa.Column("lesson_id", sa.String(length=100), nullable=False),
        sa.Column("batch_size", sa.Integer(), nullable=False, server_default="8"),
        sa.Column("status", sa.String(length=20), nullable=False, server_default="active"),
        sa.Column("xp_earned", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("current_combo", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("max_combo", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("client_key", sa.String(length=100), nullable=True),
        sa.Column("started_at", sa.DateTime(), nullable=False),
        sa.Column("completed_at", sa.DateTime(), nullable=True),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("user_id", "client_key", name="uq_learning_session_client_key"),
        sa.CheckConstraint("batch_size >= 1 AND batch_size <= 8", name="ck_learning_session_batch_size"),
        sa.CheckConstraint("status IN ('active', 'completed', 'abandoned')", name="ck_learning_session_status"),
    )
    op.create_index("ix_learning_sessions_user_id", "learning_sessions", ["user_id"])
    op.create_index("ix_learning_sessions_user_status", "learning_sessions", ["user_id", "status"])

    op.create_table(
        "learning_session_items",
        sa.Column("id", sa.UUID(), nullable=False),
        sa.Column("session_id", sa.UUID(), nullable=False),
        sa.Column("word_id", sa.String(length=255), nullable=False),
        sa.Column("item_order", sa.Integer(), nullable=False),
        sa.Column("queue_position", sa.Integer(), nullable=False),
        sa.Column("stage", sa.String(length=20), nullable=False, server_default="intro"),
        sa.Column("status", sa.String(length=20), nullable=False, server_default="pending"),
        sa.Column("known_before", sa.Boolean(), nullable=False, server_default=sa.text("false")),
        sa.Column("wrong_count", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("completed_at", sa.DateTime(), nullable=True),
        sa.ForeignKeyConstraint(["session_id"], ["learning_sessions.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("session_id", "word_id", name="uq_learning_session_word"),
        sa.CheckConstraint("stage IN ('intro', 'mcq', 'listen', 'type')", name="ck_learning_session_item_stage"),
        sa.CheckConstraint("status IN ('pending', 'known', 'learning', 'completed')", name="ck_learning_session_item_status"),
    )
    op.create_index("ix_learning_session_items_session_id", "learning_session_items", ["session_id"])
    op.create_index("ix_learning_session_items_queue", "learning_session_items", ["session_id", "status", "queue_position"])

    op.create_table(
        "learning_attempts",
        sa.Column("id", sa.UUID(), nullable=False),
        sa.Column("session_id", sa.UUID(), nullable=False),
        sa.Column("session_item_id", sa.UUID(), nullable=False),
        sa.Column("word_id", sa.String(length=255), nullable=False),
        sa.Column("stage", sa.String(length=20), nullable=False),
        sa.Column("answer", sa.Text(), nullable=False, server_default=""),
        sa.Column("is_correct", sa.Boolean(), nullable=True),
        sa.Column("xp_awarded", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("combo_after", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("client_event_id", sa.String(length=100), nullable=False),
        sa.Column("created_at", sa.DateTime(), nullable=False),
        sa.ForeignKeyConstraint(["session_id"], ["learning_sessions.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["session_item_id"], ["learning_session_items.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("session_id", "client_event_id", name="uq_learning_attempt_event"),
    )
    op.create_index("ix_learning_attempts_session_id", "learning_attempts", ["session_id"])
    op.create_index("ix_learning_attempts_session_item_id", "learning_attempts", ["session_item_id"])
    op.create_index("ix_learning_attempts_session_created", "learning_attempts", ["session_id", "created_at"])

    op.create_table(
        "user_xp_events",
        sa.Column("id", sa.UUID(), nullable=False),
        sa.Column("user_id", sa.UUID(), nullable=False),
        sa.Column("session_id", sa.UUID(), nullable=False),
        sa.Column("attempt_id", sa.UUID(), nullable=False),
        sa.Column("amount", sa.Integer(), nullable=False),
        sa.Column("reason", sa.String(length=50), nullable=False, server_default="learning_answer"),
        sa.Column("created_at", sa.DateTime(), nullable=False),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["session_id"], ["learning_sessions.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["attempt_id"], ["learning_attempts.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("attempt_id", name="uq_user_xp_event_attempt"),
    )
    op.create_index("ix_user_xp_events_user_id", "user_xp_events", ["user_id"])
    op.create_index("ix_user_xp_events_session_id", "user_xp_events", ["session_id"])
    op.create_index("ix_user_xp_events_user_created", "user_xp_events", ["user_id", "created_at"])


def downgrade() -> None:
    op.drop_index("ix_user_xp_events_user_created", table_name="user_xp_events")
    op.drop_index("ix_user_xp_events_session_id", table_name="user_xp_events")
    op.drop_index("ix_user_xp_events_user_id", table_name="user_xp_events")
    op.drop_table("user_xp_events")
    op.drop_index("ix_learning_attempts_session_created", table_name="learning_attempts")
    op.drop_index("ix_learning_attempts_session_item_id", table_name="learning_attempts")
    op.drop_index("ix_learning_attempts_session_id", table_name="learning_attempts")
    op.drop_table("learning_attempts")
    op.drop_index("ix_learning_session_items_queue", table_name="learning_session_items")
    op.drop_index("ix_learning_session_items_session_id", table_name="learning_session_items")
    op.drop_table("learning_session_items")
    op.drop_index("ix_learning_sessions_user_status", table_name="learning_sessions")
    op.drop_index("ix_learning_sessions_user_id", table_name="learning_sessions")
    op.drop_table("learning_sessions")
    op.drop_index("ix_user_lesson_progress_lookup", table_name="user_lesson_progress")
    op.drop_index("ix_user_lesson_progress_user_id", table_name="user_lesson_progress")
    op.drop_table("user_lesson_progress")
    op.drop_index("ix_user_vocab_progress_lesson", table_name="user_vocab_progress")
    op.drop_index("ix_user_vocab_progress_due", table_name="user_vocab_progress")
    op.drop_index("ix_user_vocab_progress_next_review_at", table_name="user_vocab_progress")
    op.drop_index("ix_user_vocab_progress_lesson_id", table_name="user_vocab_progress")
    op.drop_index("ix_user_vocab_progress_level", table_name="user_vocab_progress")
    op.drop_index("ix_user_vocab_progress_user_id", table_name="user_vocab_progress")
    op.drop_table("user_vocab_progress")
