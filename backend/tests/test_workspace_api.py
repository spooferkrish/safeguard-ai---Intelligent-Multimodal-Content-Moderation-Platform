"""Public reads use database records, stable ordering and explicit redaction."""

from datetime import UTC, datetime

import pytest
from auth_helpers import account, authorize
from sqlalchemy import select
from sqlalchemy.exc import OperationalError
from sqlalchemy.orm import Session

from app.models import AIRewrite, ModerationDecision, ModerationResult, Submission, User
from app.models.types import Role
from app.repositories import workspace as repository


@pytest.fixture(autouse=True)
def migrated_database(database, settings, client):
    user_id = account(database, "api", Role.ADMIN)
    authorize(client, settings, database, user_id)


@pytest.fixture
def populated(database):
    timestamp = datetime(2026, 12, 7, 23, 59, 59, 999999, tzinfo=UTC)
    with Session(database) as session, session.begin():
        user = session.scalar(select(User).where(User.username == "api"))
        items = [
            Submission(
                user_id=user.id,
                content_type="text",
                original_text="First original",
                status="review",
                created_at=timestamp,
            ),
            Submission(
                user_id=user.id,
                content_type="text",
                original_text="Second",
                status="approved",
                created_at=timestamp,
            ),
            Submission(
                user_id=user.id,
                content_type="image",
                image_path="PRIVATE-PATH/photo.jpg",
                status="review",
                created_at=timestamp,
            ),
        ]
        session.add_all(items)
        session.flush()
        for item, severity in [(items[0], 6), (items[0], 0), (items[2], 0)]:
            session.add(
                ModerationResult(
                    submission_id=item.id,
                    hate_severity=severity,
                    violence_severity=1,
                    self_harm_severity=0,
                    sexual_severity=0,
                    provider="explicit-test",
                    raw_result={"secret": "RAW-PRIVATE"},
                    created_at=timestamp,
                )
            )
        for item, decision in [
            (items[0], "review"),
            (items[0], "approved"),
            (items[2], "review"),
        ]:
            session.add(
                ModerationDecision(
                    submission_id=item.id,
                    decision=decision,
                    reason="Test context",
                    policy_version="test-v1",
                    created_at=timestamp,
                )
            )
        session.add(
            AIRewrite(
                submission_id=items[0].id,
                original_text=items[0].original_text,
                rewritten_text="Alternative",
                rewrite_status="pending_validation",
                validation_result={"secret": "VALIDATION-PRIVATE"},
            )
        )
        return [item.id for item in items]


@pytest.mark.parametrize("path", ["/submissions", "/moderation/history", "/reviews"])
def test_empty_lists(client, path):
    assert client.get("/api/v1" + path).json() == {
        "items": [],
        "total": 0,
        "limit": 20,
        "offset": 0,
    }


def test_empty_overview(client):
    data = client.get("/api/v1/analytics/overview").json()
    assert data["total"] == data["unassessed_count"] == 0
    assert data["daily_submissions"] == []
    assert sum(data["by_status"].values()) == sum(data["category_flags"].values()) == 0


def test_list_order_pagination_and_offset(client, populated):
    response = client.get("/api/v1/submissions?limit=1&offset=1")
    assert response.status_code == 200
    data = response.json()
    assert data["total"] == 3 and data["items"][0]["id"] == populated[1]
    assert client.get("/api/v1/submissions?offset=100").json()["items"] == []
    assert [x["id"] for x in client.get("/api/v1/reviews").json()["items"]] == [
        populated[0],
        populated[2],
    ]


@pytest.mark.parametrize(
    "query,expected",
    [
        ("status=review", 2),
        ("content_type=image", 1),
        ("from_date=2026-12-07&to_date=2026-12-07", 3),
        ("from_date=2026-12-08", 0),
        ("to_date=2026-12-06", 0),
        ("status=review&content_type=image", 1),
    ],
)
def test_filters(client, populated, query, expected):
    assert client.get("/api/v1/submissions?" + query).json()["total"] == expected


@pytest.mark.parametrize(
    "query",
    [
        "limit=0",
        "limit=101",
        "offset=-1",
        "limit=abc",
        "status=unknown",
        "content_type=video",
        "decision=unknown",
        "from_date=bad",
        "from_date=2026-12-08&to_date=2026-12-07",
    ],
)
def test_invalid_query(client, query):
    assert client.get("/api/v1/submissions?" + query).status_code == 422


@pytest.mark.parametrize(
    "path,expected",
    [
        ("/submissions/0", 422),
        ("/submissions/abc", 422),
        ("/submissions/999", 404),
        ("/reviews/999", 404),
        ("/reviews/2", 404),
    ],
)
def test_missing_and_invalid_records(client, populated, path, expected):
    assert client.get("/api/v1" + path).status_code == expected


def test_details_and_redaction(client, populated):
    for path in (
        f"/submissions/{populated[0]}",
        f"/submissions/{populated[2]}",
        f"/reviews/{populated[0]}",
    ):
        response = client.get("/api/v1" + path)
        assert response.status_code == 200
        assert all(
            secret not in response.text
            for secret in (
                "password_hash",
                "TOP-SECRET-HASH",
                "image_path",
                "PRIVATE-PATH",
                "raw_result",
                "RAW-PRIVATE",
                "VALIDATION-PRIVATE",
                "event_metadata",
            )
        )
    data = client.get(f"/api/v1/submissions/{populated[0]}").json()
    assert len(data["results"]) == len(data["decisions"]) == 2
    assert data["original_text"] == "First original"
    assert data["created_at"].endswith("Z")
    assert client.get(f"/api/v1/submissions/{populated[2]}").json()["image_available"]


def test_history_is_decision_events(client, populated):
    data = client.get("/api/v1/moderation/history?limit=2").json()
    assert data["total"] == 3 and len(data["items"]) == 2
    assert data["items"][0]["id"] > data["items"][1]["id"]
    assert (
        client.get("/api/v1/moderation/history?decision=approved").json()["total"] == 1
    )
    assert (
        client.get("/api/v1/moderation/history?content_type=image").json()["total"] == 1
    )


def test_analytics_latest_result_and_consistent_totals(client, populated):
    data = client.get("/api/v1/analytics/overview").json()
    assert (
        data["total"]
        == sum(data["by_status"].values())
        == sum(data["by_content_type"].values())
        == 3
    )
    assert data["by_status"]["review"] == 2
    assert data["category_flags"] == {
        "hate": 0,
        "violence": 2,
        "self-harm": 0,
        "sexual": 0,
    }
    assert data["unassessed_count"] == 1
    assert data["daily_submissions"] == [{"date": "2026-12-07", "total": 3}]
    assert (
        client.get("/api/v1/analytics/overview?content_type=image").json()["total"] == 1
    )


def test_database_failures_are_sanitized(client, monkeypatch):
    def fail(*args, **kwargs):
        raise OperationalError("private SQL", {}, Exception("secret path"))

    monkeypatch.setattr(repository, "submissions", fail)
    response = client.get(
        "/api/v1/submissions", headers={"Origin": "http://localhost:3000"}
    )
    assert response.status_code == 503
    assert response.json() == {"detail": "Database temporarily unavailable"}
    assert response.headers["access-control-allow-origin"] == "http://localhost:3000"


def test_openapi_has_all_read_routes(client):
    paths = client.get("/openapi.json").json()["paths"]
    for path in [
        "/submissions",
        "/submissions/{record_id}",
        "/reviews",
        "/reviews/{record_id}",
        "/moderation/history",
        "/analytics/overview",
    ]:
        assert "get" in paths["/api/v1" + path]
    assert client.post("/api/v1/submissions", json={}).status_code == 405


def test_persisted_records_survive_application_restart(settings, populated, database):
    from fastapi.testclient import TestClient

    from app.main import create_app

    with TestClient(create_app(settings)) as first:
        authorize(first, settings, database, 1)
        before = first.get("/api/v1/submissions").json()
    with TestClient(create_app(settings)) as restarted:
        authorize(restarted, settings, database, 1)
        after = restarted.get("/api/v1/submissions").json()
    assert before == after
    assert before["total"] == 3


@pytest.mark.parametrize(
    "url",
    [
        "/api/v1/submissions/999999999999999999999999",
        "/api/v1/reviews/999999999999999999999999",
        "/api/v1/submissions?offset=999999999999999999999999",
    ],
)
def test_integer_binding_boundaries(client, url):
    assert client.get(url).status_code == 422
