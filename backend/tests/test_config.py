from pathlib import Path

import pytest
from pydantic import ValidationError
from sqlalchemy.engine import make_url

from app.core.config import BACKEND_ROOT, Settings


def test_default_database_path_is_independent_of_launch_directory(
    monkeypatch: pytest.MonkeyPatch, tmp_path: Path
) -> None:
    monkeypatch.chdir(tmp_path)
    settings = Settings(_env_file=None)
    assert (
        make_url(settings.database_url).database
        == (BACKEND_ROOT / "data" / "safeguard.db").as_posix()
    )


def test_environment_overrides_settings(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("LOG_LEVEL", "WARNING")
    monkeypatch.setenv("CORS_ORIGINS", '["https://safeguard.example"]')
    settings = Settings(_env_file=None)
    assert settings.log_level == "WARNING"
    assert settings.cors_origins == ["https://safeguard.example"]


@pytest.mark.parametrize(
    "value",
    [
        "broken",
        "postgresql://localhost/app",
        "sqlite://",
        "sqlite:///:memory:",
        "sqlite:///file:temporary",
        "sqlite:///data.db?mode=memory",
    ],
)
def test_invalid_or_nonpersistent_database_urls_are_rejected(value: str) -> None:
    with pytest.raises(ValidationError):
        Settings(_env_file=None, database_url=value)


@pytest.mark.parametrize(
    "origin",
    [
        "*",
        "https://*.example.com",
        "https://example.com/path",
        "https://user:secret@example.com",
        "https://example.com?token=secret",
        "https://example.com#fragment",
        "file://localhost",
        "http://localhost:invalid",
    ],
)
def test_cors_accepts_only_explicit_origins(origin: str) -> None:
    with pytest.raises(ValidationError):
        Settings(_env_file=None, cors_origins=[origin])


def test_invalid_log_level_is_rejected() -> None:
    with pytest.raises(ValidationError):
        Settings(_env_file=None, log_level="VERBOSE")
