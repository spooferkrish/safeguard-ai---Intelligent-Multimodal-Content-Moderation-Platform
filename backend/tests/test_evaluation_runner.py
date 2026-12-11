import pytest

from app.integrations.content_safety import Analysis
from app.models.types import Category
from app.services.evaluation_runner import load_cases, smoke_evaluation
from app.services.moderation_policy import PolicySnapshot


def test_dataset_coverage_and_bounded_resumable_smoke(tmp_path, monkeypatch):
    cases = load_cases()
    assert len(cases) == 24
    assert {case.language for case in cases} == {"en", "si", "ta"}
    assert all(case.label_status == "provisional" for case in cases)
    monkeypatch.setattr("app.services.evaluation_runner.sleep", lambda _: None)

    class FixtureProvider:
        calls = 0

        def check_available(self):
            pass

        def analyze_text(self, text):
            self.calls += 1
            return Analysis("explicit_test", dict.fromkeys(Category, 0), {})

        def shield_prompt(self, text):
            self.calls += 1
            return False

    provider = FixtureProvider()
    policy = PolicySnapshot(
        version="fixture", thresholds={c: {"review": 4, "block": 6} for c in Category}
    )
    path = tmp_path / "report.json"
    report = smoke_evaluation(
        cases,
        policy,
        provider,
        path,
        budget=8,
        shields=True,
        resource_identity="fixture",
    )
    assert provider.calls == report["requests_used"] == 8
    smoke_evaluation(
        cases,
        policy,
        provider,
        path,
        budget=8,
        shields=True,
        resource_identity="fixture",
    )
    assert provider.calls == 8
    assert cases[0].text not in path.read_text(encoding="utf-8")


def test_locked_checkpoint_never_reaches_provider(tmp_path):
    output = tmp_path / "report.json"
    output.with_suffix(".json.lock").touch()
    policy = PolicySnapshot(
        version="fixture", thresholds={c: {"review": 4, "block": 6} for c in Category}
    )
    with pytest.raises(ValueError, match="locked"):
        smoke_evaluation(
            load_cases(),
            policy,
            None,
            output,
            budget=8,
            shields=True,
            resource_identity="fixture",
        )
