"""submission correction and demand fields

Revision ID: 004_submission_corrections
Revises: 003_moderation
"""

from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa

revision: str = "004_submission_corrections"
down_revision: Union[str, None] = "003_moderation"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    with op.batch_alter_table("submissions") as batch:
        batch.add_column(sa.Column("market", sa.String(length=16), nullable=True))
        batch.add_column(sa.Column("correction_gtin", sa.Text(), nullable=True))
        batch.add_column(sa.Column("source_type", sa.String(length=32), nullable=False, server_default="missing"))
        batch.add_column(sa.Column("demand_count", sa.Integer(), nullable=False, server_default="1"))
        batch.add_column(sa.Column("contact_hash", sa.String(length=128), nullable=True))


def downgrade() -> None:
    with op.batch_alter_table("submissions") as batch:
        batch.drop_column("contact_hash")
        batch.drop_column("demand_count")
        batch.drop_column("source_type")
        batch.drop_column("correction_gtin")
        batch.drop_column("market")
