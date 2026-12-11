"""SQL-scoped audit reads include linked rewrites without leaking unrelated events."""

from sqlalchemy import String, and_, cast, func, or_, select
from sqlalchemy.orm import Session

from app.models import AIRewrite, AuditLog, User
from app.schemas.audits import AuditFilters, AuditRead
from app.schemas.workspace import Filters, Page


def read(
    session: Session, filters: Filters, *, submission_id: int | None = None
) -> Page[AuditRead]:
    clauses = []
    if filters.from_date:
        clauses.append(AuditLog.created_at >= filters.start())
    if filters.to_date:
        clauses.append(AuditLog.created_at <= filters.end())
    if isinstance(filters, AuditFilters):
        if filters.actor_id:
            clauses.append(AuditLog.user_id == filters.actor_id)
        if filters.action_prefix:
            clauses.append(
                AuditLog.action.startswith(filters.action_prefix, autoescape=True)
            )
        if filters.entity_type:
            clauses.append(AuditLog.entity_type == filters.entity_type)
        if filters.entity_id:
            clauses.append(AuditLog.entity_id == filters.entity_id)
    if submission_id is not None:
        rewrites = select(cast(AIRewrite.id, String)).where(
            AIRewrite.submission_id == submission_id
        )
        clauses.append(
            or_(
                and_(
                    AuditLog.entity_type == "submission",
                    AuditLog.entity_id == str(submission_id),
                ),
                and_(
                    AuditLog.entity_type == "rewrite", AuditLog.entity_id.in_(rewrites)
                ),
            )
        )
    total = (
        session.scalar(select(func.count()).select_from(AuditLog).where(*clauses)) or 0
    )
    rows = session.execute(
        select(AuditLog, User.username.label("actor_username"))
        .outerjoin(User, User.id == AuditLog.user_id)
        .where(*clauses)
        .order_by(AuditLog.created_at.desc(), AuditLog.id.desc())
        .limit(filters.limit)
        .offset(filters.offset)
    )
    return Page(
        items=[
            AuditRead.model_validate(
                {
                    **AuditRead.model_validate(row[0]).model_dump(),
                    "actor_username": row.actor_username,
                }
            )
            for row in rows
        ],
        total=total,
        limit=filters.limit,
        offset=filters.offset,
    )
