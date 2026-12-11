"""Analytics use database evidence, bounded UTC ranges and real action history."""

from auth_helpers import account, authorize

from app.models.types import Role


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
