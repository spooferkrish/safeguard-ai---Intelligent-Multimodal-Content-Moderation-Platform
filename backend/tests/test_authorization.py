"""Exercise the complete role and ownership matrix without replacing auth."""

from hashlib import sha256
from uuid import uuid4

import pytest
from auth_helpers import account, authorize
from sqlalchemy import func, select
from sqlalchemy.orm import Session
from starlette.requests import Request
from test_image_storage import image_bytes

from app.models import (
    ModerationDecision,
    ModerationResult,
    ReviewAction,
    Submission,
)
from app.models.types import Role
from app.services.moderation_setup import ensure_default_policy


@pytest.fixture
def scope(database, settings, client, api, tmp_path):
    users = {
        name: account(database, name, role)
        for name, role in (
            ("alpha", Role.USER),
            ("beta", Role.USER),
            ("moderator", Role.MODERATOR),
            ("administrator", Role.ADMIN),
        )
    }
    settings.upload_directory = tmp_path / "private-images"
    settings.upload_directory.mkdir()
    (settings.upload_directory / "fixture.png").write_bytes(image_bytes())
    with Session(database) as session, session.begin():
        ensure_default_policy(session)
        a = Submission(
            user_id=users["alpha"],
            content_type="text",
            original_text="Original complaint",
            status="review",
        )
        b = Submission(
            user_id=users["beta"],
            content_type="text",
            original_text="Private safe text",
            status="approved",
        )
        image = Submission(
            user_id=users["beta"],
            content_type="image",
            image_path="fixture.png",
            status="review",
        )
        session.add_all([a, b, image])
        session.flush()
        for row in (a, b, image):
            session.add(
                ModerationDecision(
                    submission_id=row.id,
                    decision="review" if row.status == "review" else "approved",
                    reason="Original automated evidence",
                    policy_version="azure-four-level-v1",
                )
            )
        session.add(
            ModerationResult(
                submission_id=a.id,
                provider="azure_content_safety",
                hate_severity=4,
                violence_severity=0,
                self_harm_severity=0,
                sexual_severity=0,
                raw_result={
                    "source_text_sha256": sha256(a.original_text.encode()).hexdigest()
                },
            )
        )
        ids = {"alpha": a.id, "beta": b.id, "image": image.id}
    return client, database, settings, users, ids


@pytest.mark.parametrize(
    "path",
    [
        "submissions",
        "submissions/1",
        "submissions/3/image",
        "moderation/history",
        "moderation/1",
        "moderation/1/rewrite",
        "reviews",
        "reviews/1",
        "analytics/overview",
        "admin/users",
        "admin/submissions",
        "admin/policies",
        "admin/audit-logs",
    ],
)
def test_unauthenticated_reads_are_denied(scope, path):
    client, *_ = scope
    assert client.get("/api/v1/" + path).status_code == 401


@pytest.mark.parametrize(
    "path,body",
    [
        ("moderation/text", {"text": "Text"}),
        ("moderation/rewrite", {"submission_id": 1, "request_key": str(uuid4())}),
        ("moderation/1/rewrite/1/decision", {"action": "accept"}),
        ("reviews/1/decision", {"action": "approve"}),
    ],
)
def test_unauthenticated_mutations_are_denied(scope, path, body):
    client, *_ = scope
    assert client.post("/api/v1/" + path, json=body).status_code == 401


def test_user_reads_only_own_rows_and_counts(scope):
    client, database, settings, users, ids = scope
    authorize(client, settings, database, users["alpha"])
    assert client.get("/api/v1/submissions").json()["total"] == 1
    assert client.get("/api/v1/moderation/history").json()["total"] == 1
    assert client.get("/api/v1/submissions?offset=100").json()["items"] == []
    for path in (
        f"submissions/{ids['beta']}",
        f"moderation/{ids['beta']}",
        f"moderation/{ids['beta']}/rewrite",
        f"submissions/{ids['image']}/image",
    ):
        assert client.get("/api/v1/" + path).status_code == 404
    assert (
        client.post(
            "/api/v1/moderation/rewrite",
            json={"submission_id": ids["beta"], "request_key": str(uuid4())},
        ).status_code
        == 404
    )


@pytest.mark.parametrize("role", ["alpha", "moderator"])
@pytest.mark.parametrize(
    "path",
    [
        "admin/users",
        "admin/submissions",
        "admin/policies",
        "admin/audit-logs",
        "analytics/overview",
    ],
)
def test_nonadmin_cannot_use_administration(scope, role, path):
    client, database, settings, users, ids = scope
    authorize(client, settings, database, users[role])
    assert client.get("/api/v1/" + path).status_code == 403


def test_moderator_inspects_only_own_or_flagged_content(scope):
    client, database, settings, users, ids = scope
    authorize(client, settings, database, users["moderator"])
    assert client.get("/api/v1/reviews").json()["total"] == 2
    assert client.get(f"/api/v1/submissions/{ids['alpha']}").status_code == 200
    assert client.get(f"/api/v1/submissions/{ids['beta']}").status_code == 404
    assert client.get(f"/api/v1/submissions/{ids['image']}/image").status_code == 200
    view = client.get(f"/api/v1/moderation/{ids['alpha']}/rewrite").json()
    assert view["can_request"] is False and view["can_decide"] is False
    assert (
        client.post(
            "/api/v1/moderation/rewrite",
            json={"submission_id": ids["alpha"], "request_key": str(uuid4())},
        ).status_code
        == 404
    )


def test_review_decision_is_atomic_visible_and_preserves_azure_evidence(scope):
    client, database, settings, users, ids = scope
    authorize(client, settings, database, users["moderator"])
    response = client.post(
        f"/api/v1/reviews/{ids['alpha']}/decision",
        json={"action": "approve", "comments": "Reviewed in context; suitable."},
    )
    assert response.status_code == 200, response.text
    assert response.json()["status"] == "approved"
    assert (
        client.post(
            f"/api/v1/reviews/{ids['alpha']}/decision",
            json={"action": "reject", "comments": "Stale review"},
        ).status_code
        == 409
    )
    assert client.get(f"/api/v1/reviews/{ids['alpha']}").status_code == 200
    client.cookies.clear()
    authorize(client, settings, database, users["alpha"])
    detail = client.get(f"/api/v1/submissions/{ids['alpha']}").json()
    assert detail["review_actions"][0]["comments"] == "Reviewed in context; suitable."
    assert detail["decisions"][0]["decision"] == "review"
    with Session(database) as session:
        assert session.scalar(select(func.count()).select_from(ReviewAction)) == 1
        assert session.scalar(select(ReviewAction)).moderator_id == users["moderator"]


def test_admin_sees_all_and_policy_versions_remain_immutable(scope):
    client, database, settings, users, ids = scope
    authorize(client, settings, database, users["administrator"])
    assert client.get("/api/v1/admin/submissions").json()["total"] == 3
    assert client.get(f"/api/v1/submissions/{ids['beta']}").status_code == 200
    body = {
        "version": "phase-six",
        "thresholds": {
            c: {"review": 2, "block": 4}
            for c in ("hate", "violence", "self-harm", "sexual")
        },
    }
    assert client.post("/api/v1/admin/policies", json=body).status_code == 201
    assert client.post("/api/v1/admin/policies", json=body).status_code == 409
    assert (
        client.post("/api/v1/admin/policies/azure-four-level-v1/activate").status_code
        == 200
    )
    logs = client.get("/api/v1/admin/audit-logs").json()
    assert logs["total"] == 3
    assert {row["action"] for row in logs["items"]} == {
        "policy.initialized",
        "policy.published",
        "policy.activated",
    }
    assert all("event_metadata" not in row for row in logs["items"])


def test_upload_authentication_precedes_multipart_parsing(scope, monkeypatch):
    client, database, settings, users, ids = scope

    async def fail(*args, **kwargs):
        raise AssertionError("Unauthenticated form was parsed")

    monkeypatch.setattr(Request, "form", fail)
    assert (
        client.post(
            "/api/v1/moderation/image",
            files={"file": ("image.png", image_bytes(), "image/png")},
        ).status_code
        == 401
    )
