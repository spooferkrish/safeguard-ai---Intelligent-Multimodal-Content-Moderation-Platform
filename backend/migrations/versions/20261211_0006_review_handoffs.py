"""Retain review handoffs without changing submission statuses or historical rows."""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "20261211_0006"
down_revision: str | Sequence[str] | None = "20261211_0005"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    with op.batch_alter_table("review_actions", recreate="always") as batch:
        batch.drop_constraint("reviewactiontype", type_="check")
        batch.alter_column(
            "action",
            existing_type=sa.String(7),
            type_=sa.String(14),
            existing_nullable=False,
        )
        batch.create_check_constraint(
            "reviewactiontype",
            "action IN ('approve', 'reject', 'escalate', 'request_review')",
        )

    op.create_index("ix_reviews_date", "review_actions", ["created_at", "id"])


def downgrade() -> None:
    if op.get_bind().scalar(
        sa.text(
            "SELECT count(*) FROM review_actions WHERE action IN ('escala"
            "te', 'request_review')"
        )
    ):
        raise RuntimeError(
            "Review handoffs exist; restore a matching backup instead of "
            "deleting evidence"
        )
    op.drop_index("ix_reviews_date", table_name="review_actions")
    with op.batch_alter_table("review_actions", recreate="always") as batch:
        batch.drop_constraint("reviewactiontype", type_="check")
        batch.alter_column(
            "action",
            existing_type=sa.String(14),
            type_=sa.String(7),
            existing_nullable=False,
        )
        batch.create_check_constraint(
            "reviewactiontype", "action IN ('approve', 'reject')"
        )
