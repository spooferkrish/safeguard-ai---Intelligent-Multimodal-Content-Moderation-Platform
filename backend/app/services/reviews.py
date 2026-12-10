"""Human decisions preserve Azure evidence and commit operational state atomically."""

from typing import Literal

from pydantic import Field
from sqlalchemy import update
from sqlalchemy.orm import Session

from app.core.security import AuthError, Principal
from app.models import AuditLog, ReviewAction, Submission
from app.models.types import ReviewActionType, Role, Status
from app.schemas.inputs import WriteInput
from app.schemas.workspace import SubmissionDetail
from app.services.auth import require_actor
from app.services.records import InvalidOperation
from app.services.workspace import get_submission


class ReviewDecision(WriteInput):
    action: Literal["approve", "reject"]
    comments: str | None = Field(default=None, max_length=5000)


def decide(
    session: Session, actor: Principal, record_id: int, body: ReviewDecision
) -> SubmissionDetail:
    target = Status.APPROVED if body.action == "approve" else Status.BLOCKED
    with session.begin():
        record = session.scalar(
            update(Submission)
            .where(
                Submission.id == record_id,
                Submission.status == Status.REVIEW,
            )
            .values(status=target)
            .returning(Submission.id)
        )
        user = require_actor(session, actor)
        if user.role not in {Role.ADMIN, Role.MODERATOR}:
            raise AuthError(403, "permission_denied")
        if record is None:
            raise InvalidOperation("Submission is no longer awaiting review")
        session.add(
            ReviewAction(
                submission_id=record_id,
                moderator_id=user.id,
                action=ReviewActionType(body.action),
                comments=body.comments,
            )
        )
        session.add(
            AuditLog(
                user_id=user.id,
                action=f"review.{body.action}",
                entity_type="submission",
                entity_id=str(record_id),
                event_metadata={"status": target.value},
            )
        )
    return get_submission(session, record_id, actor=actor)
