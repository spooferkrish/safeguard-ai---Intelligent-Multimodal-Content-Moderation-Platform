"""Shared domain values and portable UTC timestamp storage."""

from datetime import UTC, datetime
from enum import StrEnum

from sqlalchemy import DateTime, Enum
from sqlalchemy.engine import Dialect
from sqlalchemy.types import TypeDecorator


class Role(StrEnum):
    ADMIN = "admin"
    MODERATOR = "moderator"
    USER = "user"


class ContentType(StrEnum):
    TEXT = "text"
    IMAGE = "image"


class Status(StrEnum):
    PENDING = "pending"
    PROCESSING = "processing"
    APPROVED = "approved"
    REVIEW = "review"
    BLOCKED = "blocked"
    FAILED = "failed"


class Decision(StrEnum):
    APPROVED = "approved"
    REVIEW = "review"
    BLOCKED = "blocked"


class Category(StrEnum):
    HATE = "hate"
    VIOLENCE = "violence"
    SELF_HARM = "self-harm"
    SEXUAL = "sexual"


class RewriteStatus(StrEnum):
    PENDING_VALIDATION = "pending_validation"
    VALIDATED = "validated"
    REJECTED = "rejected"
    ACCEPTED = "accepted"
    FAILED = "failed"


class ReviewActionType(StrEnum):
    APPROVE = "approve"
    REJECT = "reject"
    ESCALATE = "escalate"
    REQUEST_REVIEW = "request_review"


def enum_type(enum: type[StrEnum]) -> Enum:
    return Enum(
        enum,
        native_enum=False,
        create_constraint=True,
        validate_strings=True,
        values_callable=lambda values: [item.value for item in values],
        name=enum.__name__.lower(),
    )


def utc_now() -> datetime:
    return datetime.now(UTC)


class UTCDateTime(TypeDecorator[datetime]):
    """Persist UTC without an offset and restore it consistently on every dialect."""

    impl = DateTime
    cache_ok = True

    def process_bind_param(
        self, value: datetime | None, dialect: Dialect
    ) -> datetime | None:
        if value is None:
            return None
        if value.tzinfo is None or value.utcoffset() is None:
            raise ValueError("A timezone-aware timestamp is required")
        return value.astimezone(UTC).replace(tzinfo=None)

    def process_result_value(
        self, value: datetime | None, dialect: Dialect
    ) -> datetime | None:
        return value.replace(tzinfo=UTC) if value is not None else None
