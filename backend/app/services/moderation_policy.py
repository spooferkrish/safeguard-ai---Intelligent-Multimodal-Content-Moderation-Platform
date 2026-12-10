"""Versioned, reproducible evaluation of the supported Azure four-level scale."""

from pydantic import BaseModel, ConfigDict, model_validator

from app.integrations.content_safety import Analysis
from app.models.types import Category, Decision
from app.schemas.inputs import Thresholds


class PolicySnapshot(BaseModel):
    model_config = ConfigDict(frozen=True, extra="forbid")
    version: str
    thresholds: dict[Category, Thresholds]

    @model_validator(mode="after")
    def complete(self) -> "PolicySnapshot":
        if not self.version.strip() or set(self.thresholds) != set(Category):
            raise ValueError("A complete policy version is required")
        return self


def evaluate(analysis: Analysis, policy: PolicySnapshot) -> tuple[Decision, str]:
    analysis.validate()
    blocked = [
        category.value
        for category, score in analysis.severities.items()
        if score >= policy.thresholds[category].block
    ]
    reviewed = [
        category.value
        for category, score in analysis.severities.items()
        if score >= policy.thresholds[category].review
    ]
    if blocked:
        return Decision.BLOCKED, "Block threshold reached: " + ", ".join(
            sorted(blocked)
        )
    if reviewed:
        return Decision.REVIEW, "Review threshold reached: " + ", ".join(
            sorted(reviewed)
        )
    return Decision.APPROVED, "All category scores are below review thresholds"
