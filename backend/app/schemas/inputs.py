"""Validated internal write inputs, independent of future public write APIs."""

from pathlib import PurePosixPath, PureWindowsPath
from typing import Annotated, Any, Self

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from app.models.types import Category, ContentType, Decision, RewriteStatus, ReviewActionType, Role, Status

PositiveID = Annotated[int, Field(gt=0)]
Nonempty = Annotated[str, Field(min_length=1, max_length=5000)]
Severity = Annotated[int, Field(strict=True, ge=0, le=7)]


class WriteInput(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)


class UserInput(WriteInput):
    username: str = Field(min_length=2, max_length=80)
    email: str = Field(min_length=3, max_length=254)
    password_hash: str = Field(min_length=1, max_length=512, repr=False)
    role: Role = Role.USER
    is_active: bool = True

    @field_validator("username", "email", mode="before")
    @classmethod
    def normalize(cls, value: Any) -> Any:
        return value.strip().lower() if isinstance(value, str) else value

    @field_validator("username", "email")
    @classmethod
    def ascii_identity(cls, value: str) -> str:
        # ASCII normalization matches SQLite lower() and permits portable uniqueness.
        if not value.isascii() or any(character.isspace() for character in value):
            raise ValueError("Use an ASCII identity without whitespace")
        return value

    @field_validator("email")
    @classmethod
    def email_shape(cls, value: str) -> str:
        local, separator, domain = value.partition("@")
        if not separator or not local or "." not in domain or "@" in domain or domain.startswith(".") or domain.endswith("."):
            raise ValueError("Enter a valid email address")
        return value


class SubmissionInput(WriteInput):
    user_id: PositiveID
    content_type: ContentType
    original_text: str | None = Field(default=None, min_length=1, max_length=5000)
    image_path: str | None = Field(default=None, max_length=1024)
    status: Status = Status.PENDING

    @model_validator(mode="after")
    def content_matches_type(self) -> Self:
        if self.content_type == ContentType.TEXT:
            if not self.original_text or self.image_path is not None:
                raise ValueError("Text content requires original_text only")
        else:
            path = self.image_path
            if not path or self.original_text is not None:
                raise ValueError("Image content requires image_path only")
            if "\\" in path or PureWindowsPath(path).drive or PurePosixPath(path).is_absolute() or any(part in {"", ".", ".."} for part in path.split("/")) or "\x00" in path:
                raise ValueError("Image path must be a normalized relative path")
        return self


class ResultInput(WriteInput):
    submission_id: PositiveID
    hate_severity: Severity
    violence_severity: Severity
    self_harm_severity: Severity
    sexual_severity: Severity
    provider: str = Field(min_length=1, max_length=80)
    raw_result: dict[str, Any] | None = None


class DecisionInput(WriteInput):
    submission_id: PositiveID
    decision: Decision
    reason: Nonempty
    policy_version: str = Field(min_length=1, max_length=80)


class RewriteInput(WriteInput):
    submission_id: PositiveID
    original_text: Nonempty
    rewritten_text: Nonempty
    validation_result: dict[str, Any] | None = None
    rewrite_status: RewriteStatus = RewriteStatus.PENDING_VALIDATION


class ReviewInput(WriteInput):
    submission_id: PositiveID
    moderator_id: PositiveID
    action: ReviewActionType
    comments: str | None = Field(default=None, max_length=5000)


class AuditInput(WriteInput):
    user_id: PositiveID | None = None
    action: str = Field(min_length=1, max_length=120)
    entity_type: str = Field(min_length=1, max_length=80)
    entity_id: str = Field(min_length=1, max_length=80)
    metadata: dict[str, Any] = Field(default_factory=dict)


class Thresholds(WriteInput):
    review: Severity
    block: Severity

    @model_validator(mode="after")
    def ordered(self) -> Self:
        if self.review > self.block:
            raise ValueError("Review threshold must not exceed block threshold")
        return self


class PolicyInput(WriteInput):
    policy_name: str = Field(min_length=1, max_length=120)
    policy_version: str = Field(min_length=1, max_length=80)
    category: Category
    thresholds: Thresholds
    is_active: bool = False
