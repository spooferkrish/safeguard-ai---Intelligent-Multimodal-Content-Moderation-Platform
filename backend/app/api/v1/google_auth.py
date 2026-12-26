"""Browser redirects for Google OIDC and authenticated account linking."""

from typing import cast

from fastapi import APIRouter, Request
from starlette.responses import JSONResponse, RedirectResponse, Response

from app.api.authentication import CurrentUser
from app.api.v1.auth import clear_session, set_session
from app.core.config import Settings
from app.core.security import COOKIE_NAME, AuthError, Principal, decode_session
from app.database.session import SessionDependency
from app.integrations.google import GoogleOIDC
from app.models.types import Role
from app.schemas.auth import GoogleLink, GoogleProfile
from app.services import google_auth as service

router = APIRouter(prefix="/auth", tags=["Authentication"])


def provider(request: Request) -> GoogleOIDC:
    return cast(GoogleOIDC, request.app.state.google)


def flow_cookie(response: Response, request: Request, value: str) -> None:
    settings = cast(Settings, request.app.state.settings)
    response.set_cookie(
        service.FLOW_COOKIE,
        value,
        max_age=service.FLOW_SECONDS,
        httponly=True,
        secure=settings.app_env == "production",
        samesite="lax",
        path="/api/v1/auth/google",
    )


@router.get("/providers")
def providers(request: Request) -> dict[str, bool]:
    return {"google_enabled": provider(request).enabled}


@router.get("/google/start")
def start(
    request: Request, session: SessionDependency, next: str | None = None
) -> RedirectResponse:
    settings = cast(Settings, request.app.state.settings)
    try:
        url, browser = service.start(
            session,
            provider(request),
            client=request.client.host if request.client else "unknown",
            next_path=next,
        )
        response = RedirectResponse(url, status_code=303)
        flow_cookie(response, request, browser)
        return response
    except AuthError as error:
        origin = settings.frontend_origin or settings.cors_origins[0]
        return RedirectResponse(
            f"{origin}/login?google_error={error.code}",
            status_code=303,
        )


@router.post("/google/link")
def link(
    body: GoogleLink, actor: CurrentUser, request: Request, session: SessionDependency
) -> JSONResponse:

    url, browser = service.start(
        session,
        provider(request),
        purpose="link",
        actor=actor,
        password=body.current_password,
        client=request.client.host if request.client else "unknown",
    )
    response = JSONResponse({"authorization_url": url})
    flow_cookie(response, request, browser)
    return response


@router.post("/google/profile")
def profile(
    body: GoogleProfile,
    actor: CurrentUser,
    request: Request,
    session: SessionDependency,
) -> JSONResponse:

    url, browser = service.start(
        session,
        provider(request),
        purpose="profile",
        actor=actor,
        username=body.username,
        client=request.client.host if request.client else "unknown",
    )
    response = JSONResponse({"authorization_url": url})
    flow_cookie(response, request, browser)
    return response


@router.get("/google/callback")
def callback(
    request: Request,
    session: SessionDependency,
    state: str = "",
    code: str = "",
    error: str = "",
) -> RedirectResponse:
    settings = cast(Settings, request.app.state.settings)
    origin = settings.frontend_origin or settings.cors_origins[0]
    flow = None
    try:
        flow = service.consume(session, state, request.cookies.get(service.FLOW_COOKIE))
        if error:
            raise AuthError(400, "google_cancelled")
        if not code or len(code) > 4096:
            raise AuthError(400, "google_invalid_response")
        actor = None
        if flow.purpose != "login":
            user_id, session_id = decode_session(
                settings, request.cookies.get(COOKIE_NAME)
            )
            actor = Principal(user_id, Role.USER, session_id)
        account = provider(request).exchange(
            code, flow.nonce, flow.verifier, reauth=flow.purpose != "login"
        )
        path, token = service.finish(session, settings, flow, account, actor)
        response = RedirectResponse(origin + path, status_code=303)
        if token:
            set_session(response, token, settings)
        else:
            clear_session(response, settings)
    except AuthError as failure:
        path = "/live/profile" if flow and flow.purpose != "login" else "/login"
        response = RedirectResponse(
            f"{origin}{path}?google_error={failure.code}", status_code=303
        )
    response.delete_cookie(
        service.FLOW_COOKIE,
        path="/api/v1/auth/google",
        httponly=True,
        secure=settings.app_env == "production",
        samesite="lax",
    )
    return response
