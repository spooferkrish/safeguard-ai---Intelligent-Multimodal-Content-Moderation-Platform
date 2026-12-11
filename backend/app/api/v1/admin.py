"""Administrative APIs require backend authorization on every operation."""

from typing import Annotated

from fastapi import APIRouter, Query
from sqlalchemy import select

from app.api.authentication import Admin
from app.api.v1.workspace import FilterDependency, RecordID
from app.database.session import SessionDependency
from app.models import ModerationPolicy, PolicyRules
from app.schemas.audits import AuditFilters
from app.schemas.auth import PublicUser
from app.schemas.workspace import Page, SubmissionSummary
from app.services import admin, workspace
from app.services.moderation_policy import PolicySnapshot
from app.services.moderation_setup import activate_policy, publish_policy
from app.services.records import InvalidOperation

router = APIRouter(prefix="/admin", tags=["Administration"])


@router.get("/users", response_model=Page[PublicUser])
def users(
    actor: Admin, session: SessionDependency, query: FilterDependency
) -> Page[PublicUser]:
    return admin.list_users(session, query)


@router.patch("/users/{user_id}", response_model=PublicUser)
def update_user(
    user_id: RecordID, body: admin.UserChange, actor: Admin, session: SessionDependency
) -> PublicUser:
    return admin.change_user(session, actor, user_id, body)


@router.get("/submissions", response_model=Page[SubmissionSummary])
def all_submissions(
    actor: Admin, session: SessionDependency, query: FilterDependency
) -> Page[SubmissionSummary]:
    return workspace.list_submissions(session, query)


@router.get("/audit-logs", response_model=Page[admin.AuditRead])
def audits(
    actor: Admin, session: SessionDependency, query: Annotated[AuditFilters, Query()]
) -> Page[admin.AuditRead]:
    return admin.audit_logs(session, query)


@router.get("/policies")
def policies(actor: Admin, session: SessionDependency) -> list[dict[str, object]]:
    rules = {row.version: row.blocklist for row in session.scalars(select(PolicyRules))}
    rows = session.scalars(
        select(ModerationPolicy).order_by(
            ModerationPolicy.policy_version, ModerationPolicy.category
        )
    )
    versions: dict[str, dict[str, object]] = {}
    for row in rows:
        if row.policy_version not in versions:
            versions[row.policy_version] = {
                "version": row.policy_version,
                "active": row.is_active,
                "thresholds": {},
                "blocklist": rules.get(row.policy_version, []),
            }
        thresholds = versions[row.policy_version]["thresholds"]
        assert isinstance(thresholds, dict)
        thresholds[row.category.value] = row.thresholds
    return list(versions.values())


@router.post("/policies", status_code=201)
def publish(
    body: PolicySnapshot, actor: Admin, session: SessionDependency
) -> dict[str, str]:
    try:
        publish_policy(session, body, actor=actor)
    except ValueError:
        raise InvalidOperation(
            "Policy versions are immutable; choose a new version"
        ) from None
    return {"version": body.version}


@router.post("/policies/{version}/activate")
def activate(version: str, actor: Admin, session: SessionDependency) -> dict[str, str]:
    try:
        activate_policy(session, version, actor=actor)
    except ValueError:
        raise InvalidOperation("A complete policy version is required") from None
    return {"version": version}
