"""Thin, typed read-only workspace routes."""

from datetime import date
from typing import Annotated

from fastapi import APIRouter, Depends, Path, Query
from fastapi.exceptions import RequestValidationError
from pydantic import ValidationError

from app.api.authentication import Admin, CurrentUser, Staff
from app.database.session import SessionDependency
from app.models.types import ContentType, Decision, Status
from app.schemas.workspace import (
    Filters,
    HistoryRead,
    Overview,
    Page,
    SubmissionDetail,
    SubmissionSummary,
)
from app.services import analytics, workspace

router = APIRouter(tags=["Workspace"])
RecordID = Annotated[int, Path(gt=0, le=9223372036854775807)]


def filters(
    limit: Annotated[int, Query(ge=1, le=100)] = 20,
    offset: Annotated[int, Query(ge=0, le=9223372036854775807)] = 0,
    from_date: date | None = None,
    to_date: date | None = None,
    status: Status | None = None,
    content_type: ContentType | None = None,
    decision: Decision | None = None,
) -> Filters:
    try:
        return Filters(
            limit=limit,
            offset=offset,
            from_date=from_date,
            to_date=to_date,
            status=status,
            content_type=content_type,
            decision=decision,
        )
    except ValidationError as exc:
        errors = [
            {
                "loc": ("query", "from_date"),
                "msg": "from_date must not follow to_date",
                "type": "value_error",
            }
        ]
        raise RequestValidationError(errors) from exc


FilterDependency = Annotated[Filters, Depends(filters)]


@router.get("/submissions", response_model=Page[SubmissionSummary])
def submissions(
    session: SessionDependency, query: FilterDependency, actor: CurrentUser
) -> Page[SubmissionSummary]:
    return workspace.list_submissions(session, query, owner_id=actor.id)


@router.get("/submissions/{record_id}", response_model=SubmissionDetail)
def submission(
    record_id: RecordID, session: SessionDependency, actor: CurrentUser
) -> SubmissionDetail:
    return workspace.get_submission(session, record_id, actor=actor)


@router.get("/moderation/history", response_model=Page[HistoryRead])
def history(
    session: SessionDependency, query: FilterDependency, actor: CurrentUser
) -> Page[HistoryRead]:
    return workspace.list_history(session, query, owner_id=actor.id)


@router.get("/analytics/overview", response_model=Overview)
def overview(
    session: SessionDependency, query: FilterDependency, actor: Admin
) -> Overview:
    return analytics.get_overview(session, query)


@router.get("/reviews", response_model=Page[SubmissionSummary])
def reviews(
    session: SessionDependency, query: FilterDependency, actor: Staff
) -> Page[SubmissionSummary]:
    return workspace.list_submissions(session, query, reviews=True)


@router.get("/reviews/{record_id}", response_model=SubmissionDetail)
def review(
    record_id: RecordID, session: SessionDependency, actor: Staff
) -> SubmissionDetail:
    return workspace.get_submission(session, record_id, reviews=True, actor=actor)
