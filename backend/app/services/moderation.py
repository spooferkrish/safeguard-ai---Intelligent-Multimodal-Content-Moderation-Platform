"""Synchronous provider work happens outside short database transactions."""

import logging
from hashlib import sha256

from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.core.config import Settings
from app.core.security import Principal
from app.integrations.content_safety import ContentSafetyProvider, ModerationError
from app.models.types import ContentType, Decision
from app.repositories import moderation as repository
from app.schemas.workspace import SubmissionDetail
from app.services.auth import require_actor
from app.services.content_rules import content_language, normalized_text
from app.services.image_storage import PreparedImage, discard_image, save_image
from app.services.moderation_policy import evaluate
from app.services.moderation_setup import load_policy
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
        decision, reason = evaluate(analysis, policy, text=text)
        if decision != Decision.BLOCKED:
            if text is not None and routed_language != "en":
                decision, reason = (
                    Decision.REVIEW,
                    "Language requires human review; accuracy is not established",
                )
            elif context:
                decision, reason = (
                    Decision.REVIEW,
                    "Untrusted context requires human review",
                )
        with session.begin():
            repository.complete(
                session, record_id, analysis, policy, decision, reason, source_text=text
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
