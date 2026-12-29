"""Conservative eligibility and independent candidate validation."""

from hashlib import sha256

from app.integrations.content_safety import Analysis, ModerationError
from app.models import ModerationResult, Submission
from app.models.types import Category, ContentType, Decision, Status
from app.services.content_rules import content_language, has_sexual_violence_threat
from app.services.moderation_policy import PolicySnapshot, evaluate

MAX_ATTEMPTS = 3


def source_analysis(
    row: Submission, source: ModerationResult | None
) -> Analysis | None:
    if (
        source is None
        or row.original_text is None
        or (
            (source.raw_result or {}).get("source_text_sha256")
            != sha256(row.original_text.encode()).hexdigest()
        )
    ):
        return None
    try:
        return result_analysis(source)
    except (ValueError, ModerationError):
        return None


def result_analysis(result: ModerationResult) -> Analysis:
    analysis = Analysis(
        result.provider,
        {
            Category.HATE: result.hate_severity,
            Category.VIOLENCE: result.violence_severity,
            Category.SELF_HARM: result.self_harm_severity,
            Category.SEXUAL: result.sexual_severity,
        },
        {},
    )
    analysis.validate()
    return analysis


def eligibility(
    row: Submission, original: Analysis | None, policy: PolicySnapshot
) -> str | None:
    if row.content_type != ContentType.TEXT or not row.original_text:
        return "text_required"
    if has_sexual_violence_threat(row.original_text):
        return "sexual_violence_threat"
    if content_language(row.original_text, row.language or "en") != "en":
        return "language_requires_human_review"
    if row.context:
        return "context_requires_human_review"
    if row.status not in {Status.APPROVED, Status.REVIEW}:
        return "submission_not_eligible"
    if original is None or original.provider != "azure_content_safety":
        return "verified_moderation_required"
    try:
        original.validate()
    except (ValueError, ModerationError):
        return "verified_moderation_required"
    if evaluate(original, policy, text=row.original_text).decision == Decision.BLOCKED:
        return "submission_not_eligible"
    scores = original.severities
    if any(score >= 6 for score in scores.values()) or (
        scores[Category.SELF_HARM] or scores[Category.SEXUAL]
    ):
        return "conservative_policy_refusal"
    if not any(scores.values()):
        return "already_safe"
    return None


def validation_failure(
    original: Analysis,
    candidate: Analysis,
    policy: PolicySnapshot,
    *,
    text: str | None = None,
) -> str | None:
    original.validate()
    candidate.validate()
    if candidate.provider != "azure_content_safety":
        return "verified_moderation_required"
    if text is not None and content_language(text) != "en":
        return "language_requires_human_review"
    if evaluate(candidate, policy, text=text).decision != Decision.APPROVED:
        return "rewrite_not_approved"
    if any(candidate.severities[c] > original.severities[c] for c in Category):
        return "rewrite_severity_increased"
    if not any(candidate.severities[c] < original.severities[c] for c in Category):
        return "rewrite_not_improved"
    return None
