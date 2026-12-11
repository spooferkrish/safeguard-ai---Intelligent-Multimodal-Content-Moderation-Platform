"""Shared SQL expressions select original evidence once per submission."""

from sqlalchemy import and_, case, select
from sqlalchemy.sql.elements import Case
from sqlalchemy.sql.selectable import ScalarSelect

from app.models import ModerationResult, Submission
from app.models.types import Category


def latest_result_id() -> ScalarSelect[int]:
    return (
        select(ModerationResult.id)
        .where(ModerationResult.submission_id == Submission.id)
        .order_by(ModerationResult.created_at.desc(), ModerationResult.id.desc())
        .limit(1)
        .correlate(Submission)
        .scalar_subquery()
    )


def maximum_severity() -> Case[int]:
    columns = [
        getattr(ModerationResult, c.value.replace("-", "_") + "_severity")
        for c in Category
    ]
    return case(
        *[
            (and_(*(value >= other for other in columns)), value)
            for value in columns[:-1]
        ],
        else_=columns[-1],
    )
