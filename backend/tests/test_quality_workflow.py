import pytest
from auth_helpers import account, authorize
from test_moderation_workflow import runtime as runtime

from app.models.types import Role


@pytest.mark.parametrize("language", ["si", "ta", "und"])
def test_language_never_auto_approves(runtime, language):
    client, provider, _, _ = runtime
    response = client.post(
        "/api/v1/moderation/text", json={"text": "Hello", "language": language}
    )
    assert response.status_code == 201
    assert response.json()["status"] == "review"
    provider.score = 6
    assert (
        client.post(
            "/api/v1/moderation/text", json={"text": "Hello", "language": language}
        ).json()["status"]
        == "blocked"
    )


def test_duplicate_advisory_is_owner_scoped_and_does_not_skip_provider(runtime):
    client, provider, database, settings = runtime
    first = client.post("/api/v1/moderation/text", json={"text": "Same text"}).json()
    second = client.post(
        "/api/v1/moderation/text", json={"text": "  SAME   text  "}
    ).json()
    assert not first["duplicate_detected"] and second["duplicate_detected"]
    assert "fingerprint" not in second
    other = account(database, "other-owner", Role.USER)
    authorize(client, settings, database, other)
    third = client.post("/api/v1/moderation/text", json={"text": "same text"}).json()
    assert not third["duplicate_detected"]
    assert provider.calls == 3


def test_context_requires_review_and_is_retained_as_untrusted_metadata(runtime):
    client, _, _, _ = runtime
    response = client.post(
        "/api/v1/moderation/text",
        json={"text": "A quotation", "context": "Quoted for a report"},
    )
    assert response.json()["status"] == "review"
    assert response.json()["context"] == "Quoted for a report"
