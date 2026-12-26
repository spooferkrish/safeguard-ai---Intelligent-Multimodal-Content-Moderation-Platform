"""Validated environment configuration, independent of the launch directory."""

import os
from pathlib import Path
from typing import Literal
from urllib.parse import urlsplit

from pydantic import Field, SecretStr, field_validator, model_validator
from pydantic_settings import (
    BaseSettings,
    PydanticBaseSettingsSource,
    SettingsConfigDict,
)
from pydantic_settings.sources import SecretsSettingsSource
from sqlalchemy.engine import make_url
from sqlalchemy.exc import ArgumentError

BACKEND_ROOT = Path(__file__).resolve().parents[2]


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=BACKEND_ROOT / ".env",
        env_file_encoding="utf-8",
        extra="ignore",
        hide_input_in_errors=True,
    )

    @classmethod
    def settings_customise_sources(
        cls,
        settings_cls: type[BaseSettings],
        init_settings: PydanticBaseSettingsSource,
        env_settings: PydanticBaseSettingsSource,
        dotenv_settings: PydanticBaseSettingsSource,
        file_secret_settings: PydanticBaseSettingsSource,
    ) -> tuple[PydanticBaseSettingsSource, ...]:
        directory = os.getenv("SECRETS_DIRECTORY")
        if directory:
            if not Path(directory).is_dir():
                raise ValueError("Configured secrets directory is unavailable")
            if getattr(file_secret_settings, "secrets_dir", None) is None:
                file_secret_settings = SecretsSettingsSource(
                    settings_cls, secrets_dir=directory
                )
            return init_settings, env_settings, file_secret_settings, dotenv_settings
        return init_settings, env_settings, dotenv_settings, file_secret_settings

    app_env: Literal["development", "test", "production"] = "development"
    log_level: Literal["DEBUG", "INFO", "WARNING", "ERROR", "CRITICAL"] = "INFO"
    cors_origins: list[str] = [
        "http://localhost:3000",
        "http://127.0.0.1:3000",
    ]
    database_url: str = "sqlite:///data/safeguard.db"
    jwt_secret: SecretStr | None = None
    google_client_id: str | None = None
    google_client_secret: SecretStr | None = None
    google_redirect_uri: str | None = None
    frontend_origin: str | None = None

    @field_validator(
        "google_client_id",
        "google_client_secret",
        "google_redirect_uri",
        "frontend_origin",
        mode="before",
    )
    @classmethod
    def optional_google_setting(cls, value: object) -> object:
        return value.strip() or None if isinstance(value, str) else value

    @model_validator(mode="after")
    def google_configuration(self) -> "Settings":
        values = (
            self.google_client_id,
            self.google_client_secret,
            self.google_redirect_uri,
            self.frontend_origin,
        )
        if any(values) and not all(values):
            raise ValueError("Google authentication requires all four Google settings")
        if not any(values):
            return self
        for value in (self.google_redirect_uri, self.frontend_origin):
            url = urlsplit(value or "")
            if (
                not url.hostname
                or url.username
                or url.password
                or url.query
                or url.fragment
                or (
                    url.scheme != "https"
                    and not (
                        self.app_env != "production"
                        and url.scheme == "http"
                        and url.hostname in {"localhost", "127.0.0.1"}
                    )
                )
            ):
                raise ValueError("Google URLs must use HTTPS or development loopback")
        callback = urlsplit(self.google_redirect_uri or "")
        frontend = urlsplit(self.frontend_origin or "")
        if (
            callback.path != "/api/v1/auth/google/callback"
            or frontend.path
            or callback.hostname != frontend.hostname
            or callback.scheme != frontend.scheme
            or self.frontend_origin not in self.cors_origins
        ):
            raise ValueError(
                "Google callback and allowed frontend must share a hostname"
            )
        return self

    @field_validator("jwt_secret", mode="before")
    @classmethod
    def signing_secret(cls, value: object) -> SecretStr | None:
        if value is None:
            return None
        raw = value.get_secret_value() if isinstance(value, SecretStr) else value
        if not isinstance(raw, str):
            raise ValueError("JWT_SECRET must be a string")
        if not raw.strip():
            return None
        if len(raw.encode()) < 32:
            raise ValueError("JWT_SECRET must contain at least 32 bytes")
        return SecretStr(raw)

    azure_content_safety_endpoint: str | None = None
    azure_content_safety_key: SecretStr | None = None
    azure_prompt_shields_enabled: bool = False
    azure_openai_endpoint: str | None = None
    azure_openai_api_key: SecretStr | None = None
    azure_openai_deployment: str | None = Field(
        default=None, pattern=r"^[A-Za-z0-9][A-Za-z0-9_.-]{0,127}$"
    )
    azure_openai_api_version: str | None = Field(
        default=None, pattern=r"^\d{4}-\d{2}-\d{2}(?:-preview)?$"
    )
    upload_directory: Path = BACKEND_ROOT / "data" / "uploads"

    @field_validator(
        "azure_content_safety_endpoint", "azure_openai_endpoint", mode="before"
    )
    @classmethod
    def azure_endpoint(cls, value: str | None) -> str | None:
        if value is None or not value.strip():
            return None
        parsed = urlsplit(value.strip())
        if (
            parsed.scheme != "https"
            or not parsed.hostname
            or parsed.username
            or parsed.password
            or parsed.query
            or parsed.fragment
            or parsed.path not in {"", "/"}
            or parsed.port not in {None, 443}
        ):
            raise ValueError("Azure endpoint must be an HTTPS resource origin")
        return value.strip().rstrip("/")

    @field_validator(
        "azure_content_safety_key",
        "azure_openai_api_key",
        "azure_openai_deployment",
        "azure_openai_api_version",
        mode="before",
    )
    @classmethod
    def azure_key(cls, value: str | None) -> str | None:
        return value.strip() or None if isinstance(value, str) else value

    @field_validator("upload_directory")
    @classmethod
    def uploads(cls, value: Path) -> Path:
        return (value if value.is_absolute() else BACKEND_ROOT / value).resolve()

    @field_validator("cors_origins")
    @classmethod
    def validate_origins(cls, origins: list[str]) -> list[str]:
        for origin in origins:
            parsed = urlsplit(origin)
            if (
                parsed.scheme not in {"http", "https"}
                or not parsed.hostname
                or parsed.username is not None
                or parsed.password is not None
                or parsed.path
                or parsed.query
                or parsed.fragment
                or "*" in origin
            ):
                raise ValueError("CORS origins must be explicit HTTP(S) origins")
            _ = parsed.port
        return origins

    @field_validator("database_url")
    @classmethod
    def resolve_database_url(cls, value: str) -> str:
        try:
            url = make_url(value)
        except ArgumentError as exc:
            raise ValueError("DATABASE_URL must be a valid SQLAlchemy URL") from exc
        if (
            url.drivername not in {"sqlite", "sqlite+pysqlite"}
            or not url.database
            or url.database == ":memory:"
            or url.database.startswith("file:")
            or url.query
            or url.host
            or url.username
            or url.password
        ):
            raise ValueError("DATABASE_URL must identify a persistent SQLite file")
        path = Path(url.database)
        if not path.is_absolute():
            path = BACKEND_ROOT / path
        return url.set(database=path.resolve().as_posix()).render_as_string()
