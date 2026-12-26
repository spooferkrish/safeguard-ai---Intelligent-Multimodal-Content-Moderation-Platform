"""Authentication inputs never accept authorization or persistence-only fields."""

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.models.types import Role
from app.schemas.inputs import IdentityInput, PositiveID, WriteInput


class Registration(IdentityInput):
    password: str = Field(min_length=15, max_length=128, repr=False)

    @field_validator("password")
    @classmethod
    def valid_password(cls, value: str) -> str:
        if not value.strip() or "\x00" in value:
            raise ValueError("Use a nonblank password without null characters")
        return value


class Login(WriteInput):
    email: str = Field(min_length=3, max_length=254)
    password: str = Field(min_length=1, max_length=128, repr=False)

    @field_validator("email")
    @classmethod
    def email_identity(cls, value: str) -> str:
        return value.lower()


class ProfileUpdate(IdentityInput):
    current_password: str = Field(min_length=1, max_length=128, repr=False)


class PublicUser(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: PositiveID
    username: str
    email: str
    role: Role
    is_active: bool
    has_password: bool
    google_linked: bool


class GoogleLink(WriteInput):
    current_password: str = Field(min_length=1, max_length=128, repr=False)


class GoogleProfile(WriteInput):
    username: str = Field(min_length=2, max_length=80)

    @field_validator("username")
    @classmethod
    def username_identity(cls, value: str) -> str:
        return IdentityInput(username=value, email="check@example.com").username
