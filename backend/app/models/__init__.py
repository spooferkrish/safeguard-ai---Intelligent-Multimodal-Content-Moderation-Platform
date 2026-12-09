"""Import every mapped model so migrations share complete metadata."""

from app.models.user import User
from app.models.submission import Submission
from app.models.moderation import AIRewrite, ModerationDecision, ModerationResult, ReviewAction
from app.models.policy import AuditLog, ModerationPolicy

__all__ = [
    "User", "Submission", "ModerationResult", "ModerationDecision",
    "AIRewrite", "ReviewAction", "AuditLog", "ModerationPolicy",
]
