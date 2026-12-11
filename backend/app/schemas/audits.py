"""Sanitized audit rows deliberately omit raw metadata and credentials."""

from datetime import datetime
from typing import Literal

from pydantic import Field

from app.schemas.workspace import Filters, ReadModel


class AuditRead(ReadModel):
    id: int
    user_id: int | None
    actor_username: str | None = None
    action: str
    entity_type: str
    entity_id: str
    created_at: datetime


class AuditFilters(Filters):
    actor_id: int | None = Field(default=None, gt=0, le=9223372036854775807)
    action_prefix: (
        Literal[
            "auth.",
            "submission.",
            "moderation.",
            "rewrite.",
            "review.",
            "policy.",
            "admin.",
        ]
        | None
    ) = None
    entity_type: str | None = Field(default=None, min_length=1, max_length=80)
    entity_id: str | None = Field(default=None, min_length=1, max_length=80)
