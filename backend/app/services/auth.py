"""Credential verification, session issuance, and password-confirmed profile edits."""

from uuid import uuid4

from sqlalchemy import delete, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.config import Settings
from app.core.security import (
    AuthError,
    Principal,
    encode_session,
    hash_password,
    signing_key,
    verify_password,
)
from app.models import AuthSession, User
from app.models.types import Role, utc_now
from app.repositories import auth as repository
from app.schemas.auth import Login, ProfileUpdate, PublicUser, Registration


def require_actor(session: Session, actor: Principal) -> User:
    user = session.get(User, actor.id)
    active = session.get(AuthSession, actor.session_id)
    if (
        user is None
        or not user.is_active
        or active is None
        or active.user_id != actor.id
        or active.expires_at <= utc_now()
    ):
        raise AuthError(401, "authentication_required")
    return user


def issue(session: Session, settings: Settings, user: User) -> tuple[PublicUser, str]:
    session_id = str(uuid4())
    token, expires = encode_session(settings, user.id, session_id)
    session.add(AuthSession(id=session_id, user_id=user.id, expires_at=expires))
    return PublicUser.model_validate(user), token


def register(
    session: Session, settings: Settings, body: Registration, client: str
) -> tuple[PublicUser, str]:
    signing_key(settings)
    repository.reserve_attempt(session, "register", body.email, client)
    if body.username == "local-moderation":
        raise AuthError(409, "registration_conflict")
    encoded = hash_password(body.password)
    try:
        with session.begin():
            user = User(
                username=body.username,
                email=body.email,
                password_hash=encoded,
                role=Role.USER,
            )
            session.add(user)
            session.flush()
            result = issue(session, settings, user)
            repository.audit(session, "registered", user.id)
        return result
    except IntegrityError:
        raise AuthError(409, "registration_conflict") from None


def login(
    session: Session, settings: Settings, body: Login, client: str
) -> tuple[PublicUser, str]:
    signing_key(settings)
    repository.reserve_attempt(session, "login", body.email, client)
    with session.begin():
        user = session.scalar(select(User).where(User.email == body.email))
        user_id = user.id if user else 0
        encoded = user.password_hash if user else None
    valid = verify_password(body.password, encoded)
    with session.begin():
        user = repository.lock_user(session, user_id)
        if (
            not valid
            or user is None
            or not user.is_active
            or user.password_hash != encoded
        ):
            repository.audit(session, "login_failed", None)
            result = None
        else:
            result = issue(session, settings, user)
            repository.audit(session, "login", user.id)
    if result is None:
        raise AuthError(401, "invalid_credentials")
    return result


def logout(session: Session, actor: Principal) -> None:
    with session.begin():
        session.execute(
            delete(AuthSession).where(
                AuthSession.id == actor.session_id,
                AuthSession.user_id == actor.id,
            )
        )
        repository.audit(session, "logout", actor.id)


def update_profile(
    session: Session, actor: Principal, body: ProfileUpdate
) -> PublicUser:
    with session.begin():
        encoded = require_actor(session, actor).password_hash
    if not verify_password(body.current_password, encoded):
        raise AuthError(403, "password_confirmation_failed")
    try:
        with session.begin():
            user = repository.lock_user(session, actor.id)
            require_actor(session, actor)
            if user is None or user.password_hash != encoded:
                raise AuthError(409, "account_changed")
            if body.username == "local-moderation":
                raise AuthError(409, "registration_conflict")
            user.username, user.email = body.username, body.email
            repository.revoke(session, user.id)
            repository.audit(session, "profile_updated", user.id)
            session.flush()
            result = PublicUser.model_validate(user)
        return result
    except IntegrityError:
        raise AuthError(409, "registration_conflict") from None
