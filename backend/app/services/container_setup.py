"""Create private container configuration without rotating existing credentials."""

import json
from pathlib import Path
from secrets import token_urlsafe

from app.core.config import Settings


def initialize(directory: Path, settings: Settings, *, from_native_azure: bool) -> None:
    directory = directory.resolve()
    secrets = directory / "secrets"
    secrets.mkdir(parents=True, exist_ok=True)
    jwt = secrets / "JWT_SECRET"
    if not jwt.exists():
        with jwt.open("x", encoding="utf-8") as stream:
            stream.write(token_urlsafe(48))
    google_secret = secrets / "GOOGLE_CLIENT_SECRET"
    if not google_secret.exists():
        google_secret.touch(exist_ok=False)
    for name, value in (
        ("AZURE_CONTENT_SAFETY_KEY", settings.azure_content_safety_key),
        ("AZURE_OPENAI_API_KEY", settings.azure_openai_api_key),
    ):
        target = secrets / name
        if not target.exists():
            target.touch(exist_ok=False)
        if (
            from_native_azure
            and value
            and not target.read_text(encoding="utf-8").strip()
        ):
            target.write_text(value.get_secret_value(), encoding="utf-8")
    config = directory / "compose.env"
    if not config.exists():
        fields = {
            "APP_HOST": "localhost",
            "PUBLIC_ORIGIN": "https://localhost",
            "BIND_ADDRESS": "127.0.0.1",
            "SECRETS_PATH": secrets.as_posix(),
            "GOOGLE_CLIENT_ID": "",
            "GOOGLE_REDIRECT_URI": "",
            "FRONTEND_ORIGIN": "",
            "AZURE_CONTENT_SAFETY_ENDPOINT": settings.azure_content_safety_endpoint
            or "",
            "AZURE_PROMPT_SHIELDS_ENABLED": str(
                settings.azure_prompt_shields_enabled
            ).lower(),
            "AZURE_OPENAI_ENDPOINT": settings.azure_openai_endpoint or "",
            "AZURE_OPENAI_DEPLOYMENT": settings.azure_openai_deployment or "",
            "AZURE_OPENAI_API_VERSION": settings.azure_openai_api_version
            or "2024-10-21",
        }
        with config.open("x", encoding="utf-8") as stream:
            stream.write(
                "\n".join(f"{key}={json.dumps(value)}" for key, value in fields.items())
                + "\n"
            )
