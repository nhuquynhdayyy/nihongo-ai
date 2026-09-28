"""merge notebook and submission migrations

Revision ID: e5a7c850dad0
Revises: aad8a39097ca, f2a7c3d9e1b4
Create Date: 2026-09-28 21:35:22.555771

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'e5a7c850dad0'
down_revision: Union[str, None] = ('aad8a39097ca', 'f2a7c3d9e1b4')
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    pass


def downgrade() -> None:
    pass
