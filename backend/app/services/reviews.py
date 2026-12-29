"""Serialized human decisions preserve evidence and append an action and audit."""

from sqlalchemy import update
from sqlalchemy.orm import Session

from app.core.security import AuthError, Principal
from app.models import AuditLog, ReviewAction, Submission
from app.models.types import Category, Role, Status, utc_now
from app.models.types import ReviewActionType as Action
from app.repositories import audits
from app.repositories import reviews as review_repository
from app.repositories import workspace as repository
from app.schemas.audits import AuditFilters, AuditRead
from app.schemas.reviews import (
    ReviewDecision,
    ReviewDetail,
    ReviewFilters,
    ReviewSummary,
    Submitter,
)
from app.schemas.workspace import Page
from app.services import review_rules, workspace
from app.services.auth import require_actor
from app.services.moderation_policy import SEXUAL_VIOLENCE_SIGNAL
from app.services.records import InvalidOperation, MissingRecord


def get_review(session: Session, actor: Principal, record_id: int) -> ReviewDetail:
    row = repository.detail(session, record_id, reviews=True, actor=actor)
    if row is None:
        raise MissingRecord("Review not found")
    latest = max(row.results, key=lambda r: (r.created_at, r.id), default=None)
    severity = (
        max(getattr(latest, c.value.replace("-", "_") + "_severity") for c in Category)
        if latest
        else None
    )
    decision = max(row.decisions, key=lambda d: (d.created_at, d.id), default=None)
    return ReviewDetail(
        **workspace.public_detail(row).model_dump(),
        submitter=Submitter(id=row.user.id, username=row.user.username),
        workflow=review_rules.workflow(
            row.status,
            row.review_actions,
            actor,
            severity,
            threat=decision is not None and decision.signal == SEXUAL_VIOLENCE_SIGNAL,
        ),
    )


def decide(
    session: Session, actor: Principal, record_id: int, body: ReviewDecision
) -> ReviewDetail:
    with session.begin():
        session.execute(
            update(Submission)
            .where(Submission.id == record_id)
            .values(
                id=Submission.id,
                updated_at=Submission.updated_at,
            )
        )
        user = require_actor(session, actor)
        if user.role not in {Role.ADMIN, Role.MODERATOR}:
            raise AuthError(403, "permission_denied")
        current_actor = Principal(user.id, user.role, actor.session_id)
        detail = get_review(session, current_actor, record_id)
        if detail.status != Status.REVIEW:
            raise InvalidOperation("Submission is no longer awaiting review")
        if body.expected_review_action_id != detail.workflow.latest_review_action_id:
            raise InvalidOperation(
                "Another review changed this submission; refresh first"
            )
        if body.action not in detail.workflow.allowed_actions:
            if body.action in {Action.ESCALATE, Action.REQUEST_REVIEW}:
                raise InvalidOperation("This handoff is already active or unavailable")
            raise AuthError(403, "permission_denied")
        row = session.get(Submission, record_id)
        assert row is not None
        previous = row.status
        row.status = (
            Status.APPROVED
            if body.action == Action.APPROVE
            else Status.BLOCKED
            if body.action == Action.REJECT
            else Status.REVIEW
        )
        row.updated_at = utc_now()
        action = ReviewAction(
            submission_id=record_id,
            moderator_id=user.id,
            action=body.action,
            comments=body.comments,
            feedback=body.feedback or None,
        )
        row.review_actions.append(action)
        session.flush()
        session.add(
            AuditLog(
                user_id=user.id,
                action=f"review.{body.action}",
                entity_type="submission",
                entity_id=str(record_id),
                event_metadata={
                    "review_action_id": action.id,
                    "previous_status": previous.value,
                    "status": row.status.value,
                    "feedback": body.feedback,
                },
            )
        )
    return get_review(session, current_actor, record_id)


def list_queue(session: Session, filters: ReviewFilters) -> Page[ReviewSummary]:
    return review_repository.queue(session, filters)


def audit_history(
    session: Session, actor: Principal, record_id: int, filters: AuditFilters
) -> Page[AuditRead]:
    get_review(session, actor, record_id)
    return audits.read(session, filters, submission_id=record_id)
