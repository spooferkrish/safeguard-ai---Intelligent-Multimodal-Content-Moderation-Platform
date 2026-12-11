"""Trusted local administration; passwords are never command-line arguments."""

from sqlalchemy import select, update
from sqlalchemy.orm import Session

from app.core.security import hash_password
from app.models import User
from app.models.types import Role
from app.repositories import auth
from app.schemas.auth import Registration
from app.services.moderation_setup import ensure_default_policy
from app.services.records import InvalidOperation, MissingRecord


def bootstrap_admin(session: Session, data: Registration) -> None:
    encoded = hash_password(data.password)
    with session.begin():
        session.execute(update(User).values(id=User.id, updated_at=User.updated_at))
        if (
            session.scalar(
                select(User.id).where(User.role == Role.ADMIN, User.is_active.is_(True))
            )
            is not None
        ):
            raise InvalidOperation(
                "An active administrator already exists; use user management"
            )
        if data.username == "local-moderation":
            raise InvalidOperation("That username is reserved")
        user = User(
            username=data.username,
            email=data.email,
            password_hash=encoded,
            role=Role.ADMIN,
        )
        session.add(user)
        session.flush()
        ensure_default_policy(session)
        auth.audit(session, "admin_bootstrapped", None, entity_user_id=user.id)


def reset_password(session: Session, username: str, password: str) -> None:
    with session.begin():
        user = session.scalar(
            select(User).where(User.username == username.strip().lower())
        )
        if user is None or user.username == "local-moderation":
            raise MissingRecord("User not found")
        validated = Registration(
            username=user.username, email=user.email, password=password
        )
        user_id, previous = user.id, user.password_hash
    encoded = hash_password(validated.password)
    with session.begin():
        user = auth.lock_user(session, user_id)
        if user is None or user.password_hash != previous:
            raise InvalidOperation("Account changed; retry the reset")
        user.password_hash = encoded
        auth.revoke(session, user.id)
        auth.audit(session, "password_reset", None, entity_user_id=user.id)
