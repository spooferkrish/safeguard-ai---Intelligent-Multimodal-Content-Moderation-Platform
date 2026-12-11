import importlib.util

import pytest
from app.core.config import BACKEND_ROOT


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
