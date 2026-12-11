"""Pure handoff capabilities protect administrator and different-reviewer rules."""

import pytest
from pydantic import ValidationError

from app.core.security import Principal
from app.models import ReviewAction
from app.models.types import ReviewActionType as Action
from app.models.types import Role, Status
from app.schemas.reviews import ReviewDecision
from app.services.review_rules import priority, workflow


def action(kind, user_id=1, record_id=1):
    return ReviewAction(id=record_id, moderator_id=user_id, action=kind)


@pytest.mark.parametrize("role", [Role.MODERATOR, Role.ADMIN])
def test_standard_staff_can_choose_all_actions(role):
    result = workflow(Status.REVIEW, [], Principal(1, role, "session"), 4)
    assert set(result.allowed_actions) == set(Action)
    assert result.latest_review_action_id is None


def test_second_review_excludes_requester_even_after_escalation():
    history = [action(Action.REQUEST_REVIEW), action(Action.ESCALATE, 2, 2)]
    own = workflow(Status.REVIEW, history, Principal(1, Role.ADMIN, "session"), 4)
    assert own.allowed_actions == [] and own.stage == "escalated"
    other = workflow(Status.REVIEW, history, Principal(2, Role.ADMIN, "session"), 4)
    assert set(other.allowed_actions) == {Action.APPROVE, Action.REJECT}
    moderator = workflow(Status.REVIEW, history, Principal(3, Role.MODERATOR, "s"), 4)
    assert moderator.allowed_actions == []


def test_requester_can_escalate_but_cannot_repeat_request_or_finalize():
    result = workflow(
        Status.REVIEW,
        [action(Action.REQUEST_REVIEW)],
        Principal(1, Role.MODERATOR, "session"),
        None,
    )
    assert result.allowed_actions == [Action.ESCALATE]
    assert result.priority == "high"
    assert (
        workflow(Status.APPROVED, [], Principal(1, Role.ADMIN, "s"), 6).allowed_actions
        == []
    )


@pytest.mark.parametrize(
    "kind", [Action.REJECT, Action.ESCALATE, Action.REQUEST_REVIEW]
)
def test_handoffs_and_rejection_require_nonblank_comments(kind):
    with pytest.raises(ValidationError):
        ReviewDecision(action=kind, comments="  ")
    assert (
        ReviewDecision(action=kind, comments="  Context reviewed  ").comments
        == "Context reviewed"
    )
    assert ReviewDecision(action="approve").comments is None


@pytest.mark.parametrize(
    "current,severity,expected",
    [
        ("standard", None, "normal"),
        ("standard", 4, "normal"),
        ("standard", 6, "high"),
        ("standard", 7, "high"),
        ("second_review", 0, "high"),
        ("escalated", 0, "urgent"),
    ],
)
def test_priority_uses_handoff_then_original_severity(current, severity, expected):
    assert priority(current, severity) == expected
