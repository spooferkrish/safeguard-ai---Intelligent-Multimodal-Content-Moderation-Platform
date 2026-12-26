"""Google subjects and one-use browser-bound authorization attempts."""

from datetime import datetime

from sqlalchemy import CheckConstraint, ForeignKey, String
from sqlalchemy.orm import Mapped, mapped_column

from app.database.base import Base
from app.models.mixins import Created
from app.models.types import UTCDateTime


class GoogleIdentity(Created, Base):
    __tablename__ = "google_identities"
    user_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="RESTRICT"), primary_key=True
    )
    subject: Mapped[str] = mapped_column(String(255), unique=True)


class OAuthFlow(Created, Base):
    __tablename__ = "oauth_flows"
    __table_args__ = (
        CheckConstraint(
            "purpose IN ('login', 'link', 'profile')", name="ck_oauth_flow_purpose"
        ),
    )
    state_hash: Mapped[str] = mapped_column(String(64), primary_key=True)
    browser_hash: Mapped[str] = mapped_column(String(64))
    nonce: Mapped[str] = mapped_column(String(128))
    verifier: Mapped[str] = mapped_column(String(128))
    purpose: Mapped[str] = mapped_column(String(16))
    return_path: Mapped[str] = mapped_column(String(2048))
    user_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"))
    session_id: Mapped[str | None] = mapped_column(String(36))
    username: Mapped[str | None] = mapped_column(String(80))
    expires_at: Mapped[datetime] = mapped_column(UTCDateTime(), index=True)
