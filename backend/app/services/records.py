"""Internal writes own validation and one short transaction per operation."""

from sqlalchemy.orm import Session

from app.models import (
    AIRewrite,
    AuditLog,
    ModerationDecision,
    ModerationPolicy,
    ModerationResult,
    ReviewAction,
    Submission,
    User,
)
from app.models.types import Role, Status
from app.repositories import records
from app.repositories.policies import version_is_used
from app.schemas.inputs import (
    AuditInput,
    DecisionInput,
    PolicyInput,
    ResultInput,
    ReviewInput,
    RewriteInput,
    SubmissionInput,
    UserInput,
)


class MissingRecord(Exception):
    pass


class InvalidOperation(Exception):
    pass


def require_user(session: Session, user_id: int) -> User:
    user = records.get(session, User, user_id)
    if user is None:
        raise MissingRecord("User not found")
    return user


def create_user(session: Session, data: UserInput) -> User:
    with session.begin():
        return records.add(session, User(**data.model_dump()))


def update_user(session: Session, user_id: int, data: UserInput) -> User:
    with session.begin():
        user = require_user(session, user_id)
        for key, value in data.model_dump().items():
            setattr(user, key, value)
        session.flush()
        return user


def delete_user(session: Session, user_id: int) -> None:
    with session.begin():
        records.delete(session, require_user(session, user_id))


def create_submission(session: Session, data: SubmissionInput) -> Submission:
    with session.begin():
        require_user(session, data.user_id)
        return records.add(session, Submission(**data.model_dump()))


def update_submission(
    session: Session, record_id: int, data: SubmissionInput
) -> Submission:
    with session.begin():
        record = records.get(session, Submission, record_id)
        if record is None:
            raise MissingRecord("Submission not found")
        require_user(session, data.user_id)
        for key, value in data.model_dump().items():
            setattr(record, key, value)
        session.flush()
        return record


def delete_submission(session: Session, record_id: int) -> None:
    with session.begin():
        record = records.get(session, Submission, record_id)
        if record is None:
            raise MissingRecord("Submission not found")
        records.delete(session, record)


def create_policy(session: Session, data: PolicyInput) -> ModerationPolicy:
    with session.begin():
        return records.add(session, ModerationPolicy(**data.model_dump()))


def set_policy_active(
    session: Session, record_id: int, active: bool
) -> ModerationPolicy:
    with session.begin():
        record = records.get(session, ModerationPolicy, record_id)
        if record is None:
            raise MissingRecord("Policy not found")
        record.is_active = active
        session.flush()
        return record


def delete_policy(session: Session, record_id: int) -> None:
    with session.begin():
        record = records.get(session, ModerationPolicy, record_id)
        if record is None:
            raise MissingRecord("Policy not found")
        # Version identifiers preserve decision meaning even without a per-category FK.
        if version_is_used(session, record.policy_version):
            raise InvalidOperation(
                "A policy version used by decisions cannot be deleted"
            )
        records.delete(session, record)


def append_result(session: Session, data: ResultInput) -> ModerationResult:
    with session.begin():
        return records.add(session, ModerationResult(**data.model_dump()))


def append_decision(session: Session, data: DecisionInput) -> ModerationDecision:
    with session.begin():
        submission = records.get(session, Submission, data.submission_id)
        if submission is None:
            raise MissingRecord("Submission not found")
        submission.status = Status(data.decision.value)
        return records.add(session, ModerationDecision(**data.model_dump()))


def append_rewrite(session: Session, data: RewriteInput) -> AIRewrite:
    with session.begin():
        submission = records.get(session, Submission, data.submission_id)
        if submission is None:
            raise MissingRecord("Submission not found")
        if submission.original_text != data.original_text:
            raise InvalidOperation("Rewrite must retain the original text submission")
        return records.add(session, AIRewrite(**data.model_dump()))


def append_review(session: Session, data: ReviewInput) -> ReviewAction:
    with session.begin():
        user = require_user(session, data.moderator_id)
        if not user.is_active or user.role not in {Role.ADMIN, Role.MODERATOR}:
            raise InvalidOperation("Review actor must be an active moderator or admin")
        return records.add(session, ReviewAction(**data.model_dump()))


def append_audit(session: Session, data: AuditInput) -> AuditLog:
    with session.begin():
        values = data.model_dump()
        values["event_metadata"] = values.pop("metadata")
        return records.add(session, AuditLog(**values))
