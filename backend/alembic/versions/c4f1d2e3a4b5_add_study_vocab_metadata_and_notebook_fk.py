"""add lesson metadata and vocabulary foreign key

Revision ID: c4f1d2e3a4b5
Revises: 8bdadd7fb15a
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql


revision: str = "c4f1d2e3a4b5"
down_revision: Union[str, None] = "8bdadd7fb15a"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column("vocabularies", sa.Column("lesson_id", sa.String(length=100), nullable=True))
    op.add_column("vocabularies", sa.Column("romaji", sa.String(length=100), nullable=True))
    op.add_column("vocabularies", sa.Column("part_of_speech", sa.String(length=100), nullable=True))
    op.add_column("vocabularies", sa.Column("tips", sa.Text(), nullable=True))
    op.add_column("vocabularies", sa.Column("examples", postgresql.JSONB(astext_type=sa.Text()), nullable=True))
    op.create_index("ix_vocabularies_lesson_id", "vocabularies", ["lesson_id"])

    op.add_column("user_notebooks", sa.Column("vocabulary_id", postgresql.UUID(as_uuid=True), nullable=True))
    op.create_foreign_key(
        "fk_user_notebooks_vocabulary_id",
        "user_notebooks",
        "vocabularies",
        ["vocabulary_id"],
        ["id"],
        ondelete="SET NULL",
    )
    op.create_index("ix_user_notebooks_vocabulary_id", "user_notebooks", ["vocabulary_id"])
    op.drop_constraint("uq_user_vocab_word", "user_notebooks", type_="unique")
    op.create_unique_constraint("uq_user_vocabulary", "user_notebooks", ["user_id", "vocabulary_id"])


def downgrade() -> None:
    op.drop_constraint("uq_user_vocabulary", "user_notebooks", type_="unique")
    op.create_unique_constraint("uq_user_vocab_word", "user_notebooks", ["user_id", "vocab_word"])
    op.drop_index("ix_user_notebooks_vocabulary_id", table_name="user_notebooks")
    op.drop_constraint("fk_user_notebooks_vocabulary_id", "user_notebooks", type_="foreignkey")
    op.drop_column("user_notebooks", "vocabulary_id")
    op.drop_index("ix_vocabularies_lesson_id", table_name="vocabularies")
    for column in ("examples", "tips", "part_of_speech", "romaji", "lesson_id"):
        op.drop_column("vocabularies", column)
