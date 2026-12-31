"""certification evidence

Revision ID: 005_certifications
Revises: 004_submission_corrections
"""

from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa

revision: str = "005_certifications"
down_revision: Union[str, None] = "004_submission_corrections"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "certifications",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("issuer", sa.String(length=128), nullable=False),
        sa.Column("certificate_ref", sa.String(length=128), nullable=False),
        sa.Column("evidence_url", sa.Text(), nullable=True),
        sa.Column("gtin", sa.Text(), nullable=True),
        sa.Column("market", sa.String(length=16), nullable=True),
        sa.Column("formulation", sa.Text(), nullable=True),
        sa.Column("valid_from", sa.DateTime(timezone=True), nullable=True),
        sa.Column("valid_to", sa.DateTime(timezone=True), nullable=True),
        sa.Column("status", sa.String(length=32), nullable=False, server_default="pending"),
        sa.Column("revoked_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("reviewer", sa.String(length=128), nullable=True),
        sa.Column("verified_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now()),
    )
    op.create_index("ix_certifications_gtin_market", "certifications", ["gtin", "market"])


def downgrade() -> None:
    op.drop_index("ix_certifications_gtin_market", table_name="certifications")
    op.drop_table("certifications")
