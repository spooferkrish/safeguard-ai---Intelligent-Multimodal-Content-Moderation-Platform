"""Thin, typed read-only workspace routes."""

from datetime import date
from pathlib import Path as FilePath
from typing import Annotated, cast

from fastapi import APIRouter, Depends, Path, Query, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import FileResponse
from pydantic import ValidationError

from app.api.authentication import Admin, CurrentUser, Staff
from app.core.config import Settings
from app.database.session import SessionDependency
from app.models.types import ContentType, Decision, Status
from app.repositories import workspace as repository
from app.schemas.audits import AuditFilters, AuditRead
from app.schemas.reviews import ReviewDetail, ReviewFilters, ReviewSummary
from app.schemas.workspace import (
    Filters,
    HistoryRead,
    Overview,
    Page,
    SubmissionDetail,
    SubmissionSummary,
)
from app.services import analytics, workspace
from app.services import reviews as review_service
from app.services.records import MissingRecord
from app.services.reviews import ReviewDecision
from app.services.reviews import decide as decide_review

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


@router.get("/submissions/{record_id}/image", response_class=FileResponse)
def image_evidence(
    record_id: RecordID,
    request: Request,
    actor: CurrentUser,
    session: SessionDependency,
) -> FileResponse:
    row = repository.detail(session, record_id, actor=actor)
    if row is None or row.image_path is None:
        raise MissingRecord("Image not found")
    root = cast(Settings, request.app.state.settings).upload_directory.resolve()
    path = (root / FilePath(row.image_path)).resolve()
    if (
        not path.is_relative_to(root)
        or not path.is_file()
        or path.suffix not in {".png", ".jpg"}
    ):
        raise MissingRecord("Image not found")
    return FileResponse(
        path,
        media_type="image/png" if path.suffix == ".png" else "image/jpeg",
        headers={"Cache-Control": "no-store", "X-Content-Type-Options": "nosniff"},
    )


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


@router.get("/reviews", response_model=Page[ReviewSummary])
def reviews(
    session: SessionDependency, query: Annotated[ReviewFilters, Query()], actor: Staff
) -> Page[ReviewSummary]:
    return review_service.list_queue(session, query)


@router.get("/reviews/{record_id}", response_model=ReviewDetail)
def review(
    record_id: RecordID, session: SessionDependency, actor: Staff
) -> ReviewDetail:
    return review_service.get_review(session, actor, record_id)


@router.post("/reviews/{record_id}/decision", response_model=ReviewDetail)
def review_decision(
    record_id: RecordID, body: ReviewDecision, actor: Staff, session: SessionDependency
) -> ReviewDetail:
    return decide_review(session, actor, record_id, body)


@router.get("/reviews/{record_id}/audit-logs", response_model=Page[AuditRead])
def review_audit_history(
    record_id: RecordID,
    actor: Staff,
    session: SessionDependency,
    query: Annotated[AuditFilters, Query()],
) -> Page[AuditRead]:
    return review_service.audit_history(session, actor, record_id, query)
