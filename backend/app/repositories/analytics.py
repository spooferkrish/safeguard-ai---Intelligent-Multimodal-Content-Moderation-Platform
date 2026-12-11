"""Aggregate source records without multiplying submissions by their history."""

from datetime import date, timedelta

from sqlalchemy import case, distinct, func, select
from sqlalchemy.orm import Session

from app.models import ModerationResult, ReviewAction, Submission, User
from app.models.types import Category, ContentType, ReviewActionType, Status
from app.repositories.moderation_evidence import latest_result_id, maximum_severity
from app.repositories.workspace import conditions
from app.schemas.analytics import (
    CategoryAnalytics,
    CategoryStats,
    ModeratorAnalytics,
    ModeratorStats,
    ReviewActivity,
    TrendBucket,
    TrendFilters,
    Trends,
)
from app.schemas.workspace import Filters, Overview, Page, TrendPoint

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


def categories(session: Session, filters: Filters) -> CategoryAnalytics:
    latest = latest_result_id()
    total, assessed = session.execute(
        select(func.count(Submission.id), func.count(ModerationResult.id))
        .select_from(Submission)
        .outerjoin(ModerationResult, ModerationResult.id == latest)
        .where(*conditions(filters))
    ).one()
    items = []
    for category in Category:
        severity = getattr(
            ModerationResult, category.value.replace("-", "_") + "_severity"
        )
        rows = session.execute(
            select(severity, func.count())
            .select_from(Submission)
            .join(ModerationResult, ModerationResult.id == latest)
            .where(*conditions(filters))
            .group_by(severity)
        )
        levels = dict.fromkeys(range(8), 0)
        levels.update({level: count for level, count in rows})
        items.append(
            CategoryStats(
                category=category,
                severity_counts=levels,
                flagged_count=sum(
                    count for score, count in levels.items() if score > 0
                ),
            )
        )
    return CategoryAnalytics(
        total_submissions=total,
        assessed_count=assessed,
        unassessed_count=total - assessed,
        items=items,
    )


def moderators(session: Session, filters: Filters) -> ModeratorAnalytics:
    clauses = []
    if filters.from_date:
        clauses.append(ReviewAction.created_at >= filters.start())
    if filters.to_date:
        clauses.append(ReviewAction.created_at <= filters.end())
    if filters.status:
        clauses.append(Submission.status == filters.status)
    if filters.content_type:
        clauses.append(Submission.content_type == filters.content_type)
    columns = [
        func.sum(case((ReviewAction.action == action, 1), else_=0)).label(action.value)
        for action in ReviewActionType
    ]
    grouped = (
        select(
            User.id,
            User.username,
            User.is_active,
            func.count(ReviewAction.id).label("actions"),
            func.count(distinct(ReviewAction.submission_id)).label("submissions"),
            *columns,
        )
        .join(ReviewAction, ReviewAction.moderator_id == User.id)
        .join(Submission, Submission.id == ReviewAction.submission_id)
        .where(*clauses)
        .group_by(User.id, User.username, User.is_active)
    )
    total = session.scalar(select(func.count()).select_from(grouped.subquery())) or 0
    rows = session.execute(
        grouped.order_by(func.count(ReviewAction.id).desc(), User.id)
        .limit(filters.limit)
        .offset(filters.offset)
    )
    items = [
        ModeratorStats(
            moderator_id=row.id,
            username=row.username,
            is_active=row.is_active,
            total_actions=row.actions,
            submissions_reviewed=row.submissions,
            action_counts={a: row._mapping[a.value] for a in ReviewActionType},
        )
        for row in rows
    ]
    recent = session.execute(
        select(ReviewAction, User.username)
        .join(User, User.id == ReviewAction.moderator_id)
        .join(Submission, Submission.id == ReviewAction.submission_id)
        .where(*clauses)
        .order_by(ReviewAction.created_at.desc(), ReviewAction.id.desc())
        .limit(10)
    )
    return ModeratorAnalytics(
        moderators=Page(
            items=items, total=total, limit=filters.limit, offset=filters.offset
        ),
        recent_actions=[
            ReviewActivity(
                id=row[0].id,
                moderator_id=row[0].moderator_id,
                moderator_username=row.username,
                submission_id=row[0].submission_id,
                action=row[0].action,
                created_at=row[0].created_at,
            )
            for row in recent
        ],
    )
