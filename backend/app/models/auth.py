"""Revocable JWT sessions and durable, privacy-conscious authentication limits."""

from datetime import datetime

from sqlalchemy import ForeignKey, Index, Integer, String
from sqlalchemy.orm import Mapped, mapped_column

from app.database.base import Base
from app.models.mixins import Created
from app.models.types import UTCDateTime


class AuthSession(Created, Base):
    __tablename__ = "auth_sessions"
    __table_args__ = (Index("ix_auth_sessions_expiry", "expires_at"),)
    id: Mapped[str] = mapped_column(String(36), primary_key=True)
    user_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="RESTRICT"), index=True
    )
    expires_at: Mapped[datetime] = mapped_column(UTCDateTime())


class AuthAttempt(Created, Base):
    __tablename__ = "auth_attempts"
    __table_args__ = (
        Index("ix_auth_attempt_identity", "kind", "identity_hash", "created_at"),
        Index("ix_auth_attempt_client", "kind", "client_hash", "created_at"),
        Index("ix_auth_attempt_expiry", "created_at"),
    )
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    kind: Mapped[str] = mapped_column(String(16))
    identity_hash: Mapped[str] = mapped_column(String(64))
    client_hash: Mapped[str] = mapped_column(String(64))
