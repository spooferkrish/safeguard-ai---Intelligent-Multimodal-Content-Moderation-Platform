"""Live moderation endpoints. Static history is registered by workspace first."""

from typing import Annotated, cast

from fastapi import APIRouter, Depends, Request
from starlette.datastructures import UploadFile
from starlette.exceptions import HTTPException

from app.api.authentication import CurrentUser
from app.api.v1.workspace import RecordID
from app.core.config import Settings
from app.core.security import Principal
from app.database.session import SessionDependency
from app.integrations.content_safety import ContentSafetyProvider, ModerationError
from app.schemas.moderation import TextRequest
from app.schemas.workspace import SubmissionDetail
from app.services.auth import require_actor
from app.services.image_storage import MAX_IMAGE_BYTES, prepare_image
from app.services.moderation import moderate
from app.services.usage_limits import reserve_usage
from app.services.workspace import get_submission

router = APIRouter(prefix="/moderation", tags=["Moderation"])


def moderation_actor(session: SessionDependency, actor: CurrentUser) -> Principal:
    with session.begin():
        reserve_usage(session, actor.id, "moderation")
        require_actor(session, actor)
    return actor


ModerationActor = Annotated[Principal, Depends(moderation_actor)]


@router.post("/text", response_model=SubmissionDetail, status_code=201)
def text_moderation(
    body: TextRequest,
    request: Request,
    session: SessionDependency,
    actor: ModerationActor,
) -> SubmissionDetail:
    return moderate(
        session,
        cast(Settings, request.app.state.settings),
        cast(ContentSafetyProvider, request.app.state.content_safety),
        actor,
        text=body.text,
        language=body.language,
        context=body.context,
    )


async def single_image(request: Request, actor: ModerationActor) -> UploadFile:
    try:
        form = await request.form(max_files=1, max_fields=0)
    except HTTPException as error:
        if error.status_code == 400:
            raise ModerationError(422, "one_image_file_required") from None
        raise
    file = form.get("file")
    if (
        set(form) != {"file"}
        or len(form.getlist("file")) != 1
        or not isinstance(file, UploadFile)
    ):
        raise ModerationError(422, "one_image_file_required")
    return file


@router.post(
    "/image",
    response_model=SubmissionDetail,
    status_code=201,
    openapi_extra={
        "requestBody": {
            "required": True,
            "content": {
                "multipart/form-data": {
                    "schema": {
                        "type": "object",
                        "required": ["file"],
                        "properties": {"file": {"type": "string", "format": "binary"}},
                    }
                }
            },
        }
    },
)
def image_moderation(
    request: Request,
    session: SessionDependency,
    actor: CurrentUser,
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
            actor,
            image=image,
        )
    finally:
        file.file.close()


@router.get("/{submission_id}", response_model=SubmissionDetail)
def moderation_detail(
    submission_id: RecordID, session: SessionDependency, actor: CurrentUser
) -> SubmissionDetail:
    return get_submission(session, submission_id, actor=actor)
