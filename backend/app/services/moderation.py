"""Synchronous provider work happens outside short database transactions."""

import logging
from hashlib import sha256

from sqlalchemy import update
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.core.config import Settings
from app.core.security import Principal
from app.integrations.content_safety import ContentSafetyProvider, ModerationError
from app.models import AuditLog, Submission
from app.models.types import ContentType, Decision, Status
from app.repositories import moderation as repository
from app.repositories import rewrites
from app.schemas.workspace import SubmissionDetail
from app.services.auth import require_actor
from app.services.content_rules import content_language, normalized_text
from app.services.image_storage import PreparedImage, discard_image, save_image
from app.services.moderation_policy import SEXUAL_VIOLENCE_SIGNAL, evaluate
from app.services.moderation_setup import load_policy
from app.services.rewrite_policy import source_analysis
from app.services.workspace import get_submission

logger = logging.getLogger(__name__)


def moderate(
    session: Session,
    settings: Settings,
    provider: ContentSafetyProvider,
    actor: Principal,
    *,
    text: str | None = None,
    image: PreparedImage | None = None,
    language: str = "en",
    context: str | None = None,
) -> SubmissionDetail:
    provider.check_available()
    with session.begin():
        user = require_actor(session, actor)
        policy = load_policy(session)
    filename = None
    try:
        if image is not None:
            filename = save_image(settings.upload_directory, image)
        with session.begin():
            submission = repository.begin_submission(
                session,
                user.id,
                ContentType.IMAGE if image is not None else ContentType.TEXT,
                text,
                filename,
            )
            record_id = submission.id
            content = (
                image.content
                if image is not None
                else normalized_text(text or "").encode()
            )
            repository.mark_duplicate(session, submission, sha256(content).hexdigest())
            submission.language = (
                content_language(text, language) if text is not None else None
            )
            submission.context = context
            routed_language = submission.language
    except Exception as exc:
        if filename is not None:
            try:
                discard_image(settings.upload_directory, filename)
            except OSError:
                logger.error("Could not remove unrecorded upload")
        if isinstance(exc, OSError):
            raise ModerationError(503, "image_storage_unavailable") from None
        raise
    try:
        analysis = (
            provider.analyze_image(image.content)
            if image is not None
            else provider.analyze_text(text or "")
        )
        analysis.validate()
        evaluation = evaluate(
            analysis, policy, text=text, language=routed_language, context=context
        )
        with session.begin():
            repository.complete(
                session, record_id, analysis, policy, evaluation, source_text=text
            )
    except Exception as exc:
        # The result and decision either commit together or roll back together.
        if isinstance(exc, ModerationError):
            error = exc
        elif isinstance(exc, SQLAlchemyError):
            error = ModerationError(503, "moderation_persistence_failed")
        else:
            error = ModerationError(500, "moderation_failed")
        try:
            with session.begin():
                repository.fail(session, record_id, error.code, actor_id=actor.id)
        except SQLAlchemyError:
            # Leave durable processing state for explicit recovery after an outage.
            logger.error(
                "Could not mark submission failed", extra={"submission_id": record_id}
            )
        error.submission_id = record_id
        raise error from None
    logger.info(
        "Moderation completed",
        extra={"submission_id": record_id, "provider": analysis.provider},
    )
    return get_submission(session, record_id, actor=actor)


def recheck_threat(session: Session, record_id: int) -> Decision | None:
    """Reassess one automatically approved text using its stored Azure evidence."""
    with session.begin():
        found = session.scalar(
            update(Submission)
            .where(
                Submission.id == record_id,
                Submission.content_type == ContentType.TEXT,
                Submission.status == Status.APPROVED,
            )
            .values(id=Submission.id, updated_at=Submission.updated_at)
            .returning(Submission.id)
        )
        row = session.get(Submission, found) if found is not None else None
        if row is None or row.review_actions:
            return None
        latest = max(row.decisions, key=lambda d: (d.created_at, d.id), default=None)
        if latest is None or latest.decision != Decision.APPROVED:
            return None
        source = rewrites.source(session, record_id)
        analysis = source_analysis(row, source)
        if analysis is None or analysis.provider != "azure_content_safety":
            return None
        policy = load_policy(session)
        evaluation = evaluate(
            analysis,
            policy,
            text=row.original_text,
            language=row.language,
            context=row.context,
        )
        if evaluation.signal != SEXUAL_VIOLENCE_SIGNAL:
            return None
        repository.append_policy_decision(session, row, policy, evaluation)
        session.add(
            AuditLog(
                action="moderation.threat_rechecked",
                entity_type="submission",
                entity_id=str(record_id),
                event_metadata={
                    "previous_decision_id": latest.id,
                    "policy_version": policy.version,
                    "decision": evaluation.decision.value,
                    "signal": evaluation.signal,
                },
            )
        )
        return evaluation.decision
