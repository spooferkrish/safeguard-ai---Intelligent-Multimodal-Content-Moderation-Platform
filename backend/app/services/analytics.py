"""Analytics orchestration uses the same submission filter as list endpoints."""

from sqlalchemy.orm import Session

from app.repositories.analytics import categories, moderators, overview, trends
from app.schemas.analytics import (
    CategoryAnalytics,
    ModeratorAnalytics,
    TrendFilters,
    Trends,
)
from app.schemas.workspace import Filters, Overview


def get_overview(session: Session, filters: Filters) -> Overview:
    return overview(session, filters)


def get_trends(session: Session, filters: TrendFilters) -> Trends:
    return trends(session, filters)


def get_categories(session: Session, filters: Filters) -> CategoryAnalytics:
    return categories(session, filters)


def get_moderators(session: Session, filters: Filters) -> ModeratorAnalytics:
    return moderators(session, filters)
