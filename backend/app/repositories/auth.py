"""Short serialized authentication writes and session revocation."""

from datetime import timedelta
from hashlib import sha256

from sqlalchemy import delete, func, select, update
from sqlalchemy.orm import Session

from app.core.security import AuthError
from app.models import AuditLog, AuthAttempt, AuthSession, User
from app.models.types import utc_now


def lock_user(session: Session, user_id: int) -> User | None:
    session.execute(
        update(User)
        .where(User.id == user_id)
        .values(
            id=User.id,
            updated_at=User.updated_at,
        )
    )
    return session.get(User, user_id, populate_existing=True)


def revoke(session: Session, user_id: int) -> None:
    session.execute(delete(AuthSession).where(AuthSession.user_id == user_id))


def audit(
    session: Session,
    action: str,
    user_id: int | None,
    *,
    entity_user_id: int | None = None,
) -> None:
    target_id = entity_user_id if entity_user_id is not None else user_id
    session.add(
        AuditLog(
            user_id=user_id,
            action=f"auth.{action}",
            entity_type="user",
            entity_id=str(target_id) if target_id is not None else "anonymous",
            event_metadata={},
        )
    )


def reserve_attempt(session: Session, kind: str, identity: str, client: str) -> None:
    now = utc_now()
    identity_hash = sha256(identity.lower().encode()).hexdigest()
    client_hash = sha256(client.encode()).hexdigest()
    with session.begin():
        session.execute(
            delete(AuthAttempt).where(AuthAttempt.created_at < now - timedelta(days=1))
        )
        session.execute(delete(AuthSession).where(AuthSession.expires_at <= now))
        session.add(
            AuthAttempt(kind=kind, identity_hash=identity_hash, client_hash=client_hash)
        )
        session.flush()
        window = AuthAttempt.created_at >= now - timedelta(minutes=15)
        ip_count = (
            session.scalar(
                select(func.count())
                .select_from(AuthAttempt)
                .where(
                    AuthAttempt.kind == kind,
                    AuthAttempt.client_hash == client_hash,
                    window,
                )
            )
            or 0
        )
        account_count = (
            session.scalar(
                select(func.count())
                .select_from(AuthAttempt)
                .where(
                    AuthAttempt.kind == kind,
                    AuthAttempt.identity_hash == identity_hash,
                    window,
                )
            )
            or 0
        )
        if ip_count > (5 if kind == "register" else 30) or (
            kind == "login" and account_count > 5
        ):
            raise AuthError(429, "auth_rate_limited", 900)
