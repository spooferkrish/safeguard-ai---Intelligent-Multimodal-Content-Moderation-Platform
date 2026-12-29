"""Record independent safety signals alongside policy decisions."""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "20261229_0009"
down_revision: str | Sequence[str] | None = "20261226_0008"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column(
        "moderation_decisions", sa.Column("signal", sa.String(80), nullable=True)
    )


def downgrade() -> None:
    op.drop_column("moderation_decisions", "signal")
