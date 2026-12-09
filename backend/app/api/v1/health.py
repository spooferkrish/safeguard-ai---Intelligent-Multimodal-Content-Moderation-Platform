"""Liveness is independent of the database; readiness checks its connectivity."""

import logging

from fastapi import APIRouter
from fastapi.responses import JSONResponse
from sqlalchemy.exc import SQLAlchemyError

from app.database.session import SessionDependency
from app.schemas.health import HealthResponse, NotReadyResponse, ReadyResponse
from app.services.health import check_readiness

router = APIRouter(tags=["Health"])
logger = logging.getLogger(__name__)


@router.get("/health", response_model=HealthResponse)
def health() -> HealthResponse:
    return HealthResponse()


@router.get(
    "/ready",
    response_model=ReadyResponse,
    responses={503: {"model": NotReadyResponse}},
)
def ready(session: SessionDependency) -> ReadyResponse | JSONResponse:
    try:
        check_readiness(session)
    except SQLAlchemyError:
        logger.exception("Database readiness check failed")
        return JSONResponse(status_code=503, content=NotReadyResponse().model_dump())
    return ReadyResponse()
