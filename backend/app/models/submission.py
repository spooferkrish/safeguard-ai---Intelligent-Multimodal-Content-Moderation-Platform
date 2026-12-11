"""Submissions retain their owner and successive moderation artifacts."""

from __future__ import annotations

from typing import TYPE_CHECKING

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database.base import Base
from app.models.mixins import Updated
from app.models.types import ContentType, Status, enum_type

if TYPE_CHECKING:
    from app.models.moderation import (
        AIRewrite,
        ModerationDecision,
        ModerationResult,
        ReviewAction,
    )
    from app.models.user import User


class Submission(Updated, Base):
    __tablename__ = "submissions"
    __table_args__ = (
        CheckConstraint(
            "(content_type = 'text' AND original_text IS NOT NULL "
            "AND length(trim(original_text)) BETWEEN 1 AND 5000 AND "
            "image_path IS NULL)"
            " OR (content_type = 'image' AND image_path IS NOT NULL "
            "AND length(trim(image_path)) > 0 AND original_text IS "
            "NULL)",
            name="ck_submission_content",
        ),
        Index("ix_submissions_status_date", "status", "created_at", "id"),
        Index("ix_submissions_owner_date", "user_id", "created_at", "id"),
        Index("ix_submissions_date", "created_at", "id"),
        Index(
            "ix_submissions_owner_fingerprint", "user_id", "content_type", "fingerprint"
        ),
    )
    id: Mapped[int] = mapped_column(
        Integer, CheckConstraint("id > 0", name="ck_submissions_id"), primary_key=True
    )
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="RESTRICT"))
    content_type: Mapped[ContentType] = mapped_column(enum_type(ContentType))
    original_text: Mapped[str | None] = mapped_column(Text)
    image_path: Mapped[str | None] = mapped_column(String(1024))
    status: Mapped[Status] = mapped_column(enum_type(Status), default=Status.PENDING)
    language: Mapped[str | None] = mapped_column(String(3))
    context: Mapped[str | None] = mapped_column(Text)
    fingerprint: Mapped[str | None] = mapped_column(String(64))
    duplicate_detected: Mapped[bool] = mapped_column(
        Boolean, default=False, server_default="0"
    )
    user: Mapped[User] = relationship(back_populates="submissions")
    results: Mapped[list[ModerationResult]] = relationship(
        back_populates="submission", passive_deletes="all"
    )
    decisions: Mapped[list[ModerationDecision]] = relationship(
        back_populates="submission", passive_deletes="all"
    )
    rewrites: Mapped[list[AIRewrite]] = relationship(
        back_populates="submission", passive_deletes="all"
    )
    review_actions: Mapped[list[ReviewAction]] = relationship(
        back_populates="submission", passive_deletes="all"
    )
