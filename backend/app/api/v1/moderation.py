"""Live moderation endpoints. Static history is registered by workspace first."""

from typing import Annotated, cast

from fastapi import APIRouter, Depends, File, Request, UploadFile

from app.api.authentication import CurrentUser
from app.api.v1.workspace import RecordID
from app.core.config import Settings
from app.database.session import SessionDependency
from app.integrations.content_safety import ContentSafetyProvider, ModerationError
from app.schemas.moderation import TextRequest
from app.schemas.workspace import SubmissionDetail
from app.services.image_storage import MAX_IMAGE_BYTES, prepare_image
from app.services.moderation import moderate
from app.services.workspace import get_submission

router = APIRouter(prefix="/moderation", tags=["Moderation"])


@router.post("/text", response_model=SubmissionDetail, status_code=201)
def text_moderation(
    body: TextRequest, request: Request, session: SessionDependency
) -> SubmissionDetail:
    return moderate(
        session,
        cast(Settings, request.app.state.settings),
        cast(ContentSafetyProvider, request.app.state.content_safety),
        text=body.text,
    )


async def single_image(
    request: Request, file: Annotated[UploadFile, File()]
) -> UploadFile:
    form = await request.form()
    if set(form) != {"file"} or len(form.getlist("file")) != 1:
        raise ModerationError(422, "one_image_file_required")
    return file


@router.post("/image", response_model=SubmissionDetail, status_code=201)
def image_moderation(
    request: Request,
    session: SessionDependency,
    file: Annotated[UploadFile, Depends(single_image)],
) -> SubmissionDetail:
    try:
        chunks = bytearray()
        while chunk := file.file.read(64 * 1024):
            chunks.extend(chunk)
            if len(chunks) > MAX_IMAGE_BYTES:
                raise ModerationError(413, "image_too_large")
        image = prepare_image(bytes(chunks))
        return moderate(
            session,
            cast(Settings, request.app.state.settings),
            cast(ContentSafetyProvider, request.app.state.content_safety),
            image=image,
        )
    finally:
        file.file.close()


@router.get("/{submission_id}", response_model=SubmissionDetail)
def moderation_detail(
    submission_id: RecordID, session: SessionDependency, actor: CurrentUser
) -> SubmissionDetail:
    return get_submission(session, submission_id, actor=actor)
