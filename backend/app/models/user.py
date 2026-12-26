"""User identities. Authentication is introduced in its own phase."""

from __future__ import annotations

from typing import TYPE_CHECKING

from sqlalchemy import Boolean, CheckConstraint, Integer, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database.base import Base
from app.models.mixins import Updated
from app.models.types import Role, enum_type

if TYPE_CHECKING:
    from app.models.google import GoogleIdentity
    from app.models.submission import Submission


class User(Updated, Base):
    __tablename__ = "users"
    __table_args__ = (
        CheckConstraint(
            "length(username) BETWEEN 2 AND 80 AND username = lower(trim(username))",
            name="ck_username_normalized",
        ),
        CheckConstraint(
            "length(email) BETWEEN 3 AND 254 AND email = lower(trim(email))",
            name="ck_email_normalized",
        ),
        CheckConstraint("length(trim(password_hash)) > 0", name="ck_password_hash"),
    )
    id: Mapped[int] = mapped_column(
        Integer, CheckConstraint("id > 0", name="ck_users_id"), primary_key=True
    )
    username: Mapped[str] = mapped_column(String(80), unique=True)
    email: Mapped[str] = mapped_column(String(254), unique=True)
    password_hash: Mapped[str | None] = mapped_column(String(512), nullable=True)
    role: Mapped[Role] = mapped_column(enum_type(Role), default=Role.USER)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    google_identity: Mapped[GoogleIdentity | None] = relationship(uselist=False)

    @property
    def has_password(self) -> bool:
        return self.password_hash is not None

    @property
    def google_linked(self) -> bool:
        return self.google_identity is not None

    submissions: Mapped[list[Submission]] = relationship(
        back_populates="user", passive_deletes="all"
    )
