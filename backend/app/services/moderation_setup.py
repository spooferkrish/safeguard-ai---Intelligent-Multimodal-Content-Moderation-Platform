"""Explicit local operator setup and immutable policy publication."""

from pydantic import ValidationError
from sqlalchemy import update
from sqlalchemy.orm import Session

from app.core.security import AuthError, Principal
from app.integrations.content_safety import ModerationError
from app.models import AuditLog, ModerationPolicy, PolicyRules, User
from app.models.types import Category, Role
from app.repositories import moderation as repository
from app.schemas.inputs import Thresholds
from app.services.auth import require_actor
from app.services.content_rules import BlockRule
from app.services.moderation_policy import PolicySnapshot

DEFAULT_VERSION = "azure-severity-v2"


def default_policy() -> PolicySnapshot:
    return PolicySnapshot(
        version=DEFAULT_VERSION,
        thresholds={category: Thresholds(review=3, block=4) for category in Category},
    )


def load_policy(session: Session) -> PolicySnapshot:
    rows = repository.active_policies(session)
    try:
        versions = {row.policy_version for row in rows}
        if len(rows) != 4 or len(versions) != 1:
            raise ValueError("Active policy is incomplete or ambiguous")
        version = next(iter(versions))
        rules = session.get(PolicyRules, version)
        return PolicySnapshot(
            version=version,
            blocklist=tuple(BlockRule.model_validate(rule) for rule in rules.blocklist)
            if rules
            else (),
            thresholds={
                row.category: Thresholds.model_validate(row.thresholds) for row in rows
            },
        )
    except (ValueError, ValidationError):
        raise ModerationError(503, "policy_not_configured") from None


def publish_policy(
    session: Session, policy: PolicySnapshot, *, actor: Principal | None = None
) -> None:
    with session.begin():
        session.execute(
            update(ModerationPolicy).values(is_active=ModerationPolicy.is_active)
        )
        if actor is not None and require_actor(session, actor).role != Role.ADMIN:
            raise AuthError(403, "permission_denied")
        if repository.policy_versions(session, policy.version):
            raise ValueError("Policy versions are immutable; choose a new version")
        session.add(
            PolicyRules(
                version=policy.version,
                blocklist=[rule.model_dump() for rule in policy.blocklist],
            )
        )
        for category, thresholds in policy.thresholds.items():
            session.add(
                ModerationPolicy(
                    policy_name="Content Safety",
                    policy_version=policy.version,
                    category=category,
                    thresholds=thresholds.model_dump(),
                    is_active=False,
                )
            )
        session.flush()
        repository.activate(session, policy.version)
        session.add(
            AuditLog(
                user_id=actor.id if actor is not None else None,
                action="policy.published",
                entity_type="policy",
                entity_id=policy.version,
                event_metadata={},
            )
        )


def activate_policy(
    session: Session, version: str, *, actor: Principal | None = None
) -> None:
    with session.begin():
        session.execute(
            update(ModerationPolicy).values(is_active=ModerationPolicy.is_active)
        )
        if actor is not None and require_actor(session, actor).role != Role.ADMIN:
            raise AuthError(403, "permission_denied")
        rows = repository.policy_versions(session, version)
        PolicySnapshot(
            version=version,
            thresholds={
                row.category: Thresholds.model_validate(row.thresholds) for row in rows
            },
        )
        if len(rows) != 4:
            raise ValueError("A complete policy version is required")
        repository.activate(session, version)
        session.add(
            AuditLog(
                user_id=actor.id if actor is not None else None,
                action="policy.activated",
                entity_type="policy",
                entity_id=version,
                event_metadata={},
            )
        )


def setup(session: Session) -> int:
    with session.begin():
        user = repository.local_operator(session)
        if user is None:
            user = User(
                username="local-moderation",
                email="local-moderation@localhost.invalid",
                password_hash="!disabled-local-operator",
                role=Role.USER,
                is_active=True,
            )
            session.add(user)
            session.flush()
        if not user.is_active or user.password_hash != "!disabled-local-operator":
            raise ValueError("Reserved local operator is unavailable")
        ensure_default_policy(session)
        return user.id


def ensure_default_policy(session: Session) -> None:
    if not repository.active_policies(session):
        session.add(
            AuditLog(
                user_id=None,
                action="policy.initialized",
                entity_type="policy",
                entity_id=DEFAULT_VERSION,
                event_metadata={},
            )
        )
        rows = repository.policy_versions(session, DEFAULT_VERSION)
        if not rows:
            for category, thresholds in default_policy().thresholds.items():
                session.add(
                    ModerationPolicy(
                        policy_name="Content Safety",
                        policy_version=DEFAULT_VERSION,
                        category=category,
                        thresholds=thresholds.model_dump(),
                        is_active=True,
                    )
                )
            session.flush()
        else:
            repository.activate(session, DEFAULT_VERSION)
    load_policy(session)
