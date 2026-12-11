"""Aggregate source records without multiplying submissions by their history."""

from datetime import date, timedelta

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models import ModerationResult, Submission
from app.models.types import ContentType, Status
from app.repositories.moderation_evidence import latest_result_id, maximum_severity
from app.repositories.workspace import conditions
from app.schemas.analytics import TrendBucket, TrendFilters, Trends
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

    latest = latest_result_id()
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
        high_risk_count=session.scalar(
            select(func.count()).select_from(
                joined.where(maximum_severity() >= 6).subquery()
            )
        )
        or 0,
        daily_submissions=[
            TrendPoint(date=date.fromisoformat(str(day)), total=count)
            for day, count in daily
        ],
    )


def trends(session: Session, filters: TrendFilters) -> Trends:
    assert filters.from_date is not None and filters.to_date is not None
    grouped = session.execute(
        select(func.date(Submission.created_at), Submission.status, func.count())
        .where(*conditions(filters))
        .group_by(func.date(Submission.created_at), Submission.status)
    )
    counts: dict[str, dict[Status, int]] = {}
    for day, status, count in grouped:
        counts.setdefault(str(day), {})[status] = count
    days = [
        filters.from_date + timedelta(days=offset)
        for offset in range((filters.to_date - filters.from_date).days + 1)
    ]
    items = []
    for day in days:
        statuses = dict.fromkeys(Status, 0)
        statuses.update(counts.get(day.isoformat(), {}))
        items.append(
            TrendBucket(date=day, total=sum(statuses.values()), by_status=statuses)
        )
    return Trends(from_date=filters.from_date, to_date=filters.to_date, items=items)
