"""Analytics orchestration uses the same submission filter as list endpoints."""

from sqlalchemy.orm import Session

from app.repositories.analytics import overview, trends
from app.schemas.analytics import TrendFilters, Trends
from app.schemas.workspace import Filters, Overview


def get_overview(session: Session, filters: Filters) -> Overview:
    return overview(session, filters)


def get_trends(session: Session, filters: TrendFilters) -> Trends:
    return trends(session, filters)
