"""Administrator analytics never expose source content or raw provider payloads."""

from typing import Annotated

from fastapi import APIRouter, Query

from app.api.authentication import Admin
from app.api.v1.workspace import FilterDependency
from app.database.session import SessionDependency
from app.schemas.analytics import TrendFilters, Trends
from app.schemas.workspace import Overview
from app.services import analytics

router = APIRouter(prefix="/analytics", tags=["Analytics"])


@router.get("/overview", response_model=Overview)
def overview(
    actor: Admin, session: SessionDependency, query: FilterDependency
) -> Overview:
    return analytics.get_overview(session, query)


@router.get("/trends", response_model=Trends)
def trends(
    actor: Admin, session: SessionDependency, query: Annotated[TrendFilters, Query()]
) -> Trends:
    return analytics.get_trends(session, query)
