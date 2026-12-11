import pytest

from app.integrations.content_safety import Analysis
from app.models.types import Category
from app.services.evaluation import EvaluationCase, binary_metrics, evaluation_report
from app.services.moderation_policy import PolicySnapshot


def test_known_confusion_matrix_and_zero_denominators():
    metric = binary_metrics(2, 1, 3, 4)
    assert metric["precision"] == pytest.approx(2 / 3)
    assert metric["recall"] == pytest.approx(2 / 5)
    assert metric["f1"] == 0.5
    assert metric["false_positive_rate"] == 0.2
    assert metric["false_negative_rate"] == 0.6
    assert binary_metrics(0, 0, 0, 0)["f1"] is None


def test_abstention_failure_and_review_routing_do_not_inflate_accuracy():
    policy = PolicySnapshot(
        version="test", thresholds={c: {"review": 4, "block": 6} for c in Category}
    )
    cases = [
        EvaluationCase(
            id=str(i),
            language="si",
            group="ambiguous" if i == 2 else "safe",
            text="fixture",
            gold=None if i == 2 else dict.fromkeys(Category, False),
            provenance="synthetic fixture",
        )
        for i in range(3)
    ]
    report = evaluation_report(
        cases,
        {"0": Analysis("test_fixture", dict.fromkeys(Category, 0), {}), "1": None},
        policy,
    )
    assert report["provider_failures"] == 1
    assert report["ambiguous_cases"] == 1
    assert report["threshold_decisions"] == {"approved": 1}
    assert report["pipeline_decisions"] == {"review": 1}
    assert report["model_only_metrics"]["reviewed"]["all"]["micro"]["support"] == 0
    assert report["model_only_metrics"]["provisional"]["si"]["micro"]["tn"] == 4
    with pytest.raises(ValueError, match="unique"):
        evaluation_report(cases + cases, {}, policy)
