import importlib.util

import pytest

from app.core.config import BACKEND_ROOT


def test_live_budget_reserves_before_calls_and_cannot_be_reset(tmp_path, monkeypatch):
    monkeypatch.syspath_prepend(str(BACKEND_ROOT.parent / "scripts"))
    from container_live import Budget

    monkeypatch.setattr("container_live.time.sleep", lambda _: None)
    path = tmp_path / "ledger.json"
    budget = Budget(path)
    budget.reserve("source", safety=4)
    budget.reserve("rewrite", safety=2, openai=1)
    with pytest.raises(ValueError, match="budget is exhausted"):
        budget.reserve("retry", openai=1)
    with pytest.raises(ValueError, match="budget is exhausted"):
        budget.reserve("extra", safety=1)
    with pytest.raises(FileExistsError):
        Budget(path)


def test_container_tool_refuses_production_project_names():
    path = BACKEND_ROOT.parent / "scripts/container_runtime.py"
    spec = importlib.util.spec_from_file_location("container_runtime", path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    for name in (
        "safeguard",
        "production",
        "safeguard-verify-;delete",
        "safeguard-verify-../data",
    ):
        with pytest.raises(ValueError, match="Verification requires"):
            module.verification_project(name)
    assert (
        module.verification_project("safeguard-verify-runtime")
        == "safeguard-verify-runtime"
    )
