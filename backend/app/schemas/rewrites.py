"""Public comparison contracts and independently checkable stored evidence."""

from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, StrictInt, field_validator, model_validator

from app.integrations.content_safety import Analysis
from app.models.types import Category, RewriteStatus, Status
from app.schemas.inputs import PositiveID
from app.services.moderation_policy import PolicySnapshot


class RewriteRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    submission_id: PositiveID
    request_key: UUID


class RewriteDecisionRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    action: Literal["accept", "reject"]


class ValidatedEvidence(BaseModel):
    contract_version: Literal[1, 2]
    shield_status: Literal["disabled", "passed"] | None = None
    validation_passed: Literal[True]
    source_result_id: PositiveID
    original_scores: dict[Category, StrictInt]
    rewritten_scores: dict[Category, StrictInt]
    policy_snapshot: PolicySnapshot

    @model_validator(mode="after")
    def shield_evidence(self) -> "ValidatedEvidence":
        if self.contract_version == 2 and self.shield_status is None:
            raise ValueError("Shield state is required for new evidence")
        return self

    @field_validator("original_scores", "rewritten_scores")
    @classmethod
    def supported_scores(cls, value: dict[Category, int]) -> dict[Category, int]:
        Analysis("azure_content_safety", value, {}).validate()
        return value


class RewriteAttemptRead(BaseModel):
    id: PositiveID
    rewrite_status: RewriteStatus
    rewritten_text: str | None
    rewritten_scores: dict[Category, int] | None
    validation_passed: bool
    code: str
    model: str | None
    created_at: datetime


class RewriteView(BaseModel):
    prompt_shields_enabled: bool = False
    submission_id: PositiveID
    submission_status: Status
    original_text: str | None
    original_scores: dict[Category, int] | None
    latest: RewriteAttemptRead | None
    eligible: bool
    eligibility_reason: str | None
    attempts_remaining: int
    configured: bool
    can_request: bool
    can_decide: bool
