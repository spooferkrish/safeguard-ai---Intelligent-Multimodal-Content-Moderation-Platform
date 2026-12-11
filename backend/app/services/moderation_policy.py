"""Versioned, reproducible evaluation of the supported Azure four-level scale."""

from pydantic import BaseModel, ConfigDict, Field, model_validator

from app.integrations.content_safety import Analysis
from app.models.types import Category, Decision
from app.schemas.inputs import Thresholds
from app.services.content_rules import (
    BlockRule,
    content_language,
    matching_action,
    normalized_text,
)


class PolicySnapshot(BaseModel):
    model_config = ConfigDict(frozen=True, extra="forbid")
    version: str = Field(min_length=1, max_length=80)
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
    analysis: Analysis,
    policy: PolicySnapshot,
    *,
    text: str | None = None,
    language: str | None = None,
    context: str | None = None,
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
    normalized = normalized_text(text or "")
    matches = ", ".join(
        str(index + 1)
        for index, rule in enumerate(policy.blocklist)
        if rule.action == rule_action and rule.phrase in normalized
    )
    if rule_action == "blocked":
        return Decision.BLOCKED, f"Custom blocklist requires blocking (rules {matches})"
    if blocked:
        return Decision.BLOCKED, "Block threshold reached: " + ", ".join(
            sorted(blocked)
        )
    if rule_action == "review":
        return (
            Decision.REVIEW,
            f"Custom blocklist requires human review (rules {matches})",
        )
    if reviewed:
        return Decision.REVIEW, "Review threshold reached: " + ", ".join(
            sorted(reviewed)
        )
    if (
        text is not None
        and language is not None
        and content_language(text, language) != "en"
    ):
        return (
            Decision.REVIEW,
            "Language requires human review; accuracy is not established",
        )
    if context:
        return Decision.REVIEW, "Untrusted context requires human review"
    return Decision.APPROVED, "All category scores are below review thresholds"
