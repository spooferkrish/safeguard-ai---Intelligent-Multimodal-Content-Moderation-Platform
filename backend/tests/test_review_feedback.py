from sqlalchemy import select
from sqlalchemy.orm import Session
from test_human_review import sign
from test_human_review import review_case as review_case

from app.models import AuditLog, ReviewAction


def test_feedback_persists_with_decision_and_audit(review_case):
    case = review_case
    sign(case, "first")
    response = case.client.post(
        f"/api/v1/reviews/{case.id}/decision",
        json={"action": "approve", "feedback": ["false_positive", "language_issue"]},
    )
    assert response.status_code == 200, response.text
    assert response.json()["review_actions"][-1]["feedback"] == [
        "false_positive",
        "language_issue",
    ]
    with Session(case.database) as session:
        assert session.scalar(select(ReviewAction)).feedback == [
            "false_positive",
            "language_issue",
        ]
        audit = session.scalar(
            select(AuditLog).where(AuditLog.action == "review.approve")
        )
        assert audit.event_metadata["feedback"] == ["false_positive", "language_issue"]
    sign(case, "owner")
    assert case.client.get(f"/api/v1/submissions/{case.id}").json()["review_actions"][
        -1
    ]["feedback"] == ["false_positive", "language_issue"]


def test_invalid_or_unauthorized_feedback_has_no_side_effects(review_case):
    case = review_case
    sign(case, "owner")
    assert (
        case.client.post(
            f"/api/v1/reviews/{case.id}/decision",
            json={"action": "approve", "feedback": ["false_positive"]},
        ).status_code
        == 403
    )
    sign(case, "first")
    for feedback in (["invented"], ["false_positive", "false_positive"]):
        assert (
            case.client.post(
                f"/api/v1/reviews/{case.id}/decision",
                json={"action": "approve", "feedback": feedback},
            ).status_code
            == 422
        )
    with Session(case.database) as session:
        assert session.scalar(select(ReviewAction)) is None
