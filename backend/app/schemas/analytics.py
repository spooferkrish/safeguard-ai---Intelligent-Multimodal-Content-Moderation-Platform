"""Bounded daily trends and real aggregate analytics contracts."""

from datetime import date, datetime, timedelta
from typing import Self

from pydantic import BaseModel, model_validator

from app.models.types import Category, ReviewActionType, Status, utc_now
from app.schemas.workspace import Filters, Page


class TrendFilters(Filters):
    @model_validator(mode="after")
    def bounded_days(self) -> Self:
        self.to_date = self.to_date or utc_now().date()
        self.from_date = self.from_date or self.to_date - timedelta(days=29)
        if not 0 <= (self.to_date - self.from_date).days <= 365:
            raise ValueError(
                "Daily trends require an ordered range of at most 366 days"
            )
        return self


class TrendBucket(BaseModel):
    date: date
    total: int
    by_status: dict[Status, int]


class Trends(BaseModel):
    from_date: date
    to_date: date
    items: list[TrendBucket]


class CategoryStats(BaseModel):
    category: Category
    flagged_count: int
    severity_counts: dict[int, int]


class CategoryAnalytics(BaseModel):
    total_submissions: int
    assessed_count: int
    unassessed_count: int
    items: list[CategoryStats]


class ModeratorStats(BaseModel):
    moderator_id: int
    username: str
    is_active: bool
    total_actions: int
    submissions_reviewed: int
    action_counts: dict[ReviewActionType, int]


class ReviewActivity(BaseModel):
    id: int
    moderator_id: int
    moderator_username: str
    submission_id: int
    action: ReviewActionType
    created_at: datetime


class ModeratorAnalytics(BaseModel):
    moderators: Page[ModeratorStats]
    recent_actions: list[ReviewActivity]
