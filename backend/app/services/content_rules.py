"""Deterministic local rules; Azure severity values remain unchanged."""

import re
import unicodedata
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator

_SEXUAL_VIOLENCE_THREAT = re.compile(
    r"\b(?:(?:i|we)(?:'ll| will| (?:plan|intend) to)"
    r"|(?:i(?:'m| am)|we(?:'re| are)) (?:going to|gonna))"
    r" (?:rape|sexually assault)\b"
)


def normalized_text(text: str) -> str:
    return " ".join(unicodedata.normalize("NFKC", text).casefold().split())


def has_sexual_violence_threat(text: str) -> bool:
    return bool(_SEXUAL_VIOLENCE_THREAT.search(normalized_text(text).replace("’", "'")))


def content_language(text: str, declared: str = "en") -> str:
    sinhala = any("\u0d80" <= c <= "\u0dff" for c in text)
    tamil = any("\u0b80" <= c <= "\u0bff" for c in text)
    if sinhala and tamil:
        return "und"
    if sinhala:
        return "si"
    if tamil:
        return "ta"
    if declared != "en" or any(c.isalpha() and not c.isascii() for c in text):
        return declared if declared in {"si", "ta"} else "und"
    # shortcut: Latin transliteration is undetectable, require honest language input.
    return "en"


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
