"""Database-backed filtering, stable pagination and eager detail loading."""

from sqlalchemy import Select, func, or_, select
from sqlalchemy.orm import Session, selectinload
from sqlalchemy.sql.elements import ColumnElement

from app.core.security import Principal
from app.models import ModerationDecision, Submission
from app.models.types import Decision, Role, Status
from app.schemas.workspace import Filters


def conditions(
    filters: Filters, owner_id: int | None = None
) -> list[ColumnElement[bool]]:
    clauses: list[ColumnElement[bool]] = []
    if owner_id is not None:
        clauses.append(Submission.user_id == owner_id)
    if filters.from_date:
        clauses.append(Submission.created_at >= filters.start())
    if filters.to_date:
        clauses.append(Submission.created_at <= filters.end())
    if filters.status:
        clauses.append(Submission.status == filters.status)
    if filters.content_type:
        clauses.append(Submission.content_type == filters.content_type)
    return clauses


def submissions(
    session: Session,
    filters: Filters,
    *,
    reviews: bool = False,
    owner_id: int | None = None,
) -> tuple[list[Submission], int]:
    clauses = conditions(filters, owner_id)
    if reviews:
        clauses.append(Submission.status == Status.REVIEW)
    statement = select(Submission).where(*clauses)
    total = session.scalar(select(func.count()).select_from(statement.subquery())) or 0
    order = (
        (Submission.created_at, Submission.id)
        if reviews
        else (Submission.created_at.desc(), Submission.id.desc())
    )
    return list(
        session.scalars(
            statement.order_by(*order).limit(filters.limit).offset(filters.offset)
        )
    ), total


def detail(
    session: Session,
    record_id: int,
    *,
    reviews: bool = False,
    actor: Principal | None = None,
) -> Submission | None:
    statement: Select[tuple[Submission]] = select(Submission).where(
        Submission.id == record_id
    )
    flagged = (
        select(ModerationDecision.id)
        .where(
            ModerationDecision.submission_id == Submission.id,
            ModerationDecision.decision.in_([Decision.REVIEW, Decision.BLOCKED]),
        )
        .exists()
    )
    if actor is not None and actor.role != Role.ADMIN:
        scope = Submission.user_id == actor.id
        if actor.role == Role.MODERATOR:
            scope = or_(scope, flagged)
        statement = statement.where(scope)
    if reviews:
        statement = statement.where(flagged)
    return session.scalar(
        statement.options(
            selectinload(Submission.results),
            selectinload(Submission.decisions),
            selectinload(Submission.rewrites),
            selectinload(Submission.review_actions),
        )
    )


def history(
    session: Session, filters: Filters, owner_id: int | None = None
) -> tuple[list[ModerationDecision], int]:
    statement = (
        select(ModerationDecision)
        .join(Submission)
        .where(*conditions(filters, owner_id))
    )
    if filters.decision:
        statement = statement.where(ModerationDecision.decision == filters.decision)
    total = session.scalar(select(func.count()).select_from(statement.subquery())) or 0
    rows = session.scalars(
        statement.order_by(
            ModerationDecision.created_at.desc(), ModerationDecision.id.desc()
        )
        .limit(filters.limit)
        .offset(filters.offset)
        .options(selectinload(ModerationDecision.submission))
    )
    return list(rows), total
