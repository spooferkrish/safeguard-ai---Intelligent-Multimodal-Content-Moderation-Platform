"""Handoffs are derived from immutable actions; they never replace AI decisions."""

from collections.abc import Sequence

from app.core.security import Principal
from app.models import ReviewAction
from app.models.types import ReviewActionType as Action
from app.models.types import Role, Status
from app.schemas.reviews import ReviewPriority, ReviewStage, ReviewWorkflow


def stage(status: Status, latest: Action | None) -> ReviewStage:
    if status != Status.REVIEW:
        return "finalized"
    if latest == Action.ESCALATE:
        return "escalated"
    if latest == Action.REQUEST_REVIEW:
        return "second_review"
    return "standard"


def priority(
    current: ReviewStage, severity: int | None, *, threat: bool = False
) -> ReviewPriority:
    if current == "escalated":
        return "urgent"
    if current == "second_review" or threat or (severity is not None and severity >= 6):
        return "high"
    return "normal"


def workflow(
    status: Status,
    actions: Sequence[ReviewAction],
    actor: Principal,
    severity: int | None,
    *,
    threat: bool = False,
) -> ReviewWorkflow:
    latest = max(actions, key=lambda action: action.id, default=None)
    current = stage(status, latest.action if latest else None)
    requests = [a for a in actions if a.action == Action.REQUEST_REVIEW]
    requester = max(requests, key=lambda a: a.id, default=None)
    own_request = requester is not None and requester.moderator_id == actor.id
    allowed: list[Action] = []
    reason = None
    if current == "finalized":
        reason = "This submission is no longer awaiting a decision."
    elif actor.role not in {Role.ADMIN, Role.MODERATOR}:
        reason = "Staff access is required."
    elif current == "escalated" and actor.role != Role.ADMIN:
        reason = "An administrator must finalize this escalation."
    else:
        if own_request:
            reason = "A different reviewer must finalize the additional review."
        else:
            allowed.extend([Action.APPROVE, Action.REJECT])
        if current != "escalated":
            allowed.append(Action.ESCALATE)
        if current == "standard":
            allowed.append(Action.REQUEST_REVIEW)
    return ReviewWorkflow(
        stage=current,
        priority=priority(current, severity, threat=threat),
        latest_review_action_id=latest.id if latest else None,
        allowed_actions=allowed,
        restriction_reason=reason,
    )
