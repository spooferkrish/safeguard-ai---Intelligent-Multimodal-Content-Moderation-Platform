"""Bounded daily trends and real aggregate analytics contracts."""

from datetime import date, timedelta
from typing import Self

from pydantic import BaseModel, model_validator

from app.models.types import Status, utc_now
from app.schemas.workspace import Filters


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
