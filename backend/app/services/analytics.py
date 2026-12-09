"""Analytics orchestration uses the same submission filter as list endpoints."""

from sqlalchemy.orm import Session

from app.repositories.analytics import overview
from app.schemas.workspace import Filters, Overview


def get_overview(session: Session, filters: Filters) -> Overview:
    return overview(session, filters)
