"""Import every mapped model so migrations share complete metadata."""

from app.models.moderation import (
    AIRewrite,
    ModerationDecision,
    ModerationResult,
    ReviewAction,
)
from app.models.policy import AuditLog, ModerationPolicy
from app.models.submission import Submission
from app.models.user import User

__all__ = [
    "User",
    "Submission",
    "ModerationResult",
    "ModerationDecision",
    "AIRewrite",
    "ReviewAction",
    "AuditLog",
    "ModerationPolicy",
]
