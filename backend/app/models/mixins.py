"""Timestamps shared by persisted records."""

from datetime import datetime

from sqlalchemy.orm import Mapped, mapped_column

from app.models.types import UTCDateTime, utc_now


class Created:
    created_at: Mapped[datetime] = mapped_column(UTCDateTime(), default=utc_now)


class Updated(Created):
    updated_at: Mapped[datetime] = mapped_column(
        UTCDateTime(), default=utc_now, onupdate=utc_now
    )
