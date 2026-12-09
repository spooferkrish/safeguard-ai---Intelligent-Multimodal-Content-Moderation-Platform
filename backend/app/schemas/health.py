"""Public health response contracts."""

from typing import Literal

from pydantic import BaseModel


class HealthResponse(BaseModel):
    status: Literal["ok"] = "ok"


class ReadyResponse(BaseModel):
    status: Literal["ready"] = "ready"
    database: Literal["ok"] = "ok"


class NotReadyResponse(BaseModel):
    status: Literal["not_ready"] = "not_ready"
    database: Literal["unavailable"] = "unavailable"
