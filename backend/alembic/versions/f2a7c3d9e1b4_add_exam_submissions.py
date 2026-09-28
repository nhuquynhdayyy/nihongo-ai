"""add exam submissions

Revision ID: f2a7c3d9e1b4
Revises: e6ed876485a9
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql


revision: str = "f2a7c3d9e1b4"
down_revision: Union[str, None] = "e6ed876485a9"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "exam_submissions",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("user_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("exam_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("exam_type", sa.String(length=20), nullable=False),
        sa.Column("total_questions", sa.Integer(), nullable=False),
        sa.Column("correct_count", sa.Integer(), nullable=False),
        sa.Column("score", sa.Numeric(precision=5, scale=2), nullable=False),
        sa.Column("duration_seconds", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("submitted_at", sa.DateTime(), nullable=False, server_default=sa.func.now()),
        sa.CheckConstraint(
            "exam_type IN ('vocab', 'grammar', 'reading')",
            name="ck_exam_submissions_exam_type",
        ),
        sa.CheckConstraint(
            "total_questions >= 0",
            name="ck_exam_submissions_total_questions_non_negative",
        ),
        sa.CheckConstraint(
            "correct_count >= 0 AND correct_count <= total_questions",
            name="ck_exam_submissions_correct_count_valid",
        ),
        sa.CheckConstraint(
            "score >= 0 AND score <= 100",
            name="ck_exam_submissions_score_range",
        ),
        sa.CheckConstraint(
            "duration_seconds >= 0",
            name="ck_exam_submissions_duration_non_negative",
        ),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["exam_id"], ["exams.id"], ondelete="RESTRICT"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_exam_submissions_user_id", "exam_submissions", ["user_id"])
    op.create_index("ix_exam_submissions_exam_id", "exam_submissions", ["exam_id"])
    op.create_index("ix_exam_submissions_exam_type", "exam_submissions", ["exam_type"])


def downgrade() -> None:
    op.drop_index("ix_exam_submissions_exam_type", table_name="exam_submissions")
    op.drop_index("ix_exam_submissions_exam_id", table_name="exam_submissions")
    op.drop_index("ix_exam_submissions_user_id", table_name="exam_submissions")
    op.drop_table("exam_submissions")
