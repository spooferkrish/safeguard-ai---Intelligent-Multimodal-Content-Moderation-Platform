"""Retain failed attempts, immutable source evidence and idempotent requests."""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "20261211_0004"
down_revision: str | Sequence[str] | None = "20261210_0003"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    with op.batch_alter_table("ai_rewrites") as batch:
        batch.drop_constraint("ck_rewrite_content", type_="check")
        batch.alter_column("rewritten_text", existing_type=sa.Text(), nullable=True)
        batch.add_column(sa.Column("source_result_id", sa.Integer(), nullable=True))
        batch.add_column(sa.Column("request_key", sa.String(36), nullable=True))
        batch.create_foreign_key(
            "fk_rewrite_source",
            "moderation_results",
            ["source_result_id"],
            ["id"],
            ondelete="RESTRICT",
        )
        batch.create_unique_constraint(
            "uq_rewrite_request", ["submission_id", "request_key"]
        )
        batch.create_check_constraint(
            "ck_rewrite_content",
            "length(trim(original_text)) > 0 AND "
            "(rewritten_text IS NULL OR length(trim(rewritten_text)) > 0)",
        )
    op.create_index(
        "uq_rewrite_pending",
        "ai_rewrites",
        ["submission_id"],
        unique=True,
        sqlite_where=sa.text(
            "rewrite_status = 'pending_validation' AND request_key IS NOT NULL"
        ),
        postgresql_where=sa.text(
            "rewrite_status = 'pending_validation' AND request_key IS NOT NULL"
        ),
    )


def downgrade() -> None:
    # A nullable attempt cannot be represented by the previous schema without data loss.
    connection = op.get_bind()
    count = connection.scalar(
        sa.text("SELECT count(*) FROM ai_rewrites WHERE rewritten_text IS NULL")
    )
    if count:
        raise RuntimeError("Restore the pre-migration backup to retain failed attempts")
    op.drop_index("uq_rewrite_pending", table_name="ai_rewrites")
    with op.batch_alter_table("ai_rewrites") as batch:
        batch.drop_constraint("uq_rewrite_request", type_="unique")
        batch.drop_constraint("fk_rewrite_source", type_="foreignkey")
        batch.drop_constraint("ck_rewrite_content", type_="check")
        batch.drop_column("request_key")
        batch.drop_column("source_result_id")
        batch.alter_column("rewritten_text", existing_type=sa.Text(), nullable=False)
        batch.create_check_constraint(
            "ck_rewrite_content",
            "length(trim(original_text)) > 0 AND length(trim(rewritten_text)) > 0",
        )
