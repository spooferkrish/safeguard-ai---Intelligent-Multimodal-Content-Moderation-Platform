"""Provider contract shared by the real Azure adapter and injected test providers."""

from dataclasses import dataclass
from typing import Any, Protocol

from app.models.types import Category

AZURE_CATEGORIES = {
    "Hate": Category.HATE,
    "Violence": Category.VIOLENCE,
    "SelfHarm": Category.SELF_HARM,
    "Sexual": Category.SEXUAL,
}
SUPPORTED_SEVERITIES = frozenset({0, 2, 4, 6})


@dataclass(frozen=True)
class Analysis:
    provider: str
    severities: dict[Category, int]
    raw_result: dict[str, Any]

    def validate(self) -> None:
        if set(self.severities) != set(Category) or any(
            type(value) is not int or value not in SUPPORTED_SEVERITIES
            for value in self.severities.values()
        ):
            raise ModerationError(502, "invalid_provider_response")


class ModerationError(Exception):
    """Contains only safe, stable public error information."""

    def __init__(self, status: int, code: str, retry_after: int | None = None):
        super().__init__(code)
        self.status = status
        self.code = code
        self.retry_after = retry_after
        self.submission_id: int | None = None


class ContentSafetyProvider(Protocol):
    def check_available(self) -> None: ...
    def analyze_text(self, text: str) -> Analysis: ...
    def analyze_image(self, content: bytes) -> Analysis: ...
    def shield_prompt(self, text: str) -> bool: ...
