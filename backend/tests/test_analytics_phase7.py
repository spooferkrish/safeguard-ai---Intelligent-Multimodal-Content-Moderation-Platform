"""Analytics use database evidence, bounded UTC ranges and real action history."""

from datetime import UTC, datetime
from types import SimpleNamespace

import pytest
from auth_helpers import account, authorize
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import (
    AIRewrite,
    AuditLog,
    ModerationDecision,
    ModerationResult,
    ReviewAction,
    Submission,
    User,
)
from app.models.types import Role


@pytest.fixture
def aggregated(client, settings, database):
    users = {
        name: account(database, name, role)
        for name, role in [
            ("administrator", Role.ADMIN),
            ("owner", Role.USER),
            ("first", Role.MODERATOR),
            ("former", Role.USER),
        ]
    }

    def at(day):
        return datetime(2026, 12, day, tzinfo=UTC)

    with Session(database) as session, session.begin():
        session.get(User, users["former"]).is_active = False
        rows = [
            Submission(
                user_id=users["owner"],
                content_type="text",
                original_text="Original",
                status="approved",
                created_at=at(1),
            ),
            Submission(
                user_id=users["owner"],
                content_type="image",
                image_path="private.png",
                status="blocked",
                created_at=at(2),
            ),
            Submission(
                user_id=users["owner"],
                content_type="text",
                original_text="Failed analysis",
                status="failed",
                created_at=at(3),
            ),
            Submission(
                user_id=users["owner"],
                content_type="text",
                original_text="Older pending",
                status="review",
                created_at=datetime(2026, 11, 1, tzinfo=UTC),
            ),
        ]
        session.add_all(rows)
        session.flush()
        for row, hate, violence, sexual, time in [
            (rows[0], 6, 0, 0, at(1)),
            (rows[0], 0, 2, 0, at(2)),
            (rows[1], 6, 0, 2, at(2)),
        ]:
            session.add(
                ModerationResult(
                    submission_id=row.id,
                    provider="explicit_test",
                    hate_severity=hate,
                    violence_severity=violence,
                    self_harm_severity=0,
                    sexual_severity=sexual,
                    created_at=time,
                )
            )
        for row in rows:
            session.add(
                ModerationDecision(
                    submission_id=row.id,
                    decision="review",
                    reason="Explicit fixture",
                    policy_version="fixture-v1",
                )
            )
        for row, actor, action, time in [
            (rows[0], "first", "request_review", at(2)),
            (rows[1], "first", "reject", at(2)),
            (rows[0], "former", "approve", at(3)),
            (rows[3], "former", "escalate", at(2)),
        ]:
            session.add(
                ReviewAction(
                    submission_id=row.id,
                    moderator_id=users[actor],
                    action=action,
                    comments="Explicit fixture",
                    created_at=time,
                )
            )
        rewrite = AIRewrite(
            submission_id=rows[0].id,
            original_text="Original",
            rewritten_text="UNSAFE-FIXTURE-DO-NOT-DISCLOSE",
            rewrite_status="failed",
            validation_result={"validation_passed": False},
        )
        session.add(rewrite)
        session.flush()
        for kind, entity, action in [
            ("submission", rows[0].id, "review.request_review"),
            ("rewrite", rewrite.id, "rewrite.started"),
            ("submission", rows[1].id, "review.reject"),
            ("user", users["first"], "auth.login"),
            ("policy", "fixture-v1", "policy.activated"),
        ]:
            session.add(
                AuditLog(
                    user_id=users["first"],
                    action=action,
                    entity_type=kind,
                    entity_id=str(entity),
                    created_at=at(2),
                    event_metadata={"private": "PRIVATE-AUDIT-FIXTURE"},
                )
            )
        ids = [row.id for row in rows]
    authorize(client, settings, database, users["administrator"])
    return SimpleNamespace(
        client=client, settings=settings, database=database, users=users, ids=ids
    )


def test_empty_daily_trends_are_bounded_and_zero_filled(client, settings, database):
    authorize(
        client, settings, database, account(database, "administrator", Role.ADMIN)
    )
    response = client.get(
        "/api/v1/analytics/trends?from_date=2026-12-01&to_date=2026-12-03"
    )
    assert response.status_code == 200, response.text
    data = response.json()
    assert [d["date"] for d in data["items"]] == [
        "2026-12-01",
        "2026-12-02",
        "2026-12-03",
    ]
    assert all(d["total"] == sum(d["by_status"].values()) == 0 for d in data["items"])
    assert len(client.get("/api/v1/analytics/trends").json()["items"]) == 30
    for query in [
        "from_date=2026-12-04&to_date=2026-12-01",
        "from_date=2020-01-01&to_date=2026-12-01",
    ]:
        assert client.get("/api/v1/analytics/trends?" + query).status_code == 422
    assert client.get("/api/v1/analytics/overview").json()["high_risk_count"] == 0


def test_empty_categories_and_moderator_activity(client, settings, database):
    authorize(
        client, settings, database, account(database, "administrator", Role.ADMIN)
    )
    result = client.get("/api/v1/analytics/categories")
    assert result.status_code == 200, result.text
    data = result.json()
    assert (
        data["total_submissions"]
        == data["assessed_count"]
        == data["unassessed_count"]
        == 0
    )
    assert len(data["items"]) == 4
    assert all(
        row["flagged_count"] == sum(row["severity_counts"].values()) == 0
        for row in data["items"]
    )
    result = client.get("/api/v1/analytics/moderators")
    assert result.status_code == 200, result.text
    assert result.json()["moderators"]["total"] == 0
    assert result.json()["recent_actions"] == []


def test_original_evidence_totals_do_not_multiply_or_count_old_results(aggregated):
    case = aggregated
    query = "?from_date=2026-12-01&to_date=2026-12-03"
    overview = case.client.get("/api/v1/analytics/overview" + query).json()
    assert overview["total"] == 3
    assert (
        overview["by_status"]["approved"]
        == overview["by_status"]["blocked"]
        == overview["by_status"]["failed"]
        == 1
    )
    assert overview["high_risk_count"] == 1 and overview["unassessed_count"] == 1
    assert overview["category_flags"] == {
        "hate": 1,
        "violence": 1,
        "self-harm": 0,
        "sexual": 1,
    }
    categories = case.client.get("/api/v1/analytics/categories" + query).json()
    assert categories["total_submissions"] == 3 and categories["assessed_count"] == 2
    assert categories["unassessed_count"] == 1
    hate = next(c for c in categories["items"] if c["category"] == "hate")
    assert (
        hate["flagged_count"] == 1
        and hate["severity_counts"]["0"] == hate["severity_counts"]["6"] == 1
    )
    trends = case.client.get("/api/v1/analytics/trends" + query).json()
    assert [day["total"] for day in trends["items"]] == [1, 1, 1]
    assert sum(d["by_status"]["approved"] for d in trends["items"]) == 1
    assert case.client.get("/api/v1/analytics/overview").json()["total"] == 4
    assert (
        case.client.get("/api/v1/analytics/overview?content_type=image").json()[
            "high_risk_count"
        ]
        == 1
    )


def test_moderator_dates_are_action_dates_and_keep_former_staff(aggregated):
    case = aggregated
    result = case.client.get(
        "/api/v1/analytics/moderators?from_date=2026-12-02&to_date=2026-12-02&limit=1"
    )
    assert result.status_code == 200, result.text
    data = result.json()
    assert data["moderators"]["total"] == 2
    first = data["moderators"]["items"][0]
    assert (
        first["username"] == "first"
        and first["total_actions"] == first["submissions_reviewed"] == 2
    )
    assert first["action_counts"] == {
        "approve": 0,
        "reject": 1,
        "escalate": 0,
        "request_review": 1,
    }
    assert len(data["recent_actions"]) == 3
    assert data["recent_actions"][0]["submission_id"] == case.ids[3]
    second = case.client.get(
        "/api/v1/analytics/moderators?from_date=2026-12-02&to_date=2026-12-02&limit=1&offset=1"
    ).json()["moderators"]["items"][0]
    assert second["username"] == "former" and second["is_active"] is False
    assert second["action_counts"]["escalate"] == 1


def test_scoped_audits_include_linked_rewrites_and_withhold_other_records(aggregated):
    case = aggregated
    case.client.cookies.clear()
    authorize(case.client, case.settings, case.database, case.users["first"])
    result = case.client.get(f"/api/v1/reviews/{case.ids[0]}/audit-logs")
    assert result.status_code == 200, result.text
    assert {r["action"] for r in result.json()["items"]} == {
        "review.request_review",
        "rewrite.started",
    }
    assert "PRIVATE-AUDIT-FIXTURE" not in result.text
    assert (
        "UNSAFE-FIXTURE-DO-NOT-DISCLOSE"
        not in case.client.get(f"/api/v1/reviews/{case.ids[0]}").text
    )
    assert case.client.patch(
        "/api/v1/admin/audit-logs/1", json={"action": "changed"}
    ).status_code in {404, 405}
    case.client.cookies.clear()
    authorize(case.client, case.settings, case.database, case.users["administrator"])
    result = case.client.get(
        f"/api/v1/admin/audit-logs?actor_id={case.users['first']}&action_prefix=review.&entity_type=submission&entity_id={case.ids[0]}"
    )
    assert result.json()["total"] == 1
    assert result.json()["items"][0]["actor_username"] == "first"
    assert (
        case.client.get("/api/v1/admin/audit-logs?action_prefix=unknown").status_code
        == 422
    )


@pytest.mark.parametrize("role", [Role.USER, Role.MODERATOR])
@pytest.mark.parametrize("path", ["overview", "trends", "categories", "moderators"])
def test_every_analytics_endpoint_requires_administrator(
    client, settings, database, role, path
):
    assert client.get("/api/v1/analytics/" + path).status_code == 401
    authorize(client, settings, database, account(database, "viewer", role))
    assert client.get("/api/v1/analytics/" + path).status_code == 403


def test_trusted_policy_changes_are_audited_once_with_system_actor(aggregated):
    from app.services.moderation_policy import PolicySnapshot
    from app.services.moderation_setup import (
        DEFAULT_VERSION,
        activate_policy,
        ensure_default_policy,
        publish_policy,
    )

    case = aggregated
    with Session(case.database) as session:
        with session.begin():
            ensure_default_policy(session)
        with session.begin():
            ensure_default_policy(session)
        publish_policy(
            session,
            PolicySnapshot(
                version="cli-v2",
                thresholds={
                    c: {"review": 4, "block": 6}
                    for c in ["hate", "violence", "self-harm", "sexual"]
                },
            ),
        )
        activate_policy(session, DEFAULT_VERSION)
        logs = list(
            session.scalars(
                select(AuditLog).where(
                    AuditLog.action.in_(["policy.initialized", "policy.published"])
                )
            )
        )
        assert len(logs) == 2 and all(row.user_id is None for row in logs)
