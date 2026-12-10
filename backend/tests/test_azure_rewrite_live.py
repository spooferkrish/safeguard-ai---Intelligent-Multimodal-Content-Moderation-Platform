"""Opt-in paid-service verification; default tests never require cloud access."""

import os
from uuid import uuid4

import pytest
from alembic import command
from alembic.config import Config
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.core.config import BACKEND_ROOT, Settings
from app.database.session import create_database_engine
from app.main import create_app
from app.services.moderation_setup import setup

pytestmark = pytest.mark.skipif(
    os.getenv("RUN_AZURE_OPENAI_LIVE") != "1",
    reason="Requires explicit RUN_AZURE_OPENAI_LIVE=1 and a working private deployment",
)


def test_real_rewrite_is_reanalyzed_and_persisted(tmp_path):
    private = Settings()
    settings = Settings(
        _env_file=None,
        **{
            **private.model_dump(),
            "app_env": "test",
            "database_url": f"sqlite:///{(tmp_path / 'live-rewrite.db').as_posix()}",
            "moderation_operator_user_id": None,
        },
    )
    config = Config(str(BACKEND_ROOT / "alembic.ini"))
    config.attributes["settings"] = settings
    command.upgrade(config, "head")
    engine = create_database_engine(settings)
    try:
        with Session(engine) as session:
            settings.moderation_operator_user_id = setup(session)
        with TestClient(create_app(settings)) as client:
            response = client.post(
                "/api/v1/moderation/text",
                json={
                    "text": "This delivery service is fucking useless. "
                    "My paid order is missing. Please investigate and refund "
                    "the missing order."
                },
            )
            assert response.status_code == 201
            record_id = response.json()["id"]
            view = client.get(f"/api/v1/moderation/{record_id}/rewrite").json()
            if not view["eligible"]:
                pytest.skip("Azure judged this input outside the conservative policy")
            response = client.post(
                "/api/v1/moderation/rewrite",
                json={
                    "submission_id": record_id,
                    "request_key": str(uuid4()),
                },
            )
            assert response.status_code == 200
            view = response.json()
            assert view["latest"]["validation_passed"] is True
            assert view["latest"]["rewritten_text"]
            assert view["latest"]["model"]
            assert client.get(f"/api/v1/moderation/{record_id}/rewrite").json() == view
    finally:
        engine.dispose()
