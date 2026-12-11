"""Rewrite evidence and serialization of short SQLite write transactions."""

from typing import Any

from sqlalchemy import select, update
from sqlalchemy.orm import Session

from app.models import AIRewrite, AuditLog, ModerationResult, Submission
from app.models.types import RewriteStatus


def lock_submission(
    session: Session, record_id: int, user_id: int
) -> Submission | None:
    # Acquire the writer lock before reads; avoid SQLite read-to-write upgrade races.
    found = session.scalar(
        update(Submission)
        .where(Submission.id == record_id, Submission.user_id == user_id)
        .values(id=Submission.id, updated_at=Submission.updated_at)
        .returning(Submission.id)
    )
    return session.get(Submission, found) if found is not None else None


def source(session: Session, record_id: int) -> ModerationResult | None:
    return session.scalar(
        select(ModerationResult)
        .where(ModerationResult.submission_id == record_id)
        .order_by(ModerationResult.created_at.desc(), ModerationResult.id.desc())
        .limit(1)
    )


def attempts(session: Session, record_id: int) -> list[AIRewrite]:
    return list(
        session.scalars(
            select(AIRewrite)
            .where(
                AIRewrite.submission_id == record_id, AIRewrite.request_key.is_not(None)
            )
            .order_by(AIRewrite.id.desc())
        )
    )


def audit(
    session: Session,
    row: AIRewrite,
    user_id: int | None,
    action: str,
    metadata: dict[str, Any],
) -> None:
    session.add(
        AuditLog(
            user_id=user_id,
            action=f"rewrite.{action}",
            entity_type="rewrite",
            entity_id=str(row.id),
            event_metadata=metadata,
        )
    )


def interrupted(session: Session) -> list[AIRewrite]:
    return list(
        session.scalars(
            select(AIRewrite).where(
                AIRewrite.rewrite_status == RewriteStatus.PENDING_VALIDATION,
                AIRewrite.request_key.is_not(None),
            )
        )
    )
