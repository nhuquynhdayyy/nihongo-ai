"""Add and backfill the composite exam marker.

Revision ID: b2c3d4e5f6a7
Revises: a7c4e9f2b1d6
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "b2c3d4e5f6a7"
down_revision: Union[str, None] = "a7c4e9f2b1d6"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        "exams",
        sa.Column(
            "is_composite",
            sa.Boolean(),
            server_default=sa.false(),
            nullable=False,
        ),
    )
    op.execute(
        sa.text(
            "UPDATE exams "
            "SET is_composite = TRUE "
            "WHERE title LIKE :title_prefix "
            "AND is_generated_by_ai IS FALSE"
        ).bindparams(title_prefix="Đề thi thử%")
    )


def downgrade() -> None:
    op.drop_column("exams", "is_composite")
