"""Allow mixed exam submissions.

Revision ID: c7d8e9f0a1b2
Revises: b2c3d4e5f6a7
"""
from typing import Sequence, Union

from alembic import op


revision: str = "c7d8e9f0a1b2"
down_revision: Union[str, None] = "b2c3d4e5f6a7"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.drop_constraint(
        "ck_exam_submissions_exam_type",
        "exam_submissions",
        type_="check",
    )
    op.create_check_constraint(
        "ck_exam_submissions_exam_type",
        "exam_submissions",
        "exam_type IN ('vocab', 'grammar', 'reading', 'mixed')",
    )


def downgrade() -> None:
    op.drop_constraint(
        "ck_exam_submissions_exam_type",
        "exam_submissions",
        type_="check",
    )
    op.create_check_constraint(
        "ck_exam_submissions_exam_type",
        "exam_submissions",
        "exam_type IN ('vocab', 'grammar', 'reading')",
    )
