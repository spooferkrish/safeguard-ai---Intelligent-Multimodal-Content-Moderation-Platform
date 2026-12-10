"""Local-operator rewrite endpoints; Azure credentials remain server-side."""

from typing import cast

from fastapi import APIRouter, Request

from app.api.authentication import CurrentUser
from app.api.v1.workspace import RecordID
from app.core.config import Settings
from app.database.session import SessionDependency
from app.integrations.azure_openai import AzureOpenAI
from app.integrations.content_safety import ContentSafetyProvider
from app.schemas.rewrites import RewriteDecisionRequest, RewriteRequest, RewriteView
from app.services.rewrites import decide, get_view, rewrite

router = APIRouter(prefix="/moderation", tags=["Rewriting"])


@router.post("/rewrite", response_model=RewriteView)
def create_rewrite(
    body: RewriteRequest,
    request: Request,
    session: SessionDependency,
    actor: CurrentUser,
) -> RewriteView:
    settings = cast(Settings, request.app.state.settings)
    rewrite(
        session,
        settings,
        cast(AzureOpenAI, request.app.state.openai),
        cast(ContentSafetyProvider, request.app.state.content_safety),
        body.submission_id,
        str(body.request_key),
        actor,
    )
    return get_view(session, settings, body.submission_id, actor)


@router.get("/{submission_id}/rewrite", response_model=RewriteView)
def read_rewrite(
    submission_id: RecordID,
    request: Request,
    session: SessionDependency,
    actor: CurrentUser,
) -> RewriteView:
    return get_view(
        session, cast(Settings, request.app.state.settings), submission_id, actor
    )


@router.post(
    "/{submission_id}/rewrite/{rewrite_id}/decision", response_model=RewriteView
)
def rewrite_decision(
    submission_id: RecordID,
    rewrite_id: RecordID,
    actor: CurrentUser,
    body: RewriteDecisionRequest,
    request: Request,
    session: SessionDependency,
) -> RewriteView:
    settings = cast(Settings, request.app.state.settings)
    decide(session, settings, submission_id, rewrite_id, body.action, actor)
    return get_view(session, settings, submission_id, actor)
