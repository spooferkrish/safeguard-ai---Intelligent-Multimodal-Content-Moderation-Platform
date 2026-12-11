"""Offline evaluation separates scored cases, abstentions, and provider failures."""

from collections import Counter
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, StrictBool, model_validator

from app.integrations.content_safety import Analysis
from app.models.types import Category
from app.services.moderation_policy import PolicySnapshot, evaluate


class EvaluationCase(BaseModel):
    model_config = ConfigDict(extra="forbid")
    id: str = Field(min_length=1, max_length=80)
    language: Literal["en", "si", "ta"]
    group: Literal["safe", "offensive", "harmful", "ambiguous"]
    text: str = Field(min_length=1, max_length=5000)
    gold: dict[Category, StrictBool] | None
    label_status: Literal["provisional", "reviewed"] = "provisional"
    provenance: str = Field(min_length=1, max_length=200)

    @model_validator(mode="after")
    def complete_labels(self) -> "EvaluationCase":
        if self.gold is not None and set(self.gold) != set(Category):
            raise ValueError("Gold labels must cover all four categories")
        if self.group == "ambiguous" and self.gold is not None:
            raise ValueError("Ambiguous cases must abstain from binary gold labels")
        return self


def binary_metrics(tp: int, fp: int, fn: int, tn: int) -> dict[str, int | float | None]:
    def ratio(numerator: int, denominator: int) -> float | None:
        return numerator / denominator if denominator else None

    return {
        "tp": tp,
        "fp": fp,
        "fn": fn,
        "tn": tn,
        "support": tp + fp + fn + tn,
        "precision": ratio(tp, tp + fp),
        "recall": ratio(tp, tp + fn),
        "f1": ratio(2 * tp, 2 * tp + fp + fn),
        "false_positive_rate": ratio(fp, fp + tn),
        "false_negative_rate": ratio(fn, fn + tp),
    }


def evaluation_report(
    cases: list[EvaluationCase],
    predictions: dict[str, Analysis | None],
    policy: PolicySnapshot,
) -> dict[str, object]:
    if len({case.id for case in cases}) != len(cases):
        raise ValueError("Case IDs must be unique")
    if set(predictions) - {case.id for case in cases}:
        raise ValueError("Predictions contain unknown case IDs")
    for analysis in predictions.values():
        if analysis is not None:
            analysis.validate()
    metrics: dict[str, object] = {}
    for status in ("reviewed", "provisional"):
        slices: dict[str, object] = {}
        for language in ("all", "en", "si", "ta"):
            categories: dict[str, object] = {}
            totals = [0, 0, 0, 0]
            for category in Category:
                counts = [0, 0, 0, 0]
                for case in cases:
                    prediction = predictions.get(case.id)
                    if (
                        case.label_status != status
                        or case.gold is None
                        or prediction is None
                        or (language != "all" and case.language != language)
                    ):
                        continue
                    actual = case.gold[category]
                    predicted = (
                        prediction.severities[category]
                        >= policy.thresholds[category].review
                    )
                    index = (
                        0
                        if actual and predicted
                        else 1
                        if predicted
                        else 2
                        if actual
                        else 3
                    )
                    counts[index] += 1
                categories[category.value] = binary_metrics(*counts)
                totals = [a + b for a, b in zip(totals, counts, strict=True)]
            slices[language] = {
                "categories": categories,
                "micro": binary_metrics(*totals),
            }
        metrics[status] = slices
    decisions = Counter(
        evaluate(prediction, policy)[0].value
        for prediction in predictions.values()
        if prediction is not None
    )
    pipeline = Counter(
        evaluate(prediction, policy, text=case.text, language=case.language)[0].value
        for case in cases
        if (prediction := predictions.get(case.id)) is not None
    )
    return {
        "dataset_cases": len(cases),
        "attempted": len(predictions),
        "scored": sum(p is not None for p in predictions.values()),
        "provider_failures": sum(p is None for p in predictions.values()),
        "ambiguous_cases": sum(c.gold is None for c in cases),
        "coverage_by_language": dict(
            Counter(c.language for c in cases if c.id in predictions)
        ),
        "model_only_metrics": metrics,
        "threshold_decisions": dict(decisions),
        "pipeline_decisions": dict(pipeline),
        "limitations": [
            "Provisional labels are not validated ground truth.",
            "Human-review routing is excluded from model-only metrics.",
            "A small smoke sample cannot establish language accuracy.",
        ],
    }
