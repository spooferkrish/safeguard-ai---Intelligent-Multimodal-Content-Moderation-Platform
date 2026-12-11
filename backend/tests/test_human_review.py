"""Authenticated submission-to-final-decision and competing handoff workflows."""

from concurrent.futures import ThreadPoolExecutor
from io import BytesIO
from threading import Barrier
from types import SimpleNamespace

import pytest
from auth_helpers import account, authorize
from PIL import Image
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.security import AuthError
from app.integrations.content_safety import Analysis
from app.models import AuditLog, ReviewAction, Submission, User
from app.models.types import Category, Role
from app.schemas.reviews import ReviewDecision
from app.services import reviews
from app.services.moderation_setup import ensure_default_policy
from app.services.records import InvalidOperation


class ExplicitSafetyFixture:
    def check_available(self):
        pass

    def analyze_text(self, text):
        return Analysis(
            "explicit_test", {c: 4 if c == Category.HATE else 0 for c in Category}, {}
        )

    def analyze_image(self, content):
        return self.analyze_text("")


@pytest.fixture
def review_case(client, settings, database, api):
    users = {
        name: account(database, name, role)
        for name, role in [
            ("owner", Role.USER),
            ("first", Role.MODERATOR),
            ("second", Role.MODERATOR),
            ("admin", Role.ADMIN),
            ("otheradmin", Role.ADMIN),
        ]
    }
    with Session(database) as session, session.begin():
        ensure_default_policy(session)
    api.state.content_safety = ExplicitSafetyFixture()
    authorize(client, settings, database, users["owner"])
    response = client.post(
        "/api/v1/moderation/text",
        json={"text": "Original evidence awaiting context review."},
    )
    assert response.status_code == 201, response.text
    original = response.json()
    return SimpleNamespace(
        client=client,
        settings=settings,
        database=database,
        users=users,
        id=original["id"],
        original=original,
    )


def sign(case, name):
    case.client.cookies.clear()
    return authorize(case.client, case.settings, case.database, case.users[name])


def decide(case, action, expected=None, comments="Reviewed with context"):
    return case.client.post(
        f"/api/v1/reviews/{case.id}/decision",
        json={
            "action": action,
            "comments": comments,
            "expected_review_action_id": expected,
        },
    )


def test_submission_additional_review_escalation_and_final_decision(review_case):
    case = review_case
    sign(case, "first")
    result = decide(case, "request_review")
    assert result.status_code == 200, result.text
    detail = result.json()
    token = detail["workflow"]["latest_review_action_id"]
    assert detail["workflow"]["stage"] == "second_review"
    assert detail["workflow"]["allowed_actions"] == ["escalate"]
    assert decide(case, "approve", token).status_code == 403
    assert decide(case, "request_review", token).status_code == 409
    result = decide(case, "escalate", token)
    token = result.json()["workflow"]["latest_review_action_id"]
    assert result.json()["workflow"]["stage"] == "escalated"
    assert result.json()["status"] == "review"
    sign(case, "second")
    assert decide(case, "approve", token).status_code == 403
    sign(case, "admin")
    result = decide(case, "approve", token, comments=None)
    assert result.status_code == 200, result.text
    detail = result.json()
    assert (
        detail["status"] == "approved" and detail["workflow"]["allowed_actions"] == []
    )
    assert detail["decisions"] == case.original["decisions"]
    assert detail["results"] == case.original["results"]
    assert [a["action"] for a in detail["review_actions"]] == [
        "request_review",
        "escalate",
        "approve",
    ]
    sign(case, "owner")
    own = case.client.get(f"/api/v1/submissions/{case.id}").json()
    assert len(own["review_actions"]) == 3
    assert case.client.get(f"/api/v1/reviews/{case.id}/audit-logs").status_code == 403
    sign(case, "second")
    history = case.client.get(f"/api/v1/reviews/{case.id}/audit-logs").json()
    assert {e["action"] for e in history["items"]} == {
        "submission.created",
        "moderation.completed",
        "review.request_review",
        "review.escalate",
        "review.approve",
    }
    assert all("metadata" not in e and "password" not in e for e in history["items"])


def test_administrator_cannot_finalize_their_own_second_review_after_escalation(
    review_case,
):
    case = review_case
    sign(case, "admin")
    token = decide(case, "request_review").json()["workflow"]["latest_review_action_id"]
    sign(case, "first")
    token = decide(case, "escalate", token).json()["workflow"][
        "latest_review_action_id"
    ]
    sign(case, "admin")
    assert decide(case, "reject", token).status_code == 403
    sign(case, "otheradmin")
    assert decide(case, "reject", token).json()["status"] == "blocked"


@pytest.mark.parametrize("action", ["reject", "escalate", "request_review"])
@pytest.mark.parametrize("comment", [None, "  ", "x" * 5001])
def test_invalid_action_comments_never_create_a_decision(review_case, action, comment):
    case = review_case
    sign(case, "first")
    assert decide(case, action, comments=comment).status_code == 422
    with Session(case.database) as session:
        assert session.scalar(select(func.count()).select_from(ReviewAction)) == 0
        assert session.get(Submission, case.id).status == "review"


def test_stale_handoff_and_stale_final_decision_do_not_append_records(review_case):
    case = review_case
    sign(case, "first")
    assert decide(case, "request_review").status_code == 200
    sign(case, "second")
    assert decide(case, "approve").status_code == 409
    assert decide(case, "escalate").status_code == 409
    with Session(case.database) as session:
        assert session.scalar(select(func.count()).select_from(ReviewAction)) == 1
        assert (
            session.scalar(
                select(func.count())
                .select_from(AuditLog)
                .where(AuditLog.action.startswith("review."))
            )
            == 1
        )


@pytest.mark.parametrize(
    "actions", [("approve", "reject"), ("request_review", "escalate")]
)
def test_competing_actions_commit_exactly_one_decision(review_case, actions):
    case = review_case
    actors = [sign(case, "first"), sign(case, "second")]
    barrier = Barrier(2)

    def work(index):
        with Session(case.database, expire_on_commit=False) as session:
            barrier.wait(timeout=5)
            try:
                return reviews.decide(
                    session,
                    actors[index],
                    case.id,
                    ReviewDecision(
                        action=actions[index], comments="Concurrent context"
                    ),
                ).workflow.latest_review_action_id
            except InvalidOperation:
                return "conflict"

    with ThreadPoolExecutor(max_workers=2) as pool:
        results = list(pool.map(work, range(2)))
    assert results.count("conflict") == 1
    with Session(case.database) as session:
        assert session.scalar(select(func.count()).select_from(ReviewAction)) == 1
        assert (
            session.scalar(
                select(func.count())
                .select_from(AuditLog)
                .where(AuditLog.action.startswith("review."))
            )
            == 1
        )


def test_failed_audit_rolls_back_action_and_status(review_case, monkeypatch):
    case = review_case
    sign(case, "first")

    def fail(**kwargs):
        raise RuntimeError("Explicit audit failure")

    monkeypatch.setattr(reviews, "AuditLog", fail)
    assert decide(case, "approve").status_code == 500
    with Session(case.database) as session:
        assert session.get(Submission, case.id).status == "review"
        assert session.scalar(select(func.count()).select_from(ReviewAction)) == 0


def test_disabled_actor_is_rechecked_inside_write_transaction(review_case):
    case = review_case
    actor = sign(case, "first")
    with Session(case.database) as session, session.begin():
        session.get(User, actor.id).is_active = False
    with Session(case.database) as session, pytest.raises(AuthError):
        reviews.decide(session, actor, case.id, ReviewDecision(action="approve"))
    with Session(case.database) as session:
        assert session.scalar(select(func.count()).select_from(ReviewAction)) == 0


def test_queue_filters_validate_ids_dates_and_report_actual_submitter(review_case):
    case = review_case
    sign(case, "first")
    result = case.client.get(
        f"/api/v1/reviews?user_id={case.users['owner']}&category=hate&sort=severity"
    )
    assert result.status_code == 200, result.text
    assert result.json()["items"][0]["submitter"]["username"] == "owner"
    for query in [
        "user_id=-1",
        "user_id=999999999999999999999999",
        "sort=random",
        "stage=finalized",
        "from_date=2026-12-12&to_date=2026-12-01",
    ]:
        assert case.client.get("/api/v1/reviews?" + query).status_code == 422


def test_authenticated_image_submission_to_final_rejection(review_case, tmp_path):
    case = review_case
    case.settings.upload_directory = tmp_path / "private-images"
    image = BytesIO()
    Image.new("RGB", (128, 128), "white").save(image, format="PNG")
    sign(case, "owner")
    response = case.client.post(
        "/api/v1/moderation/image",
        files={"file": ("fixture.png", image.getvalue(), "image/png")},
    )
    assert response.status_code == 201, response.text
    case.id = response.json()["id"]
    assert case.client.get(f"/api/v1/submissions/{case.id}/image").status_code == 200
    sign(case, "first")
    result = decide(case, "reject", comments="Image context reviewed and rejected")
    assert result.status_code == 200, result.text
    assert result.json()["status"] == "blocked"
    sign(case, "owner")
    detail = case.client.get(f"/api/v1/submissions/{case.id}").json()
    assert (
        detail["review_actions"][0]["comments"] == "Image context reviewed and rejected"
    )
    assert detail["decisions"][0]["decision"] == "review"
