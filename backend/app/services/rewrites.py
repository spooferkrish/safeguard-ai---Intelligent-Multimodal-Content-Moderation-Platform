"""Reserve, generate, independently validate, and persist rewrite attempts."""

import logging
from time import monotonic

from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.core.config import Settings
from app.core.security import Principal
from app.integrations.azure_openai import AzureOpenAI
from app.integrations.content_safety import (
    Analysis,
    ContentSafetyProvider,
    ModerationError,
)
from app.models import AIRewrite, AuditLog
from app.models.types import RewriteStatus
from app.repositories import rewrites, workspace
from app.schemas.rewrites import RewriteAttemptRead, RewriteView
from app.services.auth import require_actor
from app.services.moderation_setup import load_policy
from app.services.records import MissingRecord
from app.services.rewrite_policy import (
    MAX_ATTEMPTS,
    eligibility,
    result_analysis,
    source_analysis,
    validation_failure,
)
from app.services.rewrite_visibility import validated_evidence
from app.services.usage_limits import reserve_usage

logger = logging.getLogger(__name__)


def rewrite(
    session: Session,
    settings: Settings,
    ai: AzureOpenAI,
    safety: ContentSafetyProvider,
    submission_id: int,
    request_key: str,
    actor: Principal,
) -> int:
    denied: str | None = None
    with session.begin():
        row = rewrites.lock_submission(session, submission_id, actor.id)
        user_id = require_actor(session, actor).id
        if row is None:
            raise MissingRecord("Submission not found")
        history = rewrites.attempts(session, submission_id)
        previous = next((r for r in history if r.request_key == request_key), None)
        if previous is not None:
            return previous.id
        if any(
            (r.validation_result or {}).get("code")
            in {"harmful_or_ambiguous_intent", "openai_refused"}
            for r in history
        ):
            raise ModerationError(422, "harmful_or_ambiguous_intent")
        if any(r.rewrite_status == RewriteStatus.PENDING_VALIDATION for r in history):
            raise ModerationError(409, "rewrite_in_progress")
        if any(r.rewrite_status == RewriteStatus.ACCEPTED for r in history):
            raise ModerationError(409, "rewrite_already_accepted")
        if len(history) >= MAX_ATTEMPTS:
            raise ModerationError(429, "rewrite_attempt_limit")
        policy = load_policy(session)
        source = rewrites.source(session, submission_id)
        original = source_analysis(row, source)
        denied = eligibility(row, original, policy)
        if denied:
            session.add(
                AuditLog(
                    user_id=user_id,
                    action="rewrite.denied",
                    entity_type="submission",
                    entity_id=str(submission_id),
                    event_metadata={"code": denied},
                )
            )
        else:
            ai.check_available()
            safety.check_available()
            reserve_usage(session, user_id, "rewrite")
            assert original is not None and source is not None
            text = row.original_text or ""
            evidence: dict[str, object] = {
                "contract_version": 2,
                "shield_status": "pending"
                if settings.azure_prompt_shields_enabled
                else "disabled",
                "validation_passed": False,
                "code": "rewrite_pending",
                "source_result_id": source.id,
                "original_scores": {c.value: s for c, s in original.severities.items()},
                "policy_snapshot": policy.model_dump(mode="json"),
                "deployment": settings.azure_openai_deployment,
                "api_version": settings.azure_openai_api_version,
            }
            attempt = AIRewrite(
                submission_id=submission_id,
                original_text=text,
                rewritten_text=None,
                source_result_id=source.id,
                request_key=request_key,
                rewrite_status=RewriteStatus.PENDING_VALIDATION,
                validation_result=evidence.copy(),
            )
            session.add(attempt)
            session.flush()
            attempt_id = attempt.id
            rewrites.audit(
                session, attempt, user_id, "started", {"source_result_id": source.id}
            )
    if denied:
        raise ModerationError(422, denied)
    assert original is not None

    started = monotonic()
    candidate: str | None = None
    try:
        if settings.azure_prompt_shields_enabled:
            if safety.shield_prompt(text):
                evidence["shield_status"] = "attack_detected"
                raise ModerationError(422, "prompt_injection_detected")
            evidence["shield_status"] = "passed"
        suggestion = ai.suggest(text)
        evidence["model"] = suggestion.model
        evidence["purpose"] = suggestion.purpose
        if suggestion.purpose == "harmful_or_ambiguous":
            evidence["code"] = "harmful_or_ambiguous_intent"
        else:
            assert suggestion.text is not None
            candidate = suggestion.text
            analysis = safety.analyze_text(candidate)
            analysis.validate()
            evidence["rewritten_scores"] = {
                c.value: s for c, s in analysis.severities.items()
            }
            failure = validation_failure(original, analysis, policy, text=candidate)
            evidence["code"] = failure or "rewrite_validated"
            evidence["validation_passed"] = failure is None
        if monotonic() - started > 90:
            raise ModerationError(504, "rewrite_timeout")
        with session.begin():
            finish(session, attempt_id, user_id, candidate, evidence)
    except Exception as exc:
        error = (
            exc
            if isinstance(exc, ModerationError)
            else ModerationError(503, "rewrite_persistence_failed")
            if isinstance(exc, SQLAlchemyError)
            else ModerationError(500, "rewrite_failed")
        )
        evidence.update(validation_passed=False, code=error.code)
        try:
            with session.begin():
                finish(session, attempt_id, user_id, candidate, evidence, failed=True)
        except SQLAlchemyError:
            logger.error(
                "Could not persist rewrite failure",
                extra={"submission_id": submission_id},
            )
        error.submission_id = submission_id
        raise error from None
    return attempt_id


def finish(
    session: Session,
    attempt_id: int,
    user_id: int | None,
    candidate: str | None,
    evidence: dict[str, object],
    *,
    failed: bool = False,
) -> None:
    row = session.get(AIRewrite, attempt_id)
    if row is None or row.rewrite_status != RewriteStatus.PENDING_VALIDATION:
        raise ModerationError(409, "rewrite_no_longer_pending")
    row.rewritten_text = candidate
    row.validation_result = evidence.copy()
    row.rewrite_status = (
        RewriteStatus.FAILED
        if failed
        else RewriteStatus.VALIDATED
        if evidence.get("validation_passed") is True
        else RewriteStatus.REJECTED
    )
    rewrites.audit(
        session,
        row,
        user_id,
        "completed",
        {
            "code": evidence["code"],
            "status": row.rewrite_status.value,
        },
    )
    session.flush()


def get_view(
    session: Session, settings: Settings, submission_id: int, actor: Principal
) -> RewriteView:
    user_id = require_actor(session, actor).id
    row = workspace.detail(session, submission_id, actor=actor)
    if row is None:
        raise MissingRecord("Submission not found")
    policy = load_policy(session)
    source = rewrites.source(session, submission_id)
    original = source_analysis(row, source)
    reason = eligibility(row, original, policy)
    explicit_threat = reason == "sexual_violence_threat"
    history = rewrites.attempts(session, submission_id)
    if any(
        (r.validation_result or {}).get("code")
        in {"harmful_or_ambiguous_intent", "openai_refused"}
        for r in history
    ):
        reason = "harmful_or_ambiguous_intent"
    latest = history[0] if history else None
    remaining = max(0, MAX_ATTEMPTS - len(history))
    if latest is not None:
        if latest.rewrite_status == RewriteStatus.PENDING_VALIDATION:
            reason = "rewrite_in_progress"
        elif latest.rewrite_status == RewriteStatus.ACCEPTED:
            reason = "rewrite_already_accepted"
    if not remaining and reason is None:
        reason = "rewrite_attempt_limit"
    evidence = validated_evidence(latest) if latest is not None else None
    if latest is not None and (
        source is None
        or source.id != latest.source_result_id
        or row.original_text != latest.original_text
    ):
        evidence = None
        reason = "rewrite_source_changed"
    metadata = latest.validation_result or {} if latest is not None else {}
    return RewriteView(
        prompt_shields_enabled=settings.azure_prompt_shields_enabled,
        submission_id=submission_id,
        submission_status=row.status,
        original_text=row.original_text,
        original_scores=original.severities if original is not None else None,
        latest=RewriteAttemptRead(
            id=latest.id,
            rewrite_status=latest.rewrite_status,
            rewritten_text=latest.rewritten_text if evidence else None,
            rewritten_scores=evidence.rewritten_scores if evidence else None,
            validation_passed=evidence is not None,
            code=str(metadata.get("code", "rewrite_unverified")),
            model=metadata.get("model")
            if isinstance(metadata.get("model"), str)
            else None,
            created_at=latest.created_at,
        )
        if latest is not None
        else None,
        can_request=row.user_id == user_id and reason is None,
        can_decide=row.user_id == user_id
        and not explicit_threat
        and evidence is not None
        and latest is not None
        and latest.rewrite_status == RewriteStatus.VALIDATED,
        eligible=reason is None,
        eligibility_reason="sexual_violence_threat" if explicit_threat else reason,
        attempts_remaining=remaining,
        configured=all(
            (
                settings.azure_openai_endpoint,
                settings.azure_openai_api_key,
                settings.azure_openai_deployment,
                settings.azure_openai_api_version,
            )
        ),
    )


def decide(
    session: Session,
    settings: Settings,
    submission_id: int,
    attempt_id: int,
    action: str,
    actor: Principal,
) -> None:
    with session.begin():
        submission = rewrites.lock_submission(session, submission_id, actor.id)
        user_id = require_actor(session, actor).id
        if submission is None:
            raise MissingRecord("Submission not found")
        history = rewrites.attempts(session, submission_id)
        row = history[0] if history else None
        if row is None or row.id != attempt_id:
            raise ModerationError(409, "rewrite_not_current")
        target = (
            RewriteStatus.ACCEPTED if action == "accept" else RewriteStatus.REJECTED
        )
        if (
            row.rewrite_status == target
            and (row.validation_result or {}).get("code")
            == f"rewrite_{action}ed_by_user"
        ):
            return
        evidence = validated_evidence(row)
        if row.rewrite_status != RewriteStatus.VALIDATED or evidence is None:
            raise ModerationError(409, "validated_rewrite_required")
        source = rewrites.source(session, submission_id)
        if (
            source is None
            or source.id != row.source_result_id
            or submission.original_text != row.original_text
        ):
            raise ModerationError(409, "rewrite_source_changed")
        if action == "accept":
            policy = load_policy(session)
            original = result_analysis(source)
            candidate = Analysis("azure_content_safety", evidence.rewritten_scores, {})
            if eligibility(submission, original, policy) or validation_failure(
                original, candidate, policy, text=row.rewritten_text
            ):
                raise ModerationError(409, "rewrite_policy_changed")
        row.rewrite_status = target
        row.validation_result = {
            **(row.validation_result or {}),
            "code": f"rewrite_{action}ed_by_user",
        }
        rewrites.audit(session, row, user_id, "decision", {"action": action})
