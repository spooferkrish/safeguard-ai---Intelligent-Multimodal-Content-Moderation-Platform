"""Retain the policy thresholds used by every new moderation decision."""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "20261210_0003"
down_revision: str | Sequence[str] | None = "20261210_0002"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column(
        "moderation_decisions",
        sa.Column("policy_snapshot", sa.JSON(none_as_null=True), nullable=True),
    )


def downgrade() -> None:
    op.drop_column("moderation_decisions", "policy_snapshot")
