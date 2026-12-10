"""Real Azure Content Safety REST adapter. No fallback provider is installed."""

import base64
from typing import Any

import httpx2

from app.core.config import Settings
from app.integrations.content_safety import AZURE_CATEGORIES, Analysis, ModerationError
from app.models.types import Category


class AzureContentSafety:
    def __init__(self, settings: Settings, client: httpx2.Client):
        self.settings = settings
        self.client = client

    def check_available(self) -> None:
        if (
            not self.settings.azure_content_safety_endpoint
            or not self.settings.azure_content_safety_key
        ):
            raise ModerationError(503, "azure_not_configured")

    def analyze_text(self, text: str) -> Analysis:
        return self._analyze("text", {"text": text})

    def analyze_image(self, content: bytes) -> Analysis:
        return self._analyze(
            "image", {"image": {"content": base64.b64encode(content).decode("ascii")}}
        )

    def _analyze(self, kind: str, payload: dict[str, Any]) -> Analysis:
        self.check_available()
        assert self.settings.azure_content_safety_key is not None
        key = self.settings.azure_content_safety_key.get_secret_value()
        payload.update(
            categories=list(AZURE_CATEGORIES), outputType="FourSeverityLevels"
        )
        try:
            response = self.client.post(
                f"{self.settings.azure_content_safety_endpoint}/contentsafety/{kind}:analyze",
                params={"api-version": "2024-09-01"},
                headers={"Ocp-Apim-Subscription-Key": key},
                json=payload,
            )
        except httpx2.TimeoutException:
            raise ModerationError(504, "azure_timeout") from None
        except httpx2.HTTPError:
            raise ModerationError(503, "azure_unavailable") from None
        if response.status_code in {401, 403}:
            raise ModerationError(503, "azure_credentials_rejected")
        if response.status_code == 429:
            value = response.headers.get("retry-after", "")
            retry = (
                min(int(value), 3600)
                if value.isascii() and value.isdigit() and len(value) < 10
                else None
            )
            raise ModerationError(429, "azure_rate_limited", retry)
        if response.status_code == 400:
            raise ModerationError(422, "azure_rejected_input")
        if response.status_code != 200:
            raise ModerationError(503, "azure_unavailable")
        try:
            raw = response.json()
            rows = raw["categoriesAnalysis"]
            if not isinstance(rows, list) or len(rows) != 4:
                raise ValueError("Invalid category count")
            severities: dict[Category, int] = {}
            for row in rows:
                category = AZURE_CATEGORIES[row["category"]]
                if category in severities:
                    raise ValueError("Duplicate category")
                severities[category] = row["severity"]
            analysis = Analysis("azure_content_safety", severities, raw)
            analysis.validate()
            return analysis
        except (ValueError, TypeError, KeyError):
            raise ModerationError(502, "invalid_provider_response") from None
