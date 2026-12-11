"""Versioned policies and append-only operational audit records."""

from typing import Any

from sqlalchemy import (
    JSON,
    Boolean,
    CheckConstraint,
    ForeignKey,
    Index,
    Integer,
    String,
    UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column

from app.database.base import Base
from app.models.mixins import Created, Updated
from app.models.types import Category, enum_type


class ModerationPolicy(Updated, Base):
    __tablename__ = "moderation_policies"
    __table_args__ = (
        UniqueConstraint(
            "policy_version", "category", name="uq_policy_version_category"
        ),
        CheckConstraint(
            "length(trim(policy_name)) > 0 AND length(trim(policy_version)) > 0",
            name="ck_policy_names",
        ),
    )
    id: Mapped[int] = mapped_column(
        Integer,
        CheckConstraint("id > 0", name="ck_moderation_policies_id"),
        primary_key=True,
    )
    policy_name: Mapped[str] = mapped_column(String(120))
    policy_version: Mapped[str] = mapped_column(String(80))
    category: Mapped[Category] = mapped_column(enum_type(Category))
    thresholds: Mapped[dict[str, Any]] = mapped_column(JSON)
    is_active: Mapped[bool] = mapped_column(Boolean, default=False)


class AuditLog(Created, Base):
    __tablename__ = "audit_logs"
    __table_args__ = (
        CheckConstraint(
            "length(trim(action)) > 0 AND length(trim(entity_type)) "
            "> 0 AND length(trim(entity_id)) > 0",
            name="ck_audit_context",
        ),
        Index("ix_audit_entity_date", "entity_type", "entity_id", "created_at", "id"),
    )
    id: Mapped[int] = mapped_column(
        Integer, CheckConstraint("id > 0", name="ck_audit_logs_id"), primary_key=True
    )
    user_id: Mapped[int | None] = mapped_column(
        ForeignKey("users.id", ondelete="RESTRICT"), index=True
    )
    action: Mapped[str] = mapped_column(String(120))
    entity_type: Mapped[str] = mapped_column(String(80))
    entity_id: Mapped[str] = mapped_column(String(80))
    event_metadata: Mapped[dict[str, Any]] = mapped_column("metadata", JSON)


class PolicyRules(Base):
    __tablename__ = "policy_rules"
    version: Mapped[str] = mapped_column(String(80), primary_key=True)
    blocklist: Mapped[list[dict[str, str]]] = mapped_column(JSON)
