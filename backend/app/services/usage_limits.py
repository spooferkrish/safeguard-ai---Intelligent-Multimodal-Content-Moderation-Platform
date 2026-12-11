"""Reuse durable attempt storage to bound authenticated, costly operations."""

from datetime import timedelta
from hashlib import sha256
from typing import Literal

from sqlalchemy import delete, func, select
from sqlalchemy.orm import Session

from app.integrations.content_safety import ModerationError
from app.models import AuthAttempt
from app.models.types import utc_now


def reserve_usage(
    session: Session, user_id: int, operation: Literal["moderation", "rewrite"]
) -> None:
    """Caller owns the transaction; the first write serializes count and reservation."""
    now = utc_now()
    kind = f"usage_{operation}"
    session.execute(
        delete(AuthAttempt).where(AuthAttempt.created_at < now - timedelta(days=1))
    )
    identity = sha256(f"usage:{user_id}".encode()).hexdigest()
    seconds, limit = (60, 20) if operation == "moderation" else (900, 3)
    count = (
        session.scalar(
            select(func.count())
            .select_from(AuthAttempt)
            .where(
                AuthAttempt.kind == kind,
                AuthAttempt.identity_hash == identity,
                AuthAttempt.created_at > now - timedelta(seconds=seconds),
            )
        )
        or 0
    )
    if count >= limit:
        raise ModerationError(429, f"{operation}_rate_limited", seconds)
    session.add(
        AuthAttempt(kind=kind, identity_hash=identity, client_hash="authenticated")
    )
    session.flush()
