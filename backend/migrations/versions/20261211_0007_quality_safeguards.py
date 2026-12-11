"""Add immutable rules and optional evidence without rewriting historical rows."""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "20261211_0007"
down_revision: str | Sequence[str] | None = "20261211_0006"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "policy_rules",
        sa.Column("version", sa.String(80), primary_key=True),
        sa.Column("blocklist", sa.JSON(), nullable=False),
    )
    op.add_column("submissions", sa.Column("language", sa.String(3)))
    op.add_column("submissions", sa.Column("context", sa.Text()))
    op.add_column("submissions", sa.Column("fingerprint", sa.String(64)))
    op.add_column(
        "submissions",
        sa.Column(
            "duplicate_detected", sa.Boolean(), nullable=False, server_default="0"
        ),
    )
    op.create_index(
        "ix_submissions_owner_fingerprint",
        "submissions",
        ["user_id", "content_type", "fingerprint"],
    )
    op.add_column("review_actions", sa.Column("feedback", sa.JSON(none_as_null=True)))


def downgrade() -> None:
    bind = op.get_bind()
    if any(
        bind.scalar(sa.text(query))
        for query in (
            "SELECT count(*) FROM policy_rules",
            "SELECT count(*) FROM submissions WHERE language IS NOT NULL "
            "OR context IS NOT NULL OR fingerprint IS NOT NULL OR duplicate_detected=1",
            "SELECT count(*) FROM review_actions WHERE feedback IS NOT NULL",
        )
    ):
        raise RuntimeError("Phase 8 evidence exists; restore a matching backup instead")
    op.drop_column("review_actions", "feedback")
    op.drop_index("ix_submissions_owner_fingerprint", table_name="submissions")
    for name in ("duplicate_detected", "fingerprint", "context", "language"):
        op.drop_column("submissions", name)
    op.drop_table("policy_rules")
