from collections.abc import Iterator
from pathlib import Path

import pytest
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.testclient import TestClient

from app.core.config import Settings
from app.main import create_app


@pytest.fixture(autouse=True)
def clean_environment(monkeypatch: pytest.MonkeyPatch) -> None:
    for name in ("APP_ENV", "LOG_LEVEL", "CORS_ORIGINS", "DATABASE_URL"):
        monkeypatch.delenv(name, raising=False)


@pytest.fixture
def settings(tmp_path: Path) -> Settings:
    return Settings(
        _env_file=None,
        app_env="test",
        database_url=f"sqlite:///{(tmp_path / 'test.db').as_posix()}",
    )


@pytest.fixture
def application(settings: Settings) -> CORSMiddleware:
    return create_app(settings)


@pytest.fixture
def api(application: CORSMiddleware) -> FastAPI:
    assert isinstance(application.app, FastAPI)
    return application.app


@pytest.fixture
def client(application: CORSMiddleware) -> Iterator[TestClient]:
    with TestClient(application, raise_server_exceptions=False) as connection:
        yield connection
