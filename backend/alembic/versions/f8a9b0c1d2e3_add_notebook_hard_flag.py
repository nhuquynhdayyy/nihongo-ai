"""add hard flag to user notebook entries

Revision ID: f8a9b0c1d2e3
Revises: 7c7edab15b01
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "f8a9b0c1d2e3"
down_revision: Union[str, tuple[str, str], None] = ("7c7edab15b01", "d3a4b5c6d7e8")
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        "user_notebooks",
        sa.Column("is_hard", sa.Boolean(), nullable=False, server_default=sa.false()),
    )
    op.create_index("ix_user_notebooks_is_hard", "user_notebooks", ["is_hard"], unique=False)
    op.alter_column("user_notebooks", "is_hard", server_default=None)


def downgrade() -> None:
    op.drop_index("ix_user_notebooks_is_hard", table_name="user_notebooks")
    op.drop_column("user_notebooks", "is_hard")
