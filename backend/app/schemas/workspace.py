"""Public read contracts deliberately omit persistence-only and secret fields."""

from datetime import UTC, date, datetime, time
from typing import Any, Literal, Self, TypeVar

from pydantic import BaseModel, ConfigDict, Field, model_validator

from app.models.types import (
    ContentType,
    Decision,
    ReviewActionType,
    RewriteStatus,
    Status,
)
from app.schemas.inputs import PositiveID, Severity

T = TypeVar("T")
FeedbackTag = Literal[
    "false_positive", "false_negative", "language_issue", "missing_context"
]


class ReadModel(BaseModel):
    model_config = ConfigDict(from_attributes=True)


class Page[T](BaseModel):
    items: list[T]
    total: int
    limit: int
    offset: int


class Filters(BaseModel):
    limit: int = Field(default=20, ge=1, le=100)
    offset: int = Field(default=0, ge=0, le=9223372036854775807)
    from_date: date | None = None
    to_date: date | None = None
    status: Status | None = None
    content_type: ContentType | None = None
    decision: Decision | None = None

    @model_validator(mode="after")
    def ordered(self) -> Self:
        if self.from_date and self.to_date and self.from_date > self.to_date:
            raise ValueError("from_date must not follow to_date")
        return self

    def start(self) -> datetime | None:
        return (
            datetime.combine(self.from_date, time.min, UTC) if self.from_date else None
        )

    def end(self) -> datetime | None:
        return datetime.combine(self.to_date, time.max, UTC) if self.to_date else None


class SubmissionSummary(ReadModel):
    id: PositiveID
    user_id: PositiveID
    content_type: ContentType
    status: Status
    created_at: datetime
    updated_at: datetime


class ResultRead(ReadModel):
    id: PositiveID
    submission_id: PositiveID
    hate_severity: Severity
    violence_severity: Severity
    self_harm_severity: Severity
    sexual_severity: Severity
    provider: str
    created_at: datetime


class DecisionRead(ReadModel):
    id: PositiveID
    submission_id: PositiveID
    decision: Decision
    reason: str
    signal: str | None = None
    policy_version: str
    policy_snapshot: dict[str, Any] | None = None
    created_at: datetime


class RewriteRead(ReadModel):
    id: PositiveID
    submission_id: PositiveID
    original_text: str
    rewritten_text: str | None
    rewrite_status: RewriteStatus
    created_at: datetime


class ReviewRead(ReadModel):
    id: PositiveID
    submission_id: PositiveID
    moderator_id: PositiveID
    action: ReviewActionType
    comments: str | None
    feedback: list[FeedbackTag] | None = None
    created_at: datetime


class SubmissionDetail(SubmissionSummary):
    language: str | None = None
    context: str | None = None
    duplicate_detected: bool = False
    original_text: str | None
    image_available: bool
    results: list[ResultRead]
    decisions: list[DecisionRead]
    rewrites: list[RewriteRead]
    review_actions: list[ReviewRead]


class HistoryRead(DecisionRead):
    submission: SubmissionSummary


class TrendPoint(BaseModel):
    date: date
    total: int


class Overview(BaseModel):
    total: int
    by_status: dict[Status, int]
    by_content_type: dict[ContentType, int]
    category_flags: dict[str, int]
    unassessed_count: int
    high_risk_count: int
    daily_submissions: list[TrendPoint]
