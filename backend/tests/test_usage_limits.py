import pytest
from sqlalchemy.orm import Session
from test_moderation_workflow import runtime as runtime

from app.integrations.content_safety import ModerationError
from app.services.usage_limits import reserve_usage


def test_moderation_limit_precedes_provider_and_survives_sessions(runtime):
    client, provider, database, _ = runtime
    for _ in range(20):
        response = client.post(
            "/api/v1/moderation/text", json={"text": "ordinary text"}
        )
        assert response.status_code == 201, response.text
    response = client.post("/api/v1/moderation/text", json={"text": "another"})
    assert response.status_code == 429
    assert response.headers["retry-after"] == "60"
    assert provider.calls == 20
    with Session(database) as session, session.begin():
        with pytest.raises(ModerationError, match="moderation_rate_limited"):
            reserve_usage(session, client.auth_principal.id, "moderation")


def test_rewrite_limit_is_per_user_and_operation(session):
    with session.begin():
        for _ in range(3):
            reserve_usage(session, 42, "rewrite")
        reserve_usage(session, 43, "rewrite")
        reserve_usage(session, 42, "moderation")
    with session.begin(), pytest.raises(ModerationError, match="rewrite_rate_limited"):
        reserve_usage(session, 42, "rewrite")
