"""Input contract for live text moderation."""

from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator


class TextRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    text: str = Field(min_length=1, max_length=5000)
    language: Literal["en", "si", "ta", "und"] = "en"
    context: str | None = Field(default=None, max_length=1000)

    @field_validator("context")
    @classmethod
    def clean_context(cls, value: str | None) -> str | None:
        if value is not None:
            value.encode("utf-8")
        if value is not None and "\x00" in value:
            raise ValueError("Context must not contain NUL characters")
        return value.strip() or None if value is not None else None

    @field_validator("text")
    @classmethod
    def nonblank(cls, value: str) -> str:
        value.encode("utf-8")
        if not value.strip() or "\x00" in value:
            raise ValueError("Text must be nonblank and contain no NUL characters")
        return value
