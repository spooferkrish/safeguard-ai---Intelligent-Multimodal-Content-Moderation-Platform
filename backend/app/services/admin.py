"""Administrative account changes and intentionally small public audit records."""

from datetime import datetime
from typing import Self

from pydantic import Field, model_validator
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.security import AuthError, Principal
from app.models import AuditLog, User
from app.models.types import Role
from app.repositories import auth
from app.schemas.auth import PublicUser
from app.schemas.inputs import WriteInput
from app.schemas.workspace import Filters, Page, ReadModel
from app.services.auth import require_actor
from app.services.records import InvalidOperation, MissingRecord


class UserChange(WriteInput):
    role: Role | None = None
    is_active: bool | None = Field(default=None, strict=True)

    @model_validator(mode="after")
    def nonempty(self) -> Self:
        if self.role is None and self.is_active is None:
            raise ValueError("Choose a role or account status")
        return self


class AuditRead(ReadModel):
    id: int
    user_id: int | None
    action: str
    entity_type: str
    entity_id: str
    created_at: datetime


def list_users(session: Session, filters: Filters) -> Page[PublicUser]:
    total = session.scalar(select(func.count()).select_from(User)) or 0
    rows = session.scalars(
        select(User).order_by(User.id).limit(filters.limit).offset(filters.offset)
    )
    return Page(
        items=[PublicUser.model_validate(row) for row in rows],
        total=total,
        limit=filters.limit,
        offset=filters.offset,
    )


def change_user(
    session: Session, actor: Principal, user_id: int, body: UserChange
) -> PublicUser:
    with session.begin():
        user = auth.lock_user(session, user_id)
        if require_actor(session, actor).role != Role.ADMIN:
            raise AuthError(403, "permission_denied")
        if user is None:
            raise MissingRecord("User not found")
        role = body.role if body.role is not None else user.role
        active = body.is_active if body.is_active is not None else user.is_active
        if user.id == actor.id and (role != Role.ADMIN or not active):
            raise InvalidOperation("You cannot demote or deactivate your own account")
        if (
            user.role == Role.ADMIN
            and user.is_active
            and (role != Role.ADMIN or not active)
        ):
            admins = (
                session.scalar(
                    select(func.count())
                    .select_from(User)
                    .where(User.role == Role.ADMIN, User.is_active.is_(True))
                )
                or 0
            )
            if admins <= 1:
                raise InvalidOperation("The last active administrator must be retained")
        if user.role != role or user.is_active != active:
            user.role, user.is_active = role, active
            auth.revoke(session, user.id)
            session.add(
                AuditLog(
                    user_id=actor.id,
                    action="admin.user_updated",
                    entity_type="user",
                    entity_id=str(user.id),
                    event_metadata={"role": role.value, "is_active": active},
                )
            )
        session.flush()
        return PublicUser.model_validate(user)


def audit_logs(session: Session, filters: Filters) -> Page[AuditRead]:
    clauses = []
    if filters.from_date:
        clauses.append(AuditLog.created_at >= filters.start())
    if filters.to_date:
        clauses.append(AuditLog.created_at <= filters.end())
    total = (
        session.scalar(select(func.count()).select_from(AuditLog).where(*clauses)) or 0
    )
    rows = session.scalars(
        select(AuditLog)
        .where(*clauses)
        .order_by(AuditLog.created_at.desc(), AuditLog.id.desc())
        .limit(filters.limit)
        .offset(filters.offset)
    )
    return Page(
        items=[AuditRead.model_validate(row) for row in rows],
        total=total,
        limit=filters.limit,
        offset=filters.offset,
    )
