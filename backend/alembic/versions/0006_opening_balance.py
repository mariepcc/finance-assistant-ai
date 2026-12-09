"""Saldo początkowe konta w profilu użytkownika.

Revision ID: 0006_opening_balance
Revises: 0005_report_summaries
Create Date: 2026-12-09
"""

from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op

revision: str = "0006_opening_balance"
down_revision: str | None = "0005_report_summaries"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column("profiles", sa.Column("opening_balance", sa.Numeric(14, 2)))
    op.add_column("profiles", sa.Column("opening_balance_on", sa.Date()))


def downgrade() -> None:
    op.drop_column("profiles", "opening_balance_on")
    op.drop_column("profiles", "opening_balance")
