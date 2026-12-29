"""Evaluate Azure severity scores and independent local safety rules."""

from typing import NamedTuple

from pydantic import BaseModel, ConfigDict, Field, model_validator

from app.integrations.content_safety import Analysis
from app.models.types import Category, Decision
from app.schemas.inputs import Thresholds
from app.services.content_rules import (
    BlockRule,
    content_language,
    has_sexual_violence_threat,
    matching_action,
    normalized_text,
)

SEXUAL_VIOLENCE_SIGNAL = "sexual_violence_threat_v1"


class Evaluation(NamedTuple):
    decision: Decision
    reason: str
    signal: str | None = None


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
) -> Evaluation:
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
    signal = (
        SEXUAL_VIOLENCE_SIGNAL
        if text is not None and has_sexual_violence_threat(text)
        else None
    )
    if rule_action == "blocked":
        return Evaluation(
            Decision.BLOCKED,
            f"Custom blocklist requires blocking (rules {matches})",
            signal,
        )
    if blocked:
        return Evaluation(
            Decision.BLOCKED,
            "Block threshold reached: " + ", ".join(sorted(blocked)),
            signal,
        )
    if signal:
        return Evaluation(
            Decision.REVIEW,
            "Possible explicit threat of sexual violence. Human review required.",
            signal,
        )
    if rule_action == "review":
        return Evaluation(
            Decision.REVIEW,
            f"Custom blocklist requires human review (rules {matches})",
        )
    if reviewed:
        return Evaluation(
            Decision.REVIEW, "Review threshold reached: " + ", ".join(sorted(reviewed))
        )
    if (
        text is not None
        and language is not None
        and content_language(text, language) != "en"
    ):
        return Evaluation(
            Decision.REVIEW,
            "Language requires human review; accuracy is not established",
        )
    if context:
        return Evaluation(Decision.REVIEW, "Untrusted context requires human review")
    return Evaluation(
        Decision.APPROVED, "All category scores are below review thresholds"
    )
