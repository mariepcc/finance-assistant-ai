"""Śliwkowe Mieszkanie i turkusowe Podróże.

Revision ID: 0007_category_colors
Revises: 0006_opening_balance
Create Date: 2026-12-13
"""

from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op

revision: str = "0007_category_colors"
down_revision: str | None = "0006_opening_balance"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

PALETTE = {
    "Mieszkanie": ("#6250D6", "#8A4A86"),
    "Podróże": ("#1BAF7A", "#139CA8"),
}

RECOLOR = sa.text(
    "UPDATE categories c SET color = :new "
    "WHERE c.color = :old AND c.is_default AND ("
    "(c.parent_id IS NULL AND c.name = :name) OR "
    "c.parent_id IN (SELECT p.id FROM categories p "
    "WHERE p.parent_id IS NULL AND p.is_default AND p.name = :name))"
)


def upgrade() -> None:
    bind = op.get_bind()
    for name, (old, new) in PALETTE.items():
        bind.execute(RECOLOR, {"name": name, "old": old, "new": new})


def downgrade() -> None:
    bind = op.get_bind()
    for name, (old, new) in PALETTE.items():
        bind.execute(RECOLOR, {"name": name, "old": new, "new": old})
