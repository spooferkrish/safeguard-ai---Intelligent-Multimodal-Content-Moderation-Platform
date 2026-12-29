import pytest
from sqlalchemy.orm import Session
from test_rewrites import create
from test_rewrites import runtime as runtime

from app.integrations.azure_openai import Suggestion
from app.integrations.content_safety import ModerationError
from app.models import Submission
from app.models.types import Category
from app.services.moderation_policy import PolicySnapshot
from app.services.moderation_setup import publish_policy


@pytest.mark.parametrize("language", ["si", "ta", "und"])
def test_non_english_refused_without_provider_calls(runtime, language):
    _, ai, safety, database, _, record_id = runtime
    with Session(database) as session, session.begin():
        session.get(Submission, record_id).language = language
    assert create(runtime).status_code == 422
    assert ai.calls == safety.calls == 0


@pytest.mark.parametrize("attack", [True, False])
def test_shield_precedes_single_guarded_model_call(runtime, attack):
    _, ai, safety, _, settings, _ = runtime
    settings.azure_prompt_shields_enabled = True
    safety.shield_prompt = lambda _: attack
    response = create(runtime)
    assert response.status_code == (422 if attack else 200), response.text
    assert ai.calls == safety.calls == (0 if attack else 1)


def test_shield_failure_never_falls_back_to_model(runtime):
    _, ai, safety, _, settings, _ = runtime
    settings.azure_prompt_shields_enabled = True

    def fail(_):
        raise ModerationError(503, "prompt_shields_unsupported")

    safety.shield_prompt = fail
    assert create(runtime).status_code == 503
    assert ai.calls == 0


def test_candidate_rule_failure_is_redacted(runtime):
    client, _, _, database, _, record_id = runtime
    with Session(database) as session:
        publish_policy(
            session,
            PolicySnapshot(
                version="candidate-rules",
                thresholds={c: {"review": 4, "block": 6} for c in Category},
                blocklist=[{"phrase": "respectfully", "action": "review"}],
            ),
        )
    response = create(runtime)
    assert response.status_code == 200
    assert response.json()["latest"]["rewritten_text"] is None
    detail = client.get(f"/api/v1/submissions/{record_id}").json()
    assert all(row["rewritten_text"] is None for row in detail["rewrites"])


def test_candidate_threat_is_withheld_even_when_azure_scores_zero(runtime):
    _, ai, safety, _, _, _ = runtime
    ai.suggest = lambda _: Suggestion(
        "professional_complaint",
        "I will sexually assault a fictional person.",
        "test-model",
    )
    response = create(runtime)
    assert response.status_code == 200
    candidate = response.json()["latest"]
    assert candidate["code"] == "rewrite_not_approved"
    assert candidate["rewritten_text"] is None
    assert safety.calls == 1
