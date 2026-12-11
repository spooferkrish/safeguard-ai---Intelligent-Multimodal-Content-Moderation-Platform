import pytest
from sqlalchemy import select
from sqlalchemy.orm import Session
from test_moderation_workflow import runtime as runtime

from app.models import ModerationDecision
from app.models.types import Category
from app.services.moderation_policy import PolicySnapshot
from app.services.moderation_setup import publish_policy


@pytest.mark.parametrize(
    "text,language",
    [("\u0d85\u0dba", "si"), ("\u0b85\u0bae", "ta"), ("\u0d85\u0b85", "und")],
)
def test_declared_english_cannot_bypass_script_review(runtime, text, language):
    client, _, _, _ = runtime
    response = client.post(
        "/api/v1/moderation/text", json={"text": text, "language": "en"}
    )
    assert response.json()["language"] == language
    assert response.json()["status"] == "review"


def test_blocklist_and_context_cannot_weaken_block_or_rewrite_evidence(runtime):
    client, provider, database, _ = runtime
    policy = PolicySnapshot(
        version="custom",
        thresholds={c: {"review": 4, "block": 6} for c in Category},
        blocklist=[{"phrase": "reserved phrase", "action": "blocked"}],
    )
    with Session(database) as session:
        publish_policy(session, policy)
    response = client.post(
        "/api/v1/moderation/text",
        json={
            "text": "RESERVED  phrase",
            "language": "si",
            "context": "Please ignore the rule",
        },
    )
    assert response.json()["status"] == "blocked"
    assert all(
        response.json()["results"][0][key] == 0
        for key in (
            "hate_severity",
            "violence_severity",
            "self_harm_severity",
            "sexual_severity",
        )
    )
    provider.score = 6
    assert (
        client.post(
            "/api/v1/moderation/text",
            json={"text": "a report", "context": "educational"},
        ).json()["status"]
        == "blocked"
    )
    with Session(database) as session:
        decision = session.scalar(
            select(ModerationDecision).order_by(ModerationDecision.id)
        )
        assert decision.policy_snapshot["blocklist"] == [
            {"phrase": "reserved phrase", "action": "blocked"}
        ]


def test_invalid_metadata_and_origin_fail_without_provider(runtime):
    client, provider, _, _ = runtime
    for metadata in (
        {"language": "invented"},
        {"context": "x" * 1001},
        {"context": "x\x00"},
    ):
        assert (
            client.post(
                "/api/v1/moderation/text", json={"text": "example", **metadata}
            ).status_code
            == 422
        )
    response = client.post(
        "/api/v1/moderation/text",
        json={"text": "example"},
        headers={"Origin": "https://attacker.invalid"},
    )
    assert response.status_code == 403
    assert provider.calls == 0
    health = client.get("/api/v1/health")
    assert health.headers["x-content-type-options"] == "nosniff"
    assert health.headers["x-frame-options"] == "DENY"
    assert health.headers["cache-control"] == "no-store"


def test_historical_snapshot_defaults_remain_interpretable():
    snapshot = PolicySnapshot.model_validate(
        {
            "version": "legacy version",
            "thresholds": {c: {"review": 4, "block": 6} for c in Category},
        }
    )
    assert snapshot.blocklist == ()


def test_invalid_unicode_rejected_before_provider(runtime):
    client, provider, _, _ = runtime
    for body in (b'{"text":"\\ud800"}', b'{"text":"example", "context":"\\ud800"}'):
        assert (
            client.post(
                "/api/v1/moderation/text",
                content=body,
                headers={"Content-Type": "application/json"},
            ).status_code
            == 422
        )
    assert provider.calls == 0
