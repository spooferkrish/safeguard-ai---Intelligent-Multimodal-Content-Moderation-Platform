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
from app.services.moderation_policy import evaluate
from app.services.moderation_setup import load_policy
from app.services.workspace import get_submission

logger = logging.getLogger(__name__)


def moderate(
    session: Session,
    settings: Settings,
    provider: ContentSafetyProvider,
    *,
    text: str | None = None,
    image: PreparedImage | None = None,
) -> SubmissionDetail:
    provider.check_available()
    with session.begin():
        user_id = settings.moderation_operator_user_id
        user = repository.operator(session, user_id) if user_id is not None else None
        if (
            user is None
            or not user.is_active
            or user.username != "local-moderation"
            or user.password_hash != "!disabled-local-operator"
        ):
            raise ModerationError(503, "operator_not_configured")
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
        decision, reason = evaluate(analysis, policy)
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
                repository.fail(session, record_id, error.code)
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
    return get_submission(session, record_id)
