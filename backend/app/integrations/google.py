"""Google OIDC using Authlib for OAuth/claims and joserfc for verification."""

from dataclasses import dataclass
from threading import Lock
from time import monotonic, time
from typing import Any

import httpx2 as httpx
from authlib.common.errors import AuthlibBaseError
from authlib.integrations.httpx_client import OAuth2Client
from authlib.oidc.core import CodeIDToken
from joserfc import jwt
from joserfc.errors import JoseError
from joserfc.jwk import KeySet
from pydantic import ValidationError

from app.core.config import Settings
from app.core.security import AuthError
from app.schemas.inputs import IdentityInput

AUTHORIZE = "https://accounts.google.com/o/oauth2/v2/auth"
TOKEN = "https://oauth2.googleapis.com/token"
CERTS = "https://www.googleapis.com/oauth2/v3/certs"


@dataclass(frozen=True)
class GoogleAccount:
    subject: str
    email: str


class GoogleOIDC:
    def __init__(self, settings: Settings):
        self.settings = settings
        self._keys: KeySet | None = None
        self._keys_until = 0.0
        self._refresh_after = 0.0
        self._lock = Lock()

    @property
    def enabled(self) -> bool:
        return bool(self.settings.google_client_id)

    def client(self) -> OAuth2Client:
        if not self.enabled:
            raise AuthError(503, "google_unavailable")
        secret = self.settings.google_client_secret
        assert secret is not None
        return OAuth2Client(
            self.settings.google_client_id,
            secret.get_secret_value(),
            redirect_uri=self.settings.google_redirect_uri,
            scope="openid email",
            token_endpoint_auth_method="client_secret_post",
            code_challenge_method="S256",
            timeout=15,
            follow_redirects=False,
        )

    def authorize(self, state: str, nonce: str, verifier: str, *, reauth: bool) -> str:
        with self.client() as client:
            extras = {"max_age": "0"} if reauth else {}
            url, _ = client.create_authorization_url(
                AUTHORIZE,
                state=state,
                nonce=nonce,
                code_verifier=verifier,
                prompt="select_account",
                **extras,
            )
            return str(url)

    def keys(self, kid: str) -> KeySet:
        with self._lock:
            now = monotonic()
            known = self._keys is not None and any(
                key.kid == kid for key in self._keys.keys
            )
            if (
                self._keys is None
                or now >= self._keys_until
                or (not known and now >= self._refresh_after)
            ):
                with httpx.Client(timeout=10, follow_redirects=False) as client:
                    response = client.get(CERTS)
                    response.raise_for_status()
                    self._keys = KeySet.import_key_set(response.json())
                    self._keys_until = monotonic() + 300
                    self._refresh_after = monotonic() + 30
            keys = self._keys
            assert keys is not None
            if not any(key.kid == kid for key in keys.keys):
                # Bound unknown-key refreshes while allowing Google's rotation.
                raise AuthError(400, "google_invalid_response")
            return keys

    def exchange(
        self, code: str, nonce: str, verifier: str, *, reauth: bool
    ) -> GoogleAccount:
        try:
            with self.client() as client:
                token = client.fetch_token(TOKEN, code=code, code_verifier=verifier)
            return self.verify(token, nonce, reauth=reauth)
        except AuthError:
            raise
        except (
            httpx.HTTPError,
            AuthlibBaseError,
            JoseError,
            ValueError,
            KeyError,
            TypeError,
        ):
            raise AuthError(400, "google_unavailable") from None

    def verify(
        self, token: dict[str, Any], nonce: str, *, reauth: bool
    ) -> GoogleAccount:
        try:
            # Resolving by header is library-managed; only Google's cached keys
            # and RS256 are accepted. No URL supplied in the token is fetched.
            verified = jwt.decode(
                token["id_token"],
                lambda obj: self.keys(obj.headers()["kid"]),
                algorithms=["RS256"],
            )
            options: dict[str, Any] = {
                "iss": {
                    "essential": True,
                    "values": ["https://accounts.google.com", "accounts.google.com"],
                },
                "aud": {"essential": True, "value": self.settings.google_client_id},
                "exp": {"essential": True},
                "iat": {"essential": True},
                "sub": {"essential": True},
            }
            claims = CodeIDToken(
                verified.claims,
                verified.header,
                options=options,
                params={
                    "nonce": nonce,
                    "client_id": self.settings.google_client_id,
                    "access_token": token.get("access_token"),
                    **({"max_age": 0} if reauth else {}),
                },
            )
            claims.validate(leeway=30)
            if reauth:
                authenticated = claims.get("auth_time")
                if (
                    not isinstance(authenticated, (int, float))
                    or isinstance(authenticated, bool)
                    or not time() - 600 <= authenticated <= time() + 30
                ):
                    raise ValueError("Fresh Google authentication required")
            subject = claims["sub"]
            if (
                not isinstance(subject, str)
                or not 0 < len(subject) <= 255
                or claims.get("email_verified") is not True
            ):
                raise ValueError("Invalid Google identity")
            identity = IdentityInput(username="google-member", email=claims["email"])
            return GoogleAccount(subject, identity.email)
        except AuthError:
            raise
        except (JoseError, ValueError, KeyError, TypeError, ValidationError):
            raise AuthError(400, "google_invalid_response") from None
