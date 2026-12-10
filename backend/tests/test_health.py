import json
import logging

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy.exc import OperationalError
from sqlalchemy.orm import Session

from app.core.logging import JsonFormatter


def test_health_and_readiness(client: TestClient) -> None:
    response = client.get("/api/v1/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok"}
    response = client.get("/api/v1/ready")
    assert response.status_code == 200
    assert response.json() == {"status": "ready", "database": "ok"}


def test_liveness_does_not_query_database(
    client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    def unavailable(*args: object, **kwargs: object) -> None:
        raise OperationalError("SELECT 1", {}, Exception("private database path"))

    monkeypatch.setattr(Session, "execute", unavailable)
    assert client.get("/api/v1/health").status_code == 200
    response = client.get("/api/v1/ready")
    assert response.status_code == 503
    assert response.json() == {"status": "not_ready", "database": "unavailable"}
    assert "private" not in response.text


def test_openapi_and_swagger(client: TestClient) -> None:
    assert client.get("/docs").status_code == 200
    schema = client.get("/openapi.json").json()
    assert schema["info"]["title"] == "SafeGuard AI"
    assert "/api/v1/health" in schema["paths"]
    assert "503" in schema["paths"]["/api/v1/ready"]["get"]["responses"]


@pytest.mark.parametrize("origin", ["http://localhost:3000", "http://127.0.0.1:3000"])
def test_allowed_origins_and_preflight(client: TestClient, origin: str) -> None:
    response = client.get("/api/v1/health", headers={"Origin": origin})
    assert response.headers["access-control-allow-origin"] == origin
    assert response.headers["access-control-allow-credentials"] == "true"
    response = client.options(
        "/api/v1/health",
        headers={"Origin": origin, "Access-Control-Request-Method": "GET"},
    )
    assert response.status_code == 200
    assert response.headers["access-control-allow-origin"] == origin


def test_disallowed_origins_and_methods(client: TestClient) -> None:
    response = client.get(
        "/api/v1/health", headers={"Origin": "https://untrusted.example"}
    )
    assert "access-control-allow-origin" not in response.headers
    response = client.options(
        "/api/v1/health",
        headers={
            "Origin": "http://localhost:3000",
            "Access-Control-Request-Method": "DELETE",
        },
    )
    assert response.status_code == 400


def test_unexpected_error_is_sanitized_and_has_cors(
    api: FastAPI, client: TestClient
) -> None:
    @api.get("/test-failure")
    def failure() -> None:
        raise RuntimeError("private-secret")

    response = client.get("/test-failure", headers={"Origin": "http://localhost:3000"})
    assert response.status_code == 500
    assert response.json() == {"detail": "Internal server error"}
    assert response.headers["access-control-allow-origin"] == "http://localhost:3000"


def test_access_log_excludes_query_and_headers(
    client: TestClient, caplog: pytest.LogCaptureFixture
) -> None:
    caplog.set_level(logging.INFO, logger="app.main")
    client.get(
        "/api/v1/health?token=private-query",
        headers={"Authorization": "Bearer private-header"},
    )
    record = next(record for record in caplog.records if record.name == "app.main")
    access = json.loads(JsonFormatter().format(record))
    assert access["path"] == "/api/v1/health"
    assert access["method"] == "GET"
    assert access["status"] == 200
    assert access["duration_ms"] >= 0
    assert access["timestamp"].endswith("+00:00")
    assert "private-query" not in json.dumps(access)
    assert "private-header" not in json.dumps(access)
