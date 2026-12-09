"""Aggregate source records without multiplying submissions by their history."""

from datetime import date

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models import ModerationResult, Submission
from app.models.types import ContentType, Status
from app.repositories.workspace import conditions
from app.schemas.workspace import Filters, Overview, TrendPoint

CATEGORIES = ("hate", "violence", "self_harm", "sexual")


def overview(session: Session, filters: Filters) -> Overview:
    clauses = conditions(filters)
    statuses = dict.fromkeys(Status, 0)
    types = dict.fromkeys(ContentType, 0)
    for status, content_type, count in session.execute(
        select(Submission.status, Submission.content_type, func.count())
        .where(*clauses)
        .group_by(Submission.status, Submission.content_type)
    ):
        statuses[status] += count
        types[content_type] += count

    latest = (
        select(ModerationResult.id)
        .where(ModerationResult.submission_id == Submission.id)
        .order_by(ModerationResult.created_at.desc(), ModerationResult.id.desc())
        .limit(1)
        .correlate(Submission)
        .scalar_subquery()
    )
    joined = (
        select(Submission.id)
        .outerjoin(ModerationResult, ModerationResult.id == latest)
        .where(*clauses)
    )
    unassessed = (
        session.scalar(
            select(func.count()).select_from(
                joined.where(ModerationResult.id.is_(None)).subquery()
            )
        )
        or 0
    )
    flags: dict[str, int] = {}
    for category in CATEGORIES:
        severity = getattr(ModerationResult, f"{category}_severity")
        flags[category.replace("_", "-")] = (
            session.scalar(
                select(func.count()).select_from(joined.where(severity > 0).subquery())
            )
            or 0
        )

    day = func.date(Submission.created_at)
    daily = session.execute(
        select(day, func.count()).where(*clauses).group_by(day).order_by(day)
    )
    return Overview(
        total=sum(statuses.values()),
        by_status=statuses,
        by_content_type=types,
        category_flags=flags,
        unassessed_count=unassessed,
        daily_submissions=[
            TrendPoint(date=date.fromisoformat(str(day)), total=count)
            for day, count in daily
        ],
    )
