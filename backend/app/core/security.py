"""Passwords and signed, revocable JWTs. No browser-readable token storage."""

from dataclasses import dataclass
from datetime import datetime, timedelta
from secrets import token_urlsafe
from threading import BoundedSemaphore
from uuid import UUID

import jwt
from pwdlib import PasswordHash
from pwdlib.exceptions import UnknownHashError

from app.core.config import Settings
from app.models.types import Role, utc_now

COOKIE_NAME = "safeguard_session"
SESSION_SECONDS = 1800
ISSUER = "safeguard-api"
AUDIENCE = "safeguard-web"
passwords = PasswordHash.recommended()
_dummy_hash = passwords.hash(token_urlsafe(32))
_hash_slots = BoundedSemaphore(2)


class AuthError(Exception):
    def __init__(self, status: int, code: str, retry_after: int | None = None):
        super().__init__(code)
        self.status, self.code, self.retry_after = status, code, retry_after


@dataclass(frozen=True)
class Principal:
    id: int
    role: Role
    session_id: str


def signing_key(settings: Settings) -> str:
    if settings.jwt_secret is None:
        raise AuthError(503, "auth_not_configured")
    return settings.jwt_secret.get_secret_value()


def hash_password(password: str) -> str:
    if not _hash_slots.acquire(timeout=2):
        raise AuthError(429, "auth_busy", 2)
    try:
        return passwords.hash(password)
    finally:
        _hash_slots.release()


def verify_password(password: str, encoded: str | None) -> bool:
    if not _hash_slots.acquire(timeout=2):
        raise AuthError(429, "auth_busy", 2)
    try:
        try:
            valid = passwords.verify(password, encoded or _dummy_hash)
            return valid and encoded is not None
        except (UnknownHashError, ValueError):
            passwords.verify(password, _dummy_hash)
            return False
    finally:
        _hash_slots.release()


def encode_session(
    settings: Settings, user_id: int, session_id: str
) -> tuple[str, datetime]:
    now = utc_now().replace(microsecond=0)
    expires = now + timedelta(seconds=SESSION_SECONDS)
    token = jwt.encode(
        {
            "sub": str(user_id),
            "jti": session_id,
            "iat": now,
            "exp": expires,
            "iss": ISSUER,
            "aud": AUDIENCE,
        },
        signing_key(settings),
        algorithm="HS256",
    )
    return token, expires


def decode_session(settings: Settings, token: str | None) -> tuple[int, str]:
    key = signing_key(settings)
    if not token or len(token) > 4096:
        raise AuthError(401, "authentication_required")
    try:
        claims = jwt.decode(
            token,
            key,
            algorithms=["HS256"],
            issuer=ISSUER,
            audience=AUDIENCE,
            options={"require": ["sub", "jti", "iat", "exp", "iss", "aud"]},
        )
        subject = claims["sub"]
        if (
            not isinstance(subject, str)
            or not subject.isascii()
            or not subject.isdigit()
        ):
            raise ValueError("Invalid subject")
        user_id = int(subject)
        if not 0 < user_id <= 9223372036854775807:
            raise ValueError("Invalid subject")
        return user_id, str(UUID(claims["jti"]))
    except (jwt.PyJWTError, ValueError, TypeError, KeyError):
        raise AuthError(401, "authentication_required") from None
