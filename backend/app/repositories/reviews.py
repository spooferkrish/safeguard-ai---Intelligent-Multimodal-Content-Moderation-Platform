"""Queue filtering and ordering happen in SQL before stable pagination."""

from sqlalchemy import case, func, select
from sqlalchemy.orm import Session

from app.models import (
    ModerationDecision,
    ModerationResult,
    ReviewAction,
    Submission,
    User,
)
from app.models.types import Category, ReviewActionType, Status
from app.repositories.moderation_evidence import latest_result_id, maximum_severity
from app.repositories.workspace import conditions
from app.schemas.reviews import ReviewFilters, ReviewSummary
from app.schemas.workspace import Page, SubmissionSummary
from app.services.moderation_policy import SEXUAL_VIOLENCE_SIGNAL


def queue(session: Session, filters: ReviewFilters) -> Page[ReviewSummary]:
    latest_action = (
        select(ReviewAction.action)
        .where(ReviewAction.submission_id == Submission.id)
        .order_by(ReviewAction.id.desc())
        .limit(1)
        .correlate(Submission)
        .scalar_subquery()
    )
    stage = case(
        (latest_action == ReviewActionType.ESCALATE, "escalated"),
        (latest_action == ReviewActionType.REQUEST_REVIEW, "second_review"),
        else_="standard",
    )
    maximum = maximum_severity()
    latest_signal = (
        select(ModerationDecision.signal)
        .where(ModerationDecision.submission_id == Submission.id)
        .order_by(ModerationDecision.created_at.desc(), ModerationDecision.id.desc())
        .limit(1)
        .correlate(Submission)
        .scalar_subquery()
    )
    rank = case(
        (stage == "escalated", 2),
        (stage == "second_review", 1),
        (latest_signal == SEXUAL_VIOLENCE_SIGNAL, 1),
        (maximum >= 6, 1),
        else_=0,
    )
    priority = case((rank == 2, "urgent"), (rank == 1, "high"), else_="normal")
    columns = [
        getattr(ModerationResult, c.value.replace("-", "_") + "_severity")
        for c in Category
    ]
    statement = (
        select(
            Submission,
            User.username,
            ModerationResult.id.label("result_id"),
            stage.label("stage"),
            priority.label("priority"),
            *columns,
        )
        .join(User, User.id == Submission.user_id)
        .outerjoin(ModerationResult, ModerationResult.id == latest_result_id())
        .where(Submission.status == Status.REVIEW, *conditions(filters))
    )
    if filters.user_id:
        statement = statement.where(Submission.user_id == filters.user_id)
    if filters.category:
        statement = statement.where(
            getattr(
                ModerationResult, filters.category.value.replace("-", "_") + "_severity"
            )
            > 0
        )
    if filters.stage:
        statement = statement.where(stage == filters.stage)
    if filters.priority:
        statement = statement.where(priority == filters.priority)
    total = session.scalar(select(func.count()).select_from(statement.subquery())) or 0
    order = {
        "priority": (rank.desc(), Submission.created_at, Submission.id),
        "severity": (
            case((ModerationResult.id.is_(None), 1), else_=0),
            maximum.desc(),
            Submission.created_at,
            Submission.id,
        ),
        "oldest": (Submission.created_at, Submission.id),
        "newest": (Submission.created_at.desc(), Submission.id.desc()),
    }[filters.sort]
    rows = session.execute(
        statement.order_by(*order).limit(filters.limit).offset(filters.offset)
    )
    items = []
    for row in rows:
        submission = row[0]
        scores = (
            {c: row[index + 5] for index, c in enumerate(Category)}
            if row.result_id is not None
            else None
        )
        items.append(
            ReviewSummary.model_validate(
                {
                    **SubmissionSummary.model_validate(submission).model_dump(),
                    "submitter": {"id": submission.user_id, "username": row.username},
                    "stage": row.stage,
                    "priority": row.priority,
                    "scores": scores,
                    "detected_categories": [
                        c for c in Category if scores is not None and scores[c] > 0
                    ],
                }
            )
        )
    return Page(items=items, total=total, limit=filters.limit, offset=filters.offset)
