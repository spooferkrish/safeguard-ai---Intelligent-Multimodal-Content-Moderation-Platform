"""Reusable authentication dependencies use their own short read session."""

from typing import Annotated, cast

from fastapi import Depends, Request
from sqlalchemy import Engine, select
from sqlalchemy.orm import Session

from app.core.config import Settings
from app.core.security import COOKIE_NAME, AuthError, Principal, decode_session
from app.models import AuthSession, User
from app.models.types import Role, utc_now


def current_user(request: Request) -> Principal:
    settings = cast(Settings, request.app.state.settings)
    user_id, session_id = decode_session(settings, request.cookies.get(COOKIE_NAME))
    with Session(cast(Engine, request.app.state.engine)) as session:
        user = session.scalar(
            select(User)
            .join(AuthSession, AuthSession.user_id == User.id)
            .where(
                User.id == user_id,
                User.is_active.is_(True),
                AuthSession.id == session_id,
                AuthSession.expires_at > utc_now(),
            )
        )
        if user is None:
            raise AuthError(401, "authentication_required")
        return Principal(user.id, user.role, session_id)


CurrentUser = Annotated[Principal, Depends(current_user)]


def staff(actor: CurrentUser) -> Principal:
    if actor.role not in {Role.ADMIN, Role.MODERATOR}:
        raise AuthError(403, "permission_denied")
    return actor


def administrator(actor: CurrentUser) -> Principal:
    if actor.role != Role.ADMIN:
        raise AuthError(403, "permission_denied")
    return actor


Staff = Annotated[Principal, Depends(staff)]
Admin = Annotated[Principal, Depends(administrator)]
