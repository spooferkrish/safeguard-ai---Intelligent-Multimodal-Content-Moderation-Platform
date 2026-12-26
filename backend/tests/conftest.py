from collections.abc import Iterator
from pathlib import Path

import pytest
from alembic import command
from alembic.config import Config
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.core.config import BACKEND_ROOT, Settings
from app.database.session import create_database_engine
from app.main import create_app


@pytest.fixture(autouse=True)
def clean_environment(monkeypatch: pytest.MonkeyPatch) -> None:
    for name in (
        "GOOGLE_CLIENT_ID",
        "GOOGLE_CLIENT_SECRET",
        "GOOGLE_REDIRECT_URI",
        "FRONTEND_ORIGIN",
        "APP_ENV",
        "JWT_SECRET",
        "LOG_LEVEL",
        "CORS_ORIGINS",
        "DATABASE_URL",
        "AZURE_CONTENT_SAFETY_ENDPOINT",
        "AZURE_CONTENT_SAFETY_KEY",
        "AZURE_PROMPT_SHIELDS_ENABLED",
        "AZURE_OPENAI_ENDPOINT",
        "AZURE_OPENAI_API_KEY",
        "AZURE_OPENAI_DEPLOYMENT",
        "AZURE_OPENAI_API_VERSION",
        "MODERATION_OPERATOR_USER_ID",
        "UPLOAD_DIRECTORY",
        "SECRETS_DIRECTORY",
    ):
        monkeypatch.delenv(name, raising=False)


@pytest.fixture
def settings(tmp_path: Path) -> Settings:
    return Settings(
        _env_file=None,
        app_env="test",
        jwt_secret="test-only-signing-secret-at-least-64-bytes-for-secure-test-signatures",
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
    with TestClient(
        application,
        raise_server_exceptions=False,
        headers={"Origin": "http://127.0.0.1:3000"},
    ) as connection:
        yield connection


@pytest.fixture
def database(settings: Settings):
    config = Config(str(BACKEND_ROOT / "alembic.ini"))
    config.attributes["settings"] = settings
    command.upgrade(config, "head")
    engine = create_database_engine(settings)
    try:
        yield engine
    finally:
        engine.dispose()


@pytest.fixture
def session(database):
    with Session(database, expire_on_commit=False) as value:
        yield value
