"""Add revocable sessions and authentication attempts without changing identities."""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "20261211_0005"
down_revision: str | Sequence[str] | None = "20261211_0004"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "auth_sessions",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column(
            "user_id",
            sa.Integer(),
            sa.ForeignKey("users.id", ondelete="RESTRICT"),
            nullable=False,
        ),
        sa.Column("expires_at", sa.DateTime(), nullable=False),
        sa.Column("created_at", sa.DateTime(), nullable=False),
    )
    op.create_index("ix_auth_sessions_user_id", "auth_sessions", ["user_id"])
    op.create_index("ix_auth_sessions_expiry", "auth_sessions", ["expires_at"])
    op.create_table(
        "auth_attempts",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("kind", sa.String(16), nullable=False),
        sa.Column("identity_hash", sa.String(64), nullable=False),
        sa.Column("client_hash", sa.String(64), nullable=False),
        sa.Column("created_at", sa.DateTime(), nullable=False),
    )
    op.create_index(
        "ix_auth_attempt_identity",
        "auth_attempts",
        ["kind", "identity_hash", "created_at"],
    )
    op.create_index(
        "ix_auth_attempt_client", "auth_attempts", ["kind", "client_hash", "created_at"]
    )
    op.create_index("ix_auth_attempt_expiry", "auth_attempts", ["created_at"])


def downgrade() -> None:
    op.drop_table("auth_attempts")
    op.drop_table("auth_sessions")
