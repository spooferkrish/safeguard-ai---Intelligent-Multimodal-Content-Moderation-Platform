"""Staff review contracts expose workflow capabilities, never private provider data."""

from typing import Literal, Self

from pydantic import Field, model_validator

from app.models.types import Category, ReviewActionType
from app.schemas.inputs import PositiveID, WriteInput
from app.schemas.workspace import (
    FeedbackTag,
    Filters,
    ReadModel,
    SubmissionDetail,
    SubmissionSummary,
)

ReviewStage = Literal["standard", "second_review", "escalated", "finalized"]
ReviewPriority = Literal["normal", "high", "urgent"]


class ReviewDecision(WriteInput):
    action: ReviewActionType
    comments: str | None = Field(default=None, max_length=5000)
    expected_review_action_id: PositiveID | None = None
    feedback: list[FeedbackTag] = Field(default_factory=list, max_length=4)

    @model_validator(mode="after")
    def comments_required(self) -> Self:
        if len(set(self.feedback)) != len(self.feedback):
            raise ValueError("Feedback tags must be unique")
        if self.action != ReviewActionType.APPROVE and not self.comments:
            raise ValueError("A comment is required for rejection or a handoff")
        self.comments = self.comments or None
        return self


class Submitter(ReadModel):
    id: PositiveID
    username: str


class ReviewWorkflow(ReadModel):
    stage: ReviewStage
    priority: ReviewPriority
    latest_review_action_id: PositiveID | None
    allowed_actions: list[ReviewActionType]
    restriction_reason: str | None = None


class ReviewDetail(SubmissionDetail):
    submitter: Submitter
    workflow: ReviewWorkflow


class ReviewSummary(SubmissionSummary):
    submitter: Submitter
    scores: dict[Category, int] | None
    detected_categories: list[Category]
    stage: ReviewStage
    priority: ReviewPriority


class ReviewFilters(Filters):
    user_id: int | None = Field(default=None, gt=0, le=9223372036854775807)
    category: Category | None = None
    stage: Literal["standard", "second_review", "escalated"] | None = None
    priority: ReviewPriority | None = None
    sort: Literal["priority", "severity", "oldest", "newest"] = "priority"
