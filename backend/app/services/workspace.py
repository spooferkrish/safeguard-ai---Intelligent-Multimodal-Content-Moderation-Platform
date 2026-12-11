"""Read orchestration returns explicit public DTOs."""

from sqlalchemy.orm import Session

from app.core.security import Principal
from app.models import Submission
from app.repositories import workspace
from app.schemas.workspace import (
    DecisionRead,
    Filters,
    HistoryRead,
    Page,
    ResultRead,
    ReviewRead,
    RewriteRead,
    SubmissionDetail,
    SubmissionSummary,
)
from app.services.records import MissingRecord
from app.services.rewrite_visibility import validated_evidence


def list_submissions(
    session: Session,
    filters: Filters,
    *,
    reviews: bool = False,
    owner_id: int | None = None,
) -> Page[SubmissionSummary]:
    rows, total = workspace.submissions(
        session, filters, reviews=reviews, owner_id=owner_id
    )
    return Page(
        items=[SubmissionSummary.model_validate(row) for row in rows],
        total=total,
        limit=filters.limit,
        offset=filters.offset,
    )


def public_detail(row: Submission) -> SubmissionDetail:
    def order(
        record: ResultRead | DecisionRead | RewriteRead | ReviewRead,
    ) -> tuple[object, int]:
        return record.created_at, record.id

    return SubmissionDetail(
        **SubmissionSummary.model_validate(row).model_dump(),
        original_text=row.original_text,
        language=row.language,
        context=row.context,
        duplicate_detected=row.duplicate_detected,
        image_available=row.image_path is not None,
        results=sorted(
            [ResultRead.model_validate(item) for item in row.results], key=order
        ),
        decisions=sorted(
            [DecisionRead.model_validate(item) for item in row.decisions], key=order
        ),
        rewrites=sorted(
            [
                RewriteRead.model_validate(item).model_copy(
                    update={
                        "rewritten_text": item.rewritten_text
                        if validated_evidence(item) is not None
                        else None,
                    }
                )
                for item in row.rewrites
            ],
            key=order,
        ),
        review_actions=sorted(
            [ReviewRead.model_validate(item) for item in row.review_actions], key=order
        ),
    )


def get_submission(
    session: Session,
    record_id: int,
    *,
    reviews: bool = False,
    actor: Principal | None = None,
) -> SubmissionDetail:
    row = workspace.detail(session, record_id, reviews=reviews, actor=actor)
    if row is None:
        raise MissingRecord("Review not found" if reviews else "Submission not found")
    return public_detail(row)


def list_history(
    session: Session, filters: Filters, owner_id: int | None = None
) -> Page[HistoryRead]:
    rows, total = workspace.history(session, filters, owner_id)
    return Page(
        items=[
            HistoryRead(
                **DecisionRead.model_validate(row).model_dump(),
                submission=SubmissionSummary.model_validate(row.submission),
            )
            for row in rows
        ],
        total=total,
        limit=filters.limit,
        offset=filters.offset,
    )
