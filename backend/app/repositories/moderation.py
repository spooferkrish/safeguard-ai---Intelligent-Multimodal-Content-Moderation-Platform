"""Atomic persistence operations for synchronous moderation workflows."""

from hashlib import sha256

from sqlalchemy import select, update
from sqlalchemy.orm import Session

from app.integrations.content_safety import Analysis
from app.models import (
    AuditLog,
    ModerationDecision,
    ModerationPolicy,
    ModerationResult,
    Submission,
    User,
)
from app.models.types import Category, ContentType, Status
from app.services.moderation_policy import Evaluation, PolicySnapshot


def active_policies(session: Session) -> list[ModerationPolicy]:
    return list(
        session.scalars(
            select(ModerationPolicy).where(ModerationPolicy.is_active.is_(True))
        )
    )


def operator(session: Session, user_id: int) -> User | None:
    return session.get(User, user_id)


def begin_submission(
    session: Session,
    user_id: int,
    kind: ContentType,
    text: str | None,
    image_path: str | None,
) -> Submission:
    record = Submission(
        user_id=user_id,
        content_type=kind,
        original_text=text,
        image_path=image_path,
        status=Status.PROCESSING,
    )
    session.add(record)
    session.flush()
    session.add(
        AuditLog(
            user_id=user_id,
            action="submission.created",
            entity_type="submission",
            entity_id=str(record.id),
            event_metadata={"content_type": kind},
        )
    )
    return record


def mark_duplicate(session: Session, record: Submission, fingerprint: str) -> None:
    record.duplicate_detected = (
        session.scalar(
            select(Submission.id)
            .where(
                Submission.user_id == record.user_id,
                Submission.content_type == record.content_type,
                Submission.fingerprint == fingerprint,
                Submission.id != record.id,
            )
            .limit(1)
        )
        is not None
    )
    record.fingerprint = fingerprint


def complete(
    session: Session,
    record_id: int,
    analysis: Analysis,
    policy: PolicySnapshot,
    evaluation: Evaluation,
    *,
    source_text: str | None = None,
) -> None:
    record = session.get(Submission, record_id)
    if record is None or record.status != Status.PROCESSING:
        raise ValueError("Submission is not processing")
    session.add(
        ModerationResult(
            submission_id=record_id,
            provider=analysis.provider,
            raw_result={
                **analysis.raw_result,
                **(
                    {"source_text_sha256": sha256(source_text.encode()).hexdigest()}
                    if source_text is not None
                    else {}
                ),
            },
            hate_severity=analysis.severities[Category.HATE],
            violence_severity=analysis.severities[Category.VIOLENCE],
            self_harm_severity=analysis.severities[Category.SELF_HARM],
            sexual_severity=analysis.severities[Category.SEXUAL],
        )
    )
    append_policy_decision(session, record, policy, evaluation)
    session.add(
        AuditLog(
            user_id=record.user_id,
            action="moderation.completed",
            entity_type="submission",
            entity_id=str(record_id),
            event_metadata={
                "provider": analysis.provider,
                "policy_version": policy.version,
                "decision": evaluation.decision.value,
            },
        )
    )
    session.flush()


def append_policy_decision(
    session: Session, record: Submission, policy: PolicySnapshot, evaluation: Evaluation
) -> None:
    session.add(
        ModerationDecision(
            submission_id=record.id,
            decision=evaluation.decision,
            reason=evaluation.reason,
            signal=evaluation.signal,
            policy_version=policy.version,
            policy_snapshot=policy.model_dump(mode="json"),
        )
    )
    record.status = Status(evaluation.decision.value)


def fail(
    session: Session, record_id: int, code: str, *, actor_id: int | None = None
) -> None:
    record = session.get(Submission, record_id)
    if record is not None and record.status == Status.PROCESSING:
        record.status = Status.FAILED
        session.add(
            AuditLog(
                user_id=actor_id,
                action="moderation.failed",
                entity_type="submission",
                entity_id=str(record_id),
                event_metadata={"code": code},
            )
        )
        session.flush()


def policy_versions(session: Session, version: str) -> list[ModerationPolicy]:
    return list(
        session.scalars(
            select(ModerationPolicy).where(ModerationPolicy.policy_version == version)
        )
    )


def activate(session: Session, version: str) -> None:
    session.execute(update(ModerationPolicy).values(is_active=False))
    session.execute(
        update(ModerationPolicy)
        .where(ModerationPolicy.policy_version == version)
        .values(is_active=True)
    )


def local_operator(session: Session) -> User | None:
    return session.scalar(select(User).where(User.username == "local-moderation"))


def interrupted(session: Session) -> list[int]:
    return list(
        session.scalars(
            select(Submission.id).where(Submission.status == Status.PROCESSING)
        )
    )
