"""merge notebook and submission migrations

Revision ID: 7c7edab15b01
Revises: e5a7c850dad0
Create Date: 2026-09-28 21:35:34.049273

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '7c7edab15b01'
down_revision: Union[str, None] = 'e5a7c850dad0'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    pass


def downgrade() -> None:
    pass
