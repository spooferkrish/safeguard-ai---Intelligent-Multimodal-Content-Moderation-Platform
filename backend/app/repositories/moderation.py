"""Atomic persistence operations for synchronous moderation workflows."""

from sqlalchemy import select, update
from sqlalchemy.orm import Session

from app.models import AuditLog, ModerationDecision, ModerationPolicy, ModerationResult, Submission, User
from app.models.types import ContentType, Status
from app.integrations.content_safety import Analysis
from app.services.moderation_policy import PolicySnapshot, evaluate


def active_policies(session: Session) -> list[ModerationPolicy]:
    return list(session.scalars(select(ModerationPolicy).where(ModerationPolicy.is_active.is_(True))))


def operator(session: Session, user_id: int) -> User | None:
    return session.get(User, user_id)


def begin_submission(session: Session, user_id: int, kind: ContentType, text: str | None, image_path: str | None) -> Submission:
    record = Submission(user_id=user_id, content_type=kind, original_text=text,
                        image_path=image_path, status=Status.PROCESSING)
    session.add(record)
    session.flush()
    return record


def complete(session: Session, record_id: int, analysis: Analysis, policy: PolicySnapshot) -> None:
    record = session.get(Submission, record_id)
    if record is None or record.status != Status.PROCESSING:
        raise ValueError("Submission is not processing")
    decision, reason = evaluate(analysis, policy)
    session.add(ModerationResult(
        submission_id=record_id, provider=analysis.provider, raw_result=analysis.raw_result,
        hate_severity=analysis.severities["hate"], violence_severity=analysis.severities["violence"],
        self_harm_severity=analysis.severities["self-harm"], sexual_severity=analysis.severities["sexual"],
    ))
    session.add(ModerationDecision(
        submission_id=record_id, decision=decision, reason=reason,
        policy_version=policy.version, policy_snapshot=policy.model_dump(mode="json"),
    ))
    record.status = Status(decision.value)
    session.add(AuditLog(user_id=record.user_id, action="moderation.completed",
                        entity_type="submission", entity_id=str(record_id),
                        event_metadata={"provider": analysis.provider, "policy_version": policy.version}))
    session.flush()


def fail(session: Session, record_id: int, code: str) -> None:
    record = session.get(Submission, record_id)
    if record is not None and record.status == Status.PROCESSING:
        record.status = Status.FAILED
        session.add(AuditLog(user_id=record.user_id, action="moderation.failed",
                            entity_type="submission", entity_id=str(record_id),
                            event_metadata={"code": code}))
        session.flush()


def policy_versions(session: Session, version: str) -> list[ModerationPolicy]:
    return list(session.scalars(select(ModerationPolicy).where(ModerationPolicy.policy_version == version)))


def activate(session: Session, version: str) -> None:
    session.execute(update(ModerationPolicy).values(is_active=False))
    session.execute(update(ModerationPolicy).where(ModerationPolicy.policy_version == version).values(is_active=True))


def local_operator(session: Session) -> User | None:
    return session.scalar(select(User).where(User.username == "local-moderation"))


def interrupted(session: Session) -> list[int]:
    return list(session.scalars(select(Submission.id).where(Submission.status == Status.PROCESSING)))
