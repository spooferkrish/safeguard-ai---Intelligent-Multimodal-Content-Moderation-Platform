"""Append-only evidence, decisions, rewrites and human actions."""

from __future__ import annotations

from typing import TYPE_CHECKING, Any

from sqlalchemy import (
    JSON,
    CheckConstraint,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
    UniqueConstraint,
    text,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database.base import Base
from app.models.mixins import Created
from app.models.types import Decision, ReviewActionType, RewriteStatus, enum_type

if TYPE_CHECKING:
    from app.models.submission import Submission


class ModerationResult(Created, Base):
    __tablename__ = "moderation_results"
    __table_args__ = (
        *(
            CheckConstraint(
                f"{name}_severity BETWEEN 0 AND 7", name=f"ck_{name}_severity"
            )
            for name in ("hate", "violence", "self_harm", "sexual")
        ),
        CheckConstraint("length(trim(provider)) > 0", name="ck_result_provider"),
        Index("ix_results_submission_date", "submission_id", "created_at", "id"),
    )
    id: Mapped[int] = mapped_column(
        Integer,
        CheckConstraint("id > 0", name="ck_moderation_results_id"),
        primary_key=True,
    )
    submission_id: Mapped[int] = mapped_column(
        ForeignKey("submissions.id", ondelete="RESTRICT")
    )
    hate_severity: Mapped[int] = mapped_column(Integer)
    violence_severity: Mapped[int] = mapped_column(Integer)
    self_harm_severity: Mapped[int] = mapped_column(Integer)
    sexual_severity: Mapped[int] = mapped_column(Integer)
    provider: Mapped[str] = mapped_column(String(80))
    raw_result: Mapped[dict[str, Any] | None] = mapped_column(JSON(none_as_null=True))
    submission: Mapped[Submission] = relationship(back_populates="results")


class ModerationDecision(Created, Base):
    __tablename__ = "moderation_decisions"
    __table_args__ = (
        CheckConstraint(
            "length(trim(reason)) > 0 AND length(trim(policy_version)) > 0",
            name="ck_decision_context",
        ),
        Index("ix_decisions_submission_date", "submission_id", "created_at", "id"),
        Index("ix_decisions_date", "created_at", "id"),
    )
    id: Mapped[int] = mapped_column(
        Integer,
        CheckConstraint("id > 0", name="ck_moderation_decisions_id"),
        primary_key=True,
    )
    submission_id: Mapped[int] = mapped_column(
        ForeignKey("submissions.id", ondelete="RESTRICT")
    )
    decision: Mapped[Decision] = mapped_column(enum_type(Decision))
    reason: Mapped[str] = mapped_column(Text)
    signal: Mapped[str | None] = mapped_column(String(80))
    policy_version: Mapped[str] = mapped_column(String(80))
    policy_snapshot: Mapped[dict[str, Any] | None] = mapped_column(
        JSON(none_as_null=True)
    )
    submission: Mapped[Submission] = relationship(back_populates="decisions")


class AIRewrite(Created, Base):
    __tablename__ = "ai_rewrites"
    __table_args__ = (
        CheckConstraint(
            "length(trim(original_text)) > 0 AND "
            "(rewritten_text IS NULL OR length(trim(rewritten_text)) > 0)",
            name="ck_rewrite_content",
        ),
        Index("ix_rewrites_submission_date", "submission_id", "created_at", "id"),
        UniqueConstraint("submission_id", "request_key", name="uq_rewrite_request"),
        Index(
            "uq_rewrite_pending",
            "submission_id",
            unique=True,
            sqlite_where=text(
                "rewrite_status = 'pending_validation' AND request_key IS NOT NULL"
            ),
            postgresql_where=text(
                "rewrite_status = 'pending_validation' AND request_key IS NOT NULL"
            ),
        ),
    )
    id: Mapped[int] = mapped_column(
        Integer, CheckConstraint("id > 0", name="ck_ai_rewrites_id"), primary_key=True
    )
    submission_id: Mapped[int] = mapped_column(
        ForeignKey("submissions.id", ondelete="RESTRICT")
    )
    original_text: Mapped[str] = mapped_column(Text)
    rewritten_text: Mapped[str | None] = mapped_column(Text)
    source_result_id: Mapped[int | None] = mapped_column(
        ForeignKey("moderation_results.id", ondelete="RESTRICT")
    )
    request_key: Mapped[str | None] = mapped_column(String(36))
    validation_result: Mapped[dict[str, Any] | None] = mapped_column(
        JSON(none_as_null=True)
    )
    rewrite_status: Mapped[RewriteStatus] = mapped_column(enum_type(RewriteStatus))
    submission: Mapped[Submission] = relationship(back_populates="rewrites")


class ReviewAction(Created, Base):
    __tablename__ = "review_actions"
    __table_args__ = (
        Index("ix_reviews_submission_date", "submission_id", "created_at", "id"),
        Index("ix_reviews_date", "created_at", "id"),
    )
    id: Mapped[int] = mapped_column(
        Integer,
        CheckConstraint("id > 0", name="ck_review_actions_id"),
        primary_key=True,
    )
    submission_id: Mapped[int] = mapped_column(
        ForeignKey("submissions.id", ondelete="RESTRICT")
    )
    moderator_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="RESTRICT"), index=True
    )
    action: Mapped[ReviewActionType] = mapped_column(enum_type(ReviewActionType))
    comments: Mapped[str | None] = mapped_column(Text)
    feedback: Mapped[list[str] | None] = mapped_column(JSON(none_as_null=True))
    submission: Mapped[Submission] = relationship(back_populates="review_actions")
