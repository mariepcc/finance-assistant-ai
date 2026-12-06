"""Podsumowania raportów tygodniowych i miesięcznych pisane przez asystenta.

Revision ID: 0005_report_summaries
Revises: 0004_category_palette
Create Date: 2026-12-06
"""

from collections.abc import Sequence

import sqlalchemy as sa
from sqlalchemy.dialects import postgresql as pg

from alembic import op

revision: str = "0005_report_summaries"
down_revision: str | None = "0004_category_palette"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "report_summaries",
        sa.Column(
            "id",
            pg.UUID(as_uuid=True),
            primary_key=True,
            server_default=sa.text("gen_random_uuid()"),
        ),
        sa.Column(
            "user_id",
            pg.UUID(as_uuid=True),
            sa.ForeignKey("profiles.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("period_type", sa.String(5), nullable=False),
        sa.Column("period_start", sa.Date(), nullable=False),
        sa.Column("fingerprint", sa.String(64), nullable=False),
        sa.Column("text", sa.Text()),
        sa.Column("model", sa.Text(), nullable=False),
        sa.Column(
            "created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
        ),
        sa.Column(
            "updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
        ),
        sa.CheckConstraint(
            "period_type IN ('week', 'month')", name="ck_report_summaries_period_type_valid"
        ),
        sa.UniqueConstraint(
            "user_id", "period_type", "period_start", name="uq_report_summaries_user_period"
        ),
    )
    op.execute("ALTER TABLE report_summaries ENABLE ROW LEVEL SECURITY")


def downgrade() -> None:
    op.drop_table("report_summaries")
