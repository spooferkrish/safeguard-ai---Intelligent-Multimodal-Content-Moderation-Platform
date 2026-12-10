"""Synchronous provider work happens outside short database transactions."""

import logging

from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.core.config import Settings
from app.integrations.content_safety import ContentSafetyProvider, ModerationError
from app.models.types import ContentType
from app.repositories import moderation as repository
from app.schemas.workspace import SubmissionDetail
from app.services.image_storage import PreparedImage, discard_image, save_image
from app.services.moderation_setup import load_policy
from app.services.workspace import get_submission

logger = logging.getLogger(__name__)


def moderate(session: Session, settings: Settings, provider: ContentSafetyProvider,
             *, text: str | None = None, image: PreparedImage | None = None) -> SubmissionDetail:
    provider.check_available()
    with session.begin():
        user_id = settings.moderation_operator_user_id
        user = repository.operator(session, user_id) if user_id is not None else None
        if user is None or not user.is_active or user.username != "local-moderation" or user.password_hash != "!disabled-local-operator":
            raise ModerationError(503, "operator_not_configured")
        policy = load_policy(session)
    filename = None
    try:
        if image is not None:
            filename = save_image(settings.upload_directory, image)
        with session.begin():
            submission = repository.begin_submission(
                session, user.id, ContentType.IMAGE if image is not None else ContentType.TEXT, text, filename
            )
            record_id = submission.id
    except Exception:
        if filename is not None:
            discard_image(settings.upload_directory, filename)
        raise
    try:
        analysis = provider.analyze_image(image.content) if image is not None else provider.analyze_text(text or "")
        analysis.validate()
        with session.begin():
            repository.complete(session, record_id, analysis, policy)
    except Exception as exc:
        # The completed evidence and decision either commit together or roll back together.
        code = exc.code if isinstance(exc, ModerationError) else "moderation_persistence_failed" if isinstance(exc, SQLAlchemyError) else "moderation_failed"
        try:
            with session.begin():
                repository.fail(session, record_id, code)
        except SQLAlchemyError:
            # Durable processing state remains visible for explicit recovery after an outage.
            logger.error("Could not mark submission failed", extra={"submission_id": record_id})
        if isinstance(exc, ModerationError):
            exc.submission_id = record_id
            raise
        error = ModerationError(503 if isinstance(exc, SQLAlchemyError) else 500, code)
        error.submission_id = record_id
        raise error from None
    logger.info("Moderation completed", extra={"submission_id": record_id, "provider": analysis.provider})
    return get_submission(session, record_id)
