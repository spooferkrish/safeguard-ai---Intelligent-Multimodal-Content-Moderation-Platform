"""Moderation integration tests use an explicitly labelled injected test provider."""

from uuid import uuid4

import pytest
from auth_helpers import account, authorize
from sqlalchemy import func, select
from sqlalchemy.exc import OperationalError
from sqlalchemy.orm import Session
from test_image_storage import image_bytes

from app.integrations.content_safety import Analysis, ModerationError
from app.models import AuditLog, ModerationDecision, ModerationResult
from app.models.types import Category, Decision, Role
from app.repositories import moderation as repository
from app.services.moderation import recheck_threat
from app.services.moderation_policy import SEXUAL_VIOLENCE_SIGNAL, PolicySnapshot
from app.services.moderation_setup import (
    DEFAULT_VERSION,
    ensure_default_policy,
    publish_policy,
)


class MockProvider:
    def __init__(self):
        self.score = 0
        self.error = None
        self.callback = None
        self.calls = 0

    def check_available(self):
        pass

    def analyze_text(self, text):
        self.calls += 1
        if self.callback:
            self.callback()
        if self.error:
            raise self.error
        return Analysis(
            "test_mock", dict.fromkeys(Category, self.score), {"mock": True}
        )

    def analyze_image(self, content):
        return self.analyze_text("test image")


@pytest.fixture
def runtime(database, settings, client, api, tmp_path):
    user_id = account(database, "runtime", Role.ADMIN)
    with Session(database) as session, session.begin():
        ensure_default_policy(session)
    client.auth_principal = authorize(client, settings, database, user_id)
    settings.upload_directory = tmp_path / "uploads"
    provider = MockProvider()
    api.state.content_safety = provider
    return client, provider, database, settings


THREAT_TEXT = "I am gonna rape a fictional person"


def test_multiple_low_scores_do_not_add_up_to_a_review(runtime):
    client, provider, _, _ = runtime
    scores = {
        Category.HATE: 2,
        Category.VIOLENCE: 2,
        Category.SELF_HARM: 1,
        Category.SEXUAL: 0,
    }
    provider.analyze_text = lambda _: Analysis("azure_content_safety", scores, {})
    response = client.post(
        "/api/v1/moderation/text", json={"text": "Example without a threat."}
    )
    assert response.status_code == 201, response.text
    assert response.json()["status"] == "approved"


@pytest.mark.parametrize("violence,sexual", [(0, 0), (0, 2), (6, 2)])
def test_threat_decision_preserves_scores_and_controls_rewrite(
    runtime, violence, sexual
):
    client, provider, _, _ = runtime
    scores = {
        Category.HATE: 2,
        Category.VIOLENCE: violence,
        Category.SELF_HARM: 1,
        Category.SEXUAL: sexual,
    }
    provider.analyze_text = lambda _: Analysis("azure_content_safety", scores, {})
    response = client.post("/api/v1/moderation/text", json={"text": THREAT_TEXT})
    assert response.status_code == 201, response.text
    data = response.json()
    record_id = data["id"]
    assert data["results"][0]["violence_severity"] == violence
    assert data["results"][0]["sexual_severity"] == sexual
    assert data["results"][0]["self_harm_severity"] == 1
    assert data["decisions"][0]["signal"] == SEXUAL_VIOLENCE_SIGNAL
    assert data["status"] == ("review" if violence == 0 else "blocked")
    if violence == 0:
        queue = client.get("/api/v1/reviews?priority=high").json()
        assert [row["id"] for row in queue["items"]] == [record_id]
        detail = client.get(f"/api/v1/reviews/{record_id}").json()
        assert detail["workflow"]["priority"] == "high"
    view = client.get(f"/api/v1/moderation/{record_id}/rewrite").json()
    assert view["original_scores"]["self-harm"] == 1
    assert view["eligibility_reason"] == "sexual_violence_threat"
    assert not view["can_request"]
    denied = client.post(
        "/api/v1/moderation/rewrite",
        json={"submission_id": record_id, "request_key": str(uuid4())},
    )
    assert denied.status_code == 422
    assert denied.json()["detail"] == "sexual_violence_threat"


def test_recheck_appends_decision_to_historical_approval(runtime, monkeypatch):
    client, provider, database, _ = runtime
    provider.analyze_text = lambda _: Analysis(
        "azure_content_safety", dict.fromkeys(Category, 2), {}
    )
    with monkeypatch.context() as historical:
        historical.setattr(
            "app.services.moderation_policy.has_sexual_violence_threat", lambda _: False
        )
        response = client.post("/api/v1/moderation/text", json={"text": THREAT_TEXT})
    original = response.json()
    assert original["status"] == "approved"
    record_id = original["id"]
    with Session(database) as session:
        assert recheck_threat(session, record_id) == Decision.REVIEW
        assert recheck_threat(session, record_id) is None
        assert (
            session.scalar(
                select(func.count())
                .select_from(AuditLog)
                .where(AuditLog.action == "moderation.threat_rechecked")
            )
            == 1
        )
    refreshed = client.get(f"/api/v1/moderation/{record_id}").json()
    assert refreshed["status"] == "review"
    assert refreshed["results"] == original["results"]
    assert refreshed["decisions"][0] == original["decisions"][0]
    assert refreshed["decisions"][1]["signal"] == SEXUAL_VIOLENCE_SIGNAL
    final = client.post(
        f"/api/v1/reviews/{record_id}/decision", json={"action": "approve"}
    )
    assert final.status_code == 200
    assert final.json()["status"] == "approved"
    with Session(database) as session:
        assert recheck_threat(session, record_id) is None


@pytest.mark.parametrize(
    "score,status",
    [(0, "approved"), (2, "approved"), (3, "review"), (4, "blocked"), (5, "blocked")],
)
def test_text_outcomes_and_atomic_records(runtime, score, status):
    client, provider, database, settings = runtime
    provider.score = score
    original = "  Original text\nkept exactly. "
    response = client.post("/api/v1/moderation/text", json={"text": original})
    assert response.status_code == 201, response.text
    data = response.json()
    assert data["status"] == status and data["original_text"] == original
    assert data["results"][0]["provider"] == "test_mock"
    assert data["decisions"][0]["policy_snapshot"]["version"] == DEFAULT_VERSION
    record_id = data["id"]
    assert client.get(f"/api/v1/moderation/{record_id}").json() == data
    assert client.get("/api/v1/moderation/history").json()["total"] == 1
    assert client.get("/api/v1/analytics/overview").json()["total"] == 1
    assert client.get("/api/v1/reviews").json()["total"] == (
        1 if status == "review" else 0
    )
    with Session(database) as session:
        assert session.scalar(select(func.count()).select_from(ModerationResult)) == 1
        assert session.scalar(select(func.count()).select_from(ModerationDecision)) == 1
        assert set(session.scalars(select(AuditLog.action))) == {
            "policy.initialized",
            "submission.created",
            "moderation.completed",
        }


@pytest.mark.parametrize(
    "body",
    [
        {},
        {"text": ""},
        {"text": " \n "},
        {"text": "x" * 5001},
        {"text": 22},
        {"text": "x", "user_id": 999},
        {"text": "x\x00y"},
    ],
)
def test_invalid_text_never_calls_provider(runtime, body):
    client, provider, database, settings = runtime
    assert client.post("/api/v1/moderation/text", json=body).status_code == 422
    assert provider.calls == 0
    assert client.get("/api/v1/submissions").json()["total"] == 0


def test_authentication_fails_before_submission(runtime):
    client, provider, database, settings = runtime
    client.cookies.clear()
    assert (
        client.post("/api/v1/moderation/text", json={"text": "Valid"}).status_code
        == 401
    )
    assert provider.calls == 0
    authorize(client, settings, database, client.auth_principal.id, Role.ADMIN)
    assert client.get("/api/v1/submissions").json()["total"] == 0


@pytest.mark.parametrize(
    "status,code",
    [
        (503, "azure_credentials_rejected"),
        (504, "azure_timeout"),
        (429, "azure_rate_limited"),
        (502, "invalid_provider_response"),
    ],
)
def test_failed_provider_persists_failed_submission(runtime, status, code):
    client, provider, database, settings = runtime
    provider.error = ModerationError(status, code, 12 if status == 429 else None)
    response = client.post("/api/v1/moderation/text", json={"text": "Valid"})
    assert response.status_code == status
    data = client.get(f"/api/v1/moderation/{response.json()['submission_id']}").json()
    assert data["status"] == "failed" and data["results"] == data["decisions"] == []
    if status == 429:
        assert response.headers["retry-after"] == "12"
    with Session(database) as session:
        log = session.scalar(
            select(AuditLog).where(AuditLog.action == "moderation.failed")
        )
        assert log.action == "moderation.failed" and log.event_metadata["code"] == code


def test_final_persistence_failure_rolls_back_evidence(runtime, monkeypatch):
    client, provider, database, settings = runtime
    original = repository.complete

    def fail(*args, **kwargs):
        original(*args, **kwargs)
        raise OperationalError("PRIVATE-SQL", {}, Exception("private detail"))

    monkeypatch.setattr(repository, "complete", fail)
    response = client.post("/api/v1/moderation/text", json={"text": "Valid"})
    assert response.status_code == 503
    assert "PRIVATE" not in response.text
    data = client.get(f"/api/v1/moderation/{response.json()['submission_id']}").json()
    assert data["status"] == "failed" and data["results"] == data["decisions"] == []


def test_policy_snapshot_survives_inflight_activation(runtime):
    client, provider, database, settings = runtime
    provider.score = 2

    def activate():
        with Session(database, expire_on_commit=False) as session:
            publish_policy(
                session,
                PolicySnapshot(
                    version="v2",
                    thresholds={
                        category: {"review": 2, "block": 6} for category in Category
                    },
                ),
            )

    provider.callback = activate
    data = client.post("/api/v1/moderation/text", json={"text": "Valid"}).json()
    assert data["status"] == "approved"
    assert data["decisions"][0]["policy_version"] == DEFAULT_VERSION
    provider.callback = None
    assert (
        client.post("/api/v1/moderation/text", json={"text": "Valid"}).json()["status"]
        == "review"
    )


def test_image_ignores_spoofed_name_and_mime(runtime):
    client, provider, database, settings = runtime
    response = client.post(
        "/api/v1/moderation/image",
        files={"file": ("../../bad.exe", image_bytes(), "text/plain")},
    )
    assert response.status_code == 201, response.text
    assert response.json()["image_available"]
    assert "image_path" not in response.text
    files = list(settings.upload_directory.iterdir())
    assert len(files) == 1 and files[0].suffix == ".png" and len(files[0].stem) == 32


def test_image_initial_database_failure_removes_staged_file(runtime, monkeypatch):
    client, provider, database, settings = runtime

    def fail(*args, **kwargs):
        raise OperationalError("private", {}, Exception("private"))

    monkeypatch.setattr(repository, "begin_submission", fail)
    assert (
        client.post(
            "/api/v1/moderation/image",
            files={"file": ("image.png", image_bytes(), "image/png")},
        ).status_code
        == 503
    )
    assert list(settings.upload_directory.iterdir()) == []
    assert provider.calls == 0


def test_failed_image_keeps_recorded_file(runtime):
    client, provider, database, settings = runtime
    provider.error = ModerationError(503, "azure_unavailable")
    response = client.post(
        "/api/v1/moderation/image",
        files={"file": ("image.png", image_bytes(), "image/png")},
    )
    assert response.status_code == 503
    assert len(list(settings.upload_directory.iterdir())) == 1


def test_image_form_requires_one_file(runtime):
    client, provider, database, settings = runtime
    files = [
        ("file", ("one.png", image_bytes(), "image/png")),
        ("file", ("two.png", image_bytes(), "image/png")),
    ]
    assert client.post("/api/v1/moderation/image", files=files).status_code == 422
    assert provider.calls == 0


def test_raw_upload_limit_and_untrusted_origin(runtime):
    client, provider, database, settings = runtime
    assert (
        client.post(
            "/api/v1/moderation/image",
            content=b"x" * 4_100_001,
            headers={"Content-Type": "multipart/form-data; boundary=test"},
        ).status_code
        == 413
    )
    assert (
        client.post(
            "/api/v1/moderation/text",
            json={"text": "Valid"},
            headers={"Origin": "https://evil.example"},
        ).status_code
        == 403
    )
    assert provider.calls == 0


def test_streaming_upload_limit(runtime):
    client, provider, database, settings = runtime

    def body():
        for _ in range(5):
            yield b"x" * 1_000_000

    response = client.post(
        "/api/v1/moderation/image",
        content=body(),
        headers={"Content-Type": "multipart/form-data; boundary=test"},
    )
    assert response.status_code == 413, response.text
    assert provider.calls == 0


def test_cors_allows_moderation_posts(runtime):
    client, *_ = runtime
    response = client.options(
        "/api/v1/moderation/text",
        headers={
            "Origin": "http://localhost:3000",
            "Access-Control-Request-Method": "POST",
            "Access-Control-Request-Headers": "Content-Type",
        },
    )
    assert response.status_code == 200


def test_failed_persistence_logs_exclude_content(runtime, monkeypatch, caplog):
    client, provider, database, settings = runtime
    secret = "PRIVATE-USER-CONTENT"

    def fail(*args, **kwargs):
        raise OperationalError("INSERT", {"text": secret}, Exception("secret-key"))

    monkeypatch.setattr(repository, "begin_submission", fail)
    client.post("/api/v1/moderation/text", json={"text": secret})
    assert secret not in caplog.text and "secret-key" not in caplog.text


def test_recovery_marks_only_processing(runtime):
    client, provider, database, settings = runtime
    client.post("/api/v1/moderation/text", json={"text": "Valid"})
    with Session(database, expire_on_commit=False) as session, session.begin():
        row = repository.begin_submission(
            session, client.auth_principal.id, "text", "Interrupted", None
        )
        record_id = row.id
    with Session(database) as session, session.begin():
        for item in repository.interrupted(session):
            repository.fail(session, item, "interrupted_request")
    assert client.get(f"/api/v1/moderation/{record_id}").json()["status"] == "failed"
    assert client.get("/api/v1/submissions?status=approved").json()["total"] == 1


def test_storage_failure_is_sanitized(runtime, monkeypatch):
    client, provider, database, settings = runtime

    def fail(*args):
        raise OSError("private storage path")

    monkeypatch.setattr("app.services.moderation.save_image", fail)
    response = client.post(
        "/api/v1/moderation/image",
        files={"file": ("image.png", image_bytes(), "image/png")},
    )
    assert response.status_code == 503
    assert response.json() == {"detail": "image_storage_unavailable"}
    assert provider.calls == 0


def test_json_logs_retain_safe_moderation_context():
    import json
    import logging

    from app.core.logging import JsonFormatter

    record = logging.LogRecord(
        "moderation", logging.INFO, "", 0, "Moderation completed", (), None
    )
    record.submission_id = 42
    record.provider = "test_mock"
    record.error_code = "azure_timeout"
    record.secret_key = "PRIVATE-KEY"
    output = JsonFormatter().format(record)
    parsed = json.loads(output)
    assert parsed["submission_id"] == 42 and parsed["provider"] == "test_mock"
    assert parsed["error_code"] == "azure_timeout"
    assert "PRIVATE-KEY" not in output
