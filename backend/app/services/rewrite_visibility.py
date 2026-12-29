"""One disclosure rule shared by every public rewrite read and human decision."""

from pydantic import ValidationError

from app.integrations.content_safety import Analysis, ModerationError
from app.models import AIRewrite
from app.models.types import RewriteStatus
from app.schemas.rewrites import ValidatedEvidence
from app.services.content_rules import has_sexual_violence_threat
from app.services.rewrite_policy import validation_failure


def validated_evidence(row: AIRewrite) -> ValidatedEvidence | None:
    if (
        row.rewrite_status
        not in {RewriteStatus.VALIDATED, RewriteStatus.ACCEPTED, RewriteStatus.REJECTED}
        or not row.request_key
        or not row.source_result_id
        or not row.rewritten_text
        or not row.rewritten_text.strip()
        or len(row.rewritten_text) > 5000
        or has_sexual_violence_threat(row.rewritten_text)
    ):
        return None
    try:
        evidence = ValidatedEvidence.model_validate(row.validation_result)
        if evidence.source_result_id != row.source_result_id:
            return None
        original = Analysis("azure_content_safety", evidence.original_scores, {})
        candidate = Analysis("azure_content_safety", evidence.rewritten_scores, {})
        if validation_failure(
            original,
            candidate,
            evidence.policy_snapshot,
            text=row.rewritten_text if evidence.contract_version == 2 else None,
        ):
            return None
        return evidence
    except (ValueError, ValidationError, ModerationError):
        return None
