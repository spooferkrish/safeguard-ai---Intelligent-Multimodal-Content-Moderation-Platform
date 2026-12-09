"""create moderation workspace tables

Revision ID: 20261210_0002
Revises: 20261209_0001
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "20261210_0002"
down_revision: str | Sequence[str] | None = "20261209_0001"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:

    op.create_table(
        "moderation_policies",
        sa.CheckConstraint("id > 0", name="ck_moderation_policies_id"),
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("policy_name", sa.String(length=120), nullable=False),
        sa.Column("policy_version", sa.String(length=80), nullable=False),
        sa.Column(
            "category",
            sa.Enum(
                "hate",
                "violence",
                "self-harm",
                "sexual",
                name="category",
                native_enum=False,
                create_constraint=True,
            ),
            nullable=False,
        ),
        sa.Column("thresholds", sa.JSON(), nullable=False),
        sa.Column("is_active", sa.Boolean(), nullable=False),
        sa.Column("updated_at", sa.DateTime(), nullable=False),
        sa.Column("created_at", sa.DateTime(), nullable=False),
        sa.CheckConstraint(
            "length(trim(policy_name)) > 0 AND length(trim(policy_version)) > 0",
            name="ck_policy_names",
        ),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint(
            "policy_version", "category", name="uq_policy_version_category"
        ),
    )
    op.create_table(
        "users",
        sa.CheckConstraint("id > 0", name="ck_users_id"),
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("username", sa.String(length=80), nullable=False),
        sa.Column("email", sa.String(length=254), nullable=False),
        sa.Column("password_hash", sa.String(length=512), nullable=False),
        sa.Column(
            "role",
            sa.Enum(
                "admin",
                "moderator",
                "user",
                name="role",
                native_enum=False,
                create_constraint=True,
            ),
            nullable=False,
        ),
        sa.Column("is_active", sa.Boolean(), nullable=False),
        sa.Column("updated_at", sa.DateTime(), nullable=False),
        sa.Column("created_at", sa.DateTime(), nullable=False),
        sa.CheckConstraint(
            "length(email) BETWEEN 3 AND 254 AND email = lower(trim(email))",
            name="ck_email_normalized",
        ),
        sa.CheckConstraint("length(trim(password_hash)) > 0", name="ck_password_hash"),
        sa.CheckConstraint(
            "length(username) BETWEEN 2 AND 80 AND username = lower(trim(username))",
            name="ck_username_normalized",
        ),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("email"),
        sa.UniqueConstraint("username"),
    )
    op.create_table(
        "audit_logs",
        sa.CheckConstraint("id > 0", name="ck_audit_logs_id"),
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("user_id", sa.Integer(), nullable=True),
        sa.Column("action", sa.String(length=120), nullable=False),
        sa.Column("entity_type", sa.String(length=80), nullable=False),
        sa.Column("entity_id", sa.String(length=80), nullable=False),
        sa.Column("metadata", sa.JSON(), nullable=False),
        sa.Column("created_at", sa.DateTime(), nullable=False),
        sa.CheckConstraint(
            "length(trim(action)) > 0 AND length(trim(entity_type)) "
            "> 0 AND length(trim(entity_id)) > 0",
            name="ck_audit_context",
        ),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="RESTRICT"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(
        "ix_audit_entity_date",
        "audit_logs",
        ["entity_type", "entity_id", "created_at", "id"],
        unique=False,
    )
    op.create_index(
        op.f("ix_audit_logs_user_id"), "audit_logs", ["user_id"], unique=False
    )
    op.create_table(
        "submissions",
        sa.CheckConstraint("id > 0", name="ck_submissions_id"),
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("user_id", sa.Integer(), nullable=False),
        sa.Column(
            "content_type",
            sa.Enum(
                "text",
                "image",
                name="contenttype",
                native_enum=False,
                create_constraint=True,
            ),
            nullable=False,
        ),
        sa.Column("original_text", sa.Text(), nullable=True),
        sa.Column("image_path", sa.String(length=1024), nullable=True),
        sa.Column(
            "status",
            sa.Enum(
                "pending",
                "processing",
                "approved",
                "review",
                "blocked",
                "failed",
                name="status",
                native_enum=False,
                create_constraint=True,
            ),
            nullable=False,
        ),
        sa.Column("updated_at", sa.DateTime(), nullable=False),
        sa.Column("created_at", sa.DateTime(), nullable=False),
        sa.CheckConstraint(
            "(content_type = 'text' AND original_text IS NOT NULL "
            "AND length(trim(original_text)) BETWEEN 1 AND 5000 AND "
            "image_path IS NULL) OR (content_type = 'image' AND "
            "image_path IS NOT NULL AND length(trim(image_path)) > "
            "0 AND original_text IS NULL)",
            name="ck_submission_content",
        ),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="RESTRICT"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(
        "ix_submissions_date", "submissions", ["created_at", "id"], unique=False
    )
    op.create_index(
        "ix_submissions_owner_date",
        "submissions",
        ["user_id", "created_at", "id"],
        unique=False,
    )
    op.create_index(
        "ix_submissions_status_date",
        "submissions",
        ["status", "created_at", "id"],
        unique=False,
    )
    op.create_table(
        "ai_rewrites",
        sa.CheckConstraint("id > 0", name="ck_ai_rewrites_id"),
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("submission_id", sa.Integer(), nullable=False),
        sa.Column("original_text", sa.Text(), nullable=False),
        sa.Column("rewritten_text", sa.Text(), nullable=False),
        sa.Column("validation_result", sa.JSON(none_as_null=True), nullable=True),
        sa.Column(
            "rewrite_status",
            sa.Enum(
                "pending_validation",
                "validated",
                "rejected",
                "accepted",
                "failed",
                name="rewritestatus",
                native_enum=False,
                create_constraint=True,
            ),
            nullable=False,
        ),
        sa.Column("created_at", sa.DateTime(), nullable=False),
        sa.CheckConstraint(
            "length(trim(original_text)) > 0 AND length(trim(rewritten_text)) > 0",
            name="ck_rewrite_content",
        ),
        sa.ForeignKeyConstraint(
            ["submission_id"], ["submissions.id"], ondelete="RESTRICT"
        ),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(
        "ix_rewrites_submission_date",
        "ai_rewrites",
        ["submission_id", "created_at", "id"],
        unique=False,
    )
    op.create_table(
        "moderation_decisions",
        sa.CheckConstraint("id > 0", name="ck_moderation_decisions_id"),
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("submission_id", sa.Integer(), nullable=False),
        sa.Column(
            "decision",
            sa.Enum(
                "approved",
                "review",
                "blocked",
                name="decision",
                native_enum=False,
                create_constraint=True,
            ),
            nullable=False,
        ),
        sa.Column("reason", sa.Text(), nullable=False),
        sa.Column("policy_version", sa.String(length=80), nullable=False),
        sa.Column("created_at", sa.DateTime(), nullable=False),
        sa.CheckConstraint(
            "length(trim(reason)) > 0 AND length(trim(policy_version)) > 0",
            name="ck_decision_context",
        ),
        sa.ForeignKeyConstraint(
            ["submission_id"], ["submissions.id"], ondelete="RESTRICT"
        ),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(
        "ix_decisions_date", "moderation_decisions", ["created_at", "id"], unique=False
    )
    op.create_index(
        "ix_decisions_submission_date",
        "moderation_decisions",
        ["submission_id", "created_at", "id"],
        unique=False,
    )
    op.create_table(
        "moderation_results",
        sa.CheckConstraint("id > 0", name="ck_moderation_results_id"),
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("submission_id", sa.Integer(), nullable=False),
        sa.Column("hate_severity", sa.Integer(), nullable=False),
        sa.Column("violence_severity", sa.Integer(), nullable=False),
        sa.Column("self_harm_severity", sa.Integer(), nullable=False),
        sa.Column("sexual_severity", sa.Integer(), nullable=False),
        sa.Column("provider", sa.String(length=80), nullable=False),
        sa.Column("raw_result", sa.JSON(none_as_null=True), nullable=True),
        sa.Column("created_at", sa.DateTime(), nullable=False),
        sa.CheckConstraint("hate_severity BETWEEN 0 AND 7", name="ck_hate_severity"),
        sa.CheckConstraint("length(trim(provider)) > 0", name="ck_result_provider"),
        sa.CheckConstraint(
            "self_harm_severity BETWEEN 0 AND 7", name="ck_self_harm_severity"
        ),
        sa.CheckConstraint(
            "sexual_severity BETWEEN 0 AND 7", name="ck_sexual_severity"
        ),
        sa.CheckConstraint(
            "violence_severity BETWEEN 0 AND 7", name="ck_violence_severity"
        ),
        sa.ForeignKeyConstraint(
            ["submission_id"], ["submissions.id"], ondelete="RESTRICT"
        ),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(
        "ix_results_submission_date",
        "moderation_results",
        ["submission_id", "created_at", "id"],
        unique=False,
    )
    op.create_table(
        "review_actions",
        sa.CheckConstraint("id > 0", name="ck_review_actions_id"),
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("submission_id", sa.Integer(), nullable=False),
        sa.Column("moderator_id", sa.Integer(), nullable=False),
        sa.Column(
            "action",
            sa.Enum(
                "approve",
                "reject",
                name="reviewactiontype",
                native_enum=False,
                create_constraint=True,
            ),
            nullable=False,
        ),
        sa.Column("comments", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(), nullable=False),
        sa.ForeignKeyConstraint(["moderator_id"], ["users.id"], ondelete="RESTRICT"),
        sa.ForeignKeyConstraint(
            ["submission_id"], ["submissions.id"], ondelete="RESTRICT"
        ),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(
        op.f("ix_review_actions_moderator_id"),
        "review_actions",
        ["moderator_id"],
        unique=False,
    )
    op.create_index(
        "ix_reviews_submission_date",
        "review_actions",
        ["submission_id", "created_at", "id"],
        unique=False,
    )


def downgrade() -> None:

    op.drop_index("ix_reviews_submission_date", table_name="review_actions")
    op.drop_index(op.f("ix_review_actions_moderator_id"), table_name="review_actions")
    op.drop_table("review_actions")
    op.drop_index("ix_results_submission_date", table_name="moderation_results")
    op.drop_table("moderation_results")
    op.drop_index("ix_decisions_submission_date", table_name="moderation_decisions")
    op.drop_index("ix_decisions_date", table_name="moderation_decisions")
    op.drop_table("moderation_decisions")
    op.drop_index("ix_rewrites_submission_date", table_name="ai_rewrites")
    op.drop_table("ai_rewrites")
    op.drop_index("ix_submissions_status_date", table_name="submissions")
    op.drop_index("ix_submissions_owner_date", table_name="submissions")
    op.drop_index("ix_submissions_date", table_name="submissions")
    op.drop_table("submissions")
    op.drop_index(op.f("ix_audit_logs_user_id"), table_name="audit_logs")
    op.drop_index("ix_audit_entity_date", table_name="audit_logs")
    op.drop_table("audit_logs")
    op.drop_table("users")
    op.drop_table("moderation_policies")
