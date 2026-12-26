"""FastAPI application assembly."""

import logging
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from time import perf_counter

import httpx2
from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.exc import IntegrityError, OperationalError
from starlette.middleware.base import RequestResponseEndpoint
from starlette.responses import JSONResponse, Response

from app.api.body_limits import ModerationBodyLimits
from app.api.v1.admin import router as admin_router
from app.api.v1.analytics import router as analytics_router
from app.api.v1.auth import clear_session
from app.api.v1.auth import router as auth_router
from app.api.v1.google_auth import router as google_router
from app.api.v1.health import router as health_router
from app.api.v1.moderation import router as moderation_router
from app.api.v1.rewrites import router as rewrites_router
from app.api.v1.workspace import router as workspace_router
from app.core.config import Settings
from app.core.logging import configure_logging
from app.core.security import AuthError
from app.database.session import create_database_engine
from app.integrations.azure_content_safety import AzureContentSafety
from app.integrations.azure_openai import AzureOpenAI
from app.integrations.content_safety import ModerationError
from app.integrations.google import GoogleOIDC
from app.services.records import InvalidOperation, MissingRecord

logger = logging.getLogger(__name__)


def create_app(settings: Settings | None = None) -> CORSMiddleware:
    settings = settings or Settings()
    configure_logging(settings.log_level)

    @asynccontextmanager
    async def lifespan(application: FastAPI) -> AsyncIterator[None]:
        engine = create_database_engine(settings)
        application.state.engine = engine
        application.state.settings = settings
        application.state.google = GoogleOIDC(settings)
        # HTTP transport retries are disabled. Provider failures remain explicit.
        client = httpx2.Client(
            timeout=httpx2.Timeout(20, connect=5, write=10, pool=5),
            follow_redirects=False,
            transport=httpx2.HTTPTransport(retries=0),
        )
        application.state.content_safety = AzureContentSafety(settings, client)
        application.state.openai = AzureOpenAI(settings, client)
        try:
            yield
        finally:
            client.close()
            engine.dispose()

    application = FastAPI(
        title="SafeGuard AI",
        description="Intelligent Multimodal Content Moderation Platform",
        version="0.1.0",
        lifespan=lifespan,
    )

    @application.middleware("http")
    async def access_log(
        request: Request, call_next: RequestResponseEndpoint
    ) -> Response:
        started = perf_counter()
        status = 500
        try:
            response = await call_next(request)
            if request.url.path.startswith("/api/v1/"):
                response.headers["Cache-Control"] = "no-store"
                response.headers["X-Content-Type-Options"] = "nosniff"
                response.headers["X-Frame-Options"] = "DENY"
                response.headers["Referrer-Policy"] = "no-referrer"
            status = response.status_code
            return response
        finally:
            logger.info(
                "HTTP request",
                extra={
                    "method": request.method,
                    "path": request.url.path,
                    "status": status,
                    "duration_ms": round((perf_counter() - started) * 1000, 2),
                },
            )

    @application.exception_handler(Exception)
    async def unexpected_error(request: Request, exc: Exception) -> JSONResponse:
        logger.error(
            "Unhandled application error",
            extra={"error_type": type(exc).__name__},
        )
        return JSONResponse(
            status_code=500, content={"detail": "Internal server error"}
        )

    @application.exception_handler(AuthError)
    async def authentication_error(request: Request, exc: AuthError) -> JSONResponse:
        response = JSONResponse(
            status_code=exc.status,
            content={"detail": exc.code},
            headers={"Retry-After": str(exc.retry_after)}
            if exc.retry_after is not None
            else None,
        )
        if exc.status == 401:
            clear_session(response, settings)
        response.headers["Cache-Control"] = "no-store"
        return response

    @application.exception_handler(RequestValidationError)
    async def invalid_request(
        request: Request, exc: RequestValidationError
    ) -> JSONResponse:
        return JSONResponse(
            status_code=422,
            content={
                "detail": [
                    {
                        "loc": list(error["loc"]),
                        "msg": "Invalid value",
                        "type": error["type"],
                    }
                    for error in exc.errors()
                ]
            },
        )

    @application.exception_handler(MissingRecord)
    async def missing_record(request: Request, exc: MissingRecord) -> JSONResponse:
        return JSONResponse(status_code=404, content={"detail": str(exc)})

    @application.exception_handler(InvalidOperation)
    async def invalid_operation(
        request: Request, exc: InvalidOperation
    ) -> JSONResponse:
        return JSONResponse(status_code=409, content={"detail": str(exc)})

    @application.exception_handler(IntegrityError)
    async def integrity_error(request: Request, exc: IntegrityError) -> JSONResponse:
        return JSONResponse(
            status_code=409,
            content={"detail": "Record conflicts with database constraints"},
        )

    @application.exception_handler(OperationalError)
    async def database_error(request: Request, exc: OperationalError) -> JSONResponse:
        logger.error(
            "Database operation unavailable",
            extra={"error_type": type(exc).__name__},
        )
        return JSONResponse(
            status_code=503, content={"detail": "Database temporarily unavailable"}
        )

    @application.exception_handler(ModerationError)
    async def moderation_error(request: Request, exc: ModerationError) -> JSONResponse:
        logger.warning(
            "Moderation failed",
            extra={"submission_id": exc.submission_id, "error_code": exc.code},
        )
        body: dict[str, object] = {"detail": exc.code}
        if exc.submission_id is not None:
            body["submission_id"] = exc.submission_id
        headers = (
            {"Retry-After": str(exc.retry_after)}
            if exc.retry_after is not None
            else None
        )
        return JSONResponse(status_code=exc.status, content=body, headers=headers)

    application.add_middleware(
        ModerationBodyLimits, allowed_origins=settings.cors_origins
    )
    application.include_router(admin_router, prefix="/api/v1")
    application.include_router(analytics_router, prefix="/api/v1")
    application.include_router(auth_router, prefix="/api/v1")
    application.include_router(google_router, prefix="/api/v1")
    application.include_router(health_router, prefix="/api/v1")
    application.include_router(workspace_router, prefix="/api/v1")
    application.include_router(rewrites_router, prefix="/api/v1")
    application.include_router(moderation_router, prefix="/api/v1")
    # Wrapping the application also supplies CORS headers on unexpected errors.
    return CORSMiddleware(
        application,
        allow_origins=settings.cors_origins,
        allow_credentials=True,
        allow_methods=["GET", "POST", "PATCH"],
        allow_headers=["Accept", "Content-Type"],
        expose_headers=["Retry-After"],
    )


app = create_app()
