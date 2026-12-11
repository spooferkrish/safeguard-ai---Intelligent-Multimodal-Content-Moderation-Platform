"""Deterministic local rules; Azure severity values remain unchanged."""

import unicodedata
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator


def normalized_text(text: str) -> str:
    return " ".join(unicodedata.normalize("NFKC", text).casefold().split())


class BlockRule(BaseModel):
    model_config = ConfigDict(frozen=True, extra="forbid")
    phrase: str = Field(min_length=1, max_length=120)
    action: Literal["review", "blocked"] = "review"

    @field_validator("phrase")
    @classmethod
    def bounded_phrase(cls, value: str) -> str:
        value = normalized_text(value)
        if not value or "\x00" in value or len(value) > 120:
            raise ValueError("Use a nonblank phrase without NUL characters")
        return value


def matching_action(text: str, rules: tuple[BlockRule, ...]) -> str | None:
    normalized = normalized_text(text)
    actions = {rule.action for rule in rules if rule.phrase in normalized}
    # shortcut: literal matching misses obfuscation, evaluate before adding fuzzy rules.
    return "blocked" if "blocked" in actions else "review" if actions else None
