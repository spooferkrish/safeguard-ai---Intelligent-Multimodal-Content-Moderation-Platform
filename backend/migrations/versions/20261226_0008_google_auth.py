"""Add Google identities and browser-bound flows, preserving existing users."""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "20261226_0008"
down_revision: str | Sequence[str] | None = "20261211_0007"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    with op.batch_alter_table("users") as batch:
        batch.alter_column("password_hash", existing_type=sa.String(512), nullable=True)
    op.create_table(
        "google_identities",
        sa.Column(
            "user_id",
            sa.Integer(),
            sa.ForeignKey("users.id", ondelete="RESTRICT"),
            primary_key=True,
        ),
        sa.Column("subject", sa.String(255), nullable=False, unique=True),
        sa.Column("created_at", sa.DateTime(), nullable=False),
    )
    op.create_table(
        "oauth_flows",
        sa.Column("state_hash", sa.String(64), primary_key=True),
        sa.Column("browser_hash", sa.String(64), nullable=False),
        sa.Column("nonce", sa.String(128), nullable=False),
        sa.Column("verifier", sa.String(128), nullable=False),
        sa.Column("purpose", sa.String(16), nullable=False),
        sa.Column("return_path", sa.String(2048), nullable=False),
        sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id")),
        sa.Column("session_id", sa.String(36)),
        sa.Column("username", sa.String(80)),
        sa.Column("expires_at", sa.DateTime(), nullable=False),
        sa.Column("created_at", sa.DateTime(), nullable=False),
        sa.CheckConstraint(
            "purpose IN ('login', 'link', 'profile')", name="ck_oauth_flow_purpose"
        ),
    )
    op.create_index("ix_oauth_flows_expires_at", "oauth_flows", ["expires_at"])


def downgrade() -> None:
    if op.get_bind().scalar(
        sa.text("SELECT COUNT(*) FROM users WHERE password_hash IS NULL")
    ):
        raise RuntimeError(
            "Google-only users exist. "
            "Restore a verified pre-migration backup to roll back."
        )
    op.drop_table("oauth_flows")
    op.drop_table("google_identities")
    with op.batch_alter_table("users") as batch:
        batch.alter_column(
            "password_hash", existing_type=sa.String(512), nullable=False
        )
