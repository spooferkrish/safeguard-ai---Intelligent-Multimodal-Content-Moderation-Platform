"""Cookie-based sign-in, immediate sign-out, and self-service identity editing."""

from typing import cast

from fastapi import APIRouter, Request, Response

from app.api.authentication import CurrentUser
from app.core.config import Settings
from app.core.security import COOKIE_NAME, SESSION_SECONDS
from app.database.session import SessionDependency
from app.schemas.auth import Login, ProfileUpdate, PublicUser, Registration
from app.services import auth

router = APIRouter(prefix="/auth", tags=["Authentication"])


def set_session(response: Response, token: str, settings: Settings) -> None:
    response.set_cookie(
        COOKIE_NAME,
        token,
        max_age=SESSION_SECONDS,
        httponly=True,
        secure=settings.app_env == "production",
        samesite="lax",
        path="/",
    )


def clear_session(response: Response, settings: Settings) -> None:
    response.delete_cookie(
        COOKIE_NAME,
        path="/",
        httponly=True,
        secure=settings.app_env == "production",
        samesite="lax",
    )


@router.post("/register", response_model=PublicUser, status_code=201)
def register(
    body: Registration, request: Request, response: Response, session: SessionDependency
) -> PublicUser:
    settings = cast(Settings, request.app.state.settings)
    user, token = auth.register(
        session, settings, body, request.client.host if request.client else "unknown"
    )
    set_session(response, token, settings)
    return user


@router.post("/login", response_model=PublicUser)
def login(
    body: Login, request: Request, response: Response, session: SessionDependency
) -> PublicUser:
    settings = cast(Settings, request.app.state.settings)
    user, token = auth.login(
        session, settings, body, request.client.host if request.client else "unknown"
    )
    set_session(response, token, settings)
    return user


@router.get("/me", response_model=PublicUser)
def me(actor: CurrentUser, session: SessionDependency) -> PublicUser:
    return PublicUser.model_validate(auth.require_actor(session, actor))


@router.post("/logout", status_code=204)
def logout(
    actor: CurrentUser, session: SessionDependency, request: Request, response: Response
) -> None:
    auth.logout(session, actor)
    clear_session(response, cast(Settings, request.app.state.settings))


@router.patch("/me", response_model=PublicUser)
def profile(
    body: ProfileUpdate,
    actor: CurrentUser,
    request: Request,
    response: Response,
    session: SessionDependency,
) -> PublicUser:
    user = auth.update_profile(session, actor, body)
    clear_session(response, cast(Settings, request.app.state.settings))
    return user
