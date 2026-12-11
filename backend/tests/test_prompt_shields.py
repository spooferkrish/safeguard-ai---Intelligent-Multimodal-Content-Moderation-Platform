import json

import httpx2
import pytest
from test_content_safety import adapter

from app.integrations.content_safety import ModerationError


@pytest.mark.parametrize("detected", [True, False])
def test_shield_contract_and_untrusted_input_only(detected):
    def handle(request):
        assert request.url.path.endswith("/text:shieldPrompt")
        assert request.url.params["api-version"] == "2024-09-01"
        assert json.loads(request.content) == {
            "userPrompt": "Untrusted source",
            "documents": [],
        }
        return httpx2.Response(
            200, json={"userPromptAnalysis": {"attackDetected": detected}}
        )

    provider = adapter(handle)
    try:
        assert provider.shield_prompt("Untrusted source") is detected
    finally:
        provider.client.close()


@pytest.mark.parametrize(
    "body",
    [
        {},
        {"userPromptAnalysis": None},
        {"userPromptAnalysis": {"attackDetected": 1}},
        {"userPromptAnalysis": {"attackDetected": "false"}},
    ],
)
def test_shield_rejects_malformed_results(body):
    provider = adapter(lambda _: httpx2.Response(200, json=body))
    try:
        with pytest.raises(ModerationError, match="invalid_shield_response"):
            provider.shield_prompt("source")
    finally:
        provider.client.close()


def test_unsupported_is_explicit():
    provider = adapter(lambda _: httpx2.Response(404))
    try:
        with pytest.raises(ModerationError, match="prompt_shields_unsupported"):
            provider.shield_prompt("source")
    finally:
        provider.client.close()
