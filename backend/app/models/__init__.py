"""Import every mapped model so migrations share complete metadata."""

from app.models.auth import AuthAttempt, AuthSession
from app.models.moderation import (
    AIRewrite,
    ModerationDecision,
    ModerationResult,
    ReviewAction,
)
from app.models.policy import AuditLog, ModerationPolicy, PolicyRules
from app.models.submission import Submission
from app.models.user import User

__all__ = [
    "AuthSession",
    "AuthAttempt",
    "User",
    "Submission",
    "ModerationResult",
    "ModerationDecision",
    "AIRewrite",
    "ReviewAction",
    "AuditLog",
    "ModerationPolicy",
    "PolicyRules",
]
