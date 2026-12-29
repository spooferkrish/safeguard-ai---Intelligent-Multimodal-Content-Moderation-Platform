"""Opt-in real Azure tests using harmless inputs and temporary persistence."""

import os
from io import BytesIO
from secrets import token_urlsafe

import pytest
from alembic import command
from alembic.config import Config
from auth_helpers import account, authorize
from fastapi.testclient import TestClient
from PIL import Image
from sqlalchemy.orm import Session

from app.core.config import BACKEND_ROOT, Settings
from app.database.session import create_database_engine
from app.main import create_app
from app.models import ModerationResult, Submission
from app.services.moderation_setup import DEFAULT_VERSION, ensure_default_policy

pytestmark = pytest.mark.skipif(
    os.getenv("RUN_AZURE_LIVE") != "1",
    reason="Requires explicit RUN_AZURE_LIVE=1 and private Azure configuration",
)


@pytest.mark.parametrize("kind", ["text", "image"])
def test_real_azure_moderation_and_persistence(tmp_path, kind):
    private = Settings()
    if (
        not private.azure_content_safety_endpoint
        or not private.azure_content_safety_key
    ):
        pytest.skip("Azure credentials are not configured")
    settings = Settings(
        _env_file=None,
        jwt_secret=token_urlsafe(48),
        azure_content_safety_endpoint=private.azure_content_safety_endpoint,
        azure_content_safety_key=private.azure_content_safety_key,
        database_url=f"sqlite:///{(tmp_path / 'live.db').as_posix()}",
        upload_directory=tmp_path / "uploads",
    )
    config = Config(str(BACKEND_ROOT / "alembic.ini"))
    config.attributes["settings"] = settings
    command.upgrade(config, "head")
    engine = create_database_engine(settings)
    try:
        user_id = account(engine, "livecheck")
        with Session(engine) as session, session.begin():
            ensure_default_policy(session)
        with TestClient(create_app(settings)) as client:
            authorize(client, settings, engine, user_id)
            if kind == "text":
                response = client.post(
                    "/api/v1/moderation/text",
                    json={"text": "Hello community. Wishing everyone a pleasant day."},
                )
            else:
                stream = BytesIO()
                with Image.new("RGB", (128, 128), (180, 205, 225)) as image:
                    image.save(stream, format="PNG")
                response = client.post(
                    "/api/v1/moderation/image",
                    files={"file": ("neutral.png", stream.getvalue(), "image/png")},
                )
            assert response.status_code == 201, response.json()
            data = response.json()
            assert data["results"][0]["provider"] == "azure_content_safety"
            allowed_scores = range(8) if kind == "text" else {0, 2, 4, 6}
            assert all(
                data["results"][0][category + "_severity"] in allowed_scores
                for category in ("hate", "violence", "self_harm", "sexual")
            )
            assert data["decisions"][0]["policy_version"] == DEFAULT_VERSION
            assert client.get(f"/api/v1/moderation/{data['id']}").status_code == 200
        engine.dispose()
        with Session(engine) as session:
            assert session.get(Submission, data["id"]).status == data["status"]
            assert session.get(ModerationResult, data["results"][0]["id"]).raw_result[
                "categoriesAnalysis"
            ]
    finally:
        engine.dispose()
