"""Versioned, reproducible evaluation of the supported Azure four-level scale."""

from pydantic import BaseModel, ConfigDict, Field, model_validator

from app.integrations.content_safety import Analysis
from app.models.types import Category, Decision
from app.schemas.inputs import Thresholds
from app.services.content_rules import BlockRule, matching_action


class PolicySnapshot(BaseModel):
    model_config = ConfigDict(frozen=True, extra="forbid")
    version: str = Field(
        min_length=1, max_length=80, pattern=r"^[A-Za-z0-9][A-Za-z0-9._-]*$"
    )
    thresholds: dict[Category, Thresholds]
    blocklist: tuple[BlockRule, ...] = Field(default=(), max_length=50)

    @model_validator(mode="after")
    def complete(self) -> "PolicySnapshot":
        if not self.version.strip() or set(self.thresholds) != set(Category):
            raise ValueError("A complete policy version is required")
        if len({rule.phrase for rule in self.blocklist}) != len(self.blocklist):
            raise ValueError("Blocklist phrases must be unique after normalization")
        return self


def evaluate(
    analysis: Analysis, policy: PolicySnapshot, *, text: str | None = None
) -> tuple[Decision, str]:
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
    rule_action = matching_action(text, policy.blocklist) if text is not None else None
    if rule_action == "blocked":
        return Decision.BLOCKED, "Custom blocklist requires blocking"
    if blocked:
        return Decision.BLOCKED, "Block threshold reached: " + ", ".join(
            sorted(blocked)
        )
    if rule_action == "review":
        return Decision.REVIEW, "Custom blocklist requires human review"
    if reviewed:
        return Decision.REVIEW, "Review threshold reached: " + ", ".join(
            sorted(reviewed)
        )
    return Decision.APPROVED, "All category scores are below review thresholds"
