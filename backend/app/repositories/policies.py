"""Protect policy history when a version has been used."""

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import ModerationDecision


def version_is_used(session: Session, version: str) -> bool:
    return (
        session.scalar(
            select(ModerationDecision.id)
            .where(ModerationDecision.policy_version == version)
            .limit(1)
        )
        is not None
    )
