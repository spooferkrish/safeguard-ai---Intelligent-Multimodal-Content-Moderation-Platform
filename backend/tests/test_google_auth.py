"""Google's boundary is mocked; sessions, SQLite, and token checks are real."""

from datetime import timedelta
from time import time
from urllib.parse import parse_qs, urlsplit

import pytest
from auth_helpers import PASSWORD, account, authorize
from joserfc import jwt
from joserfc.jwk import KeySet, RSAKey
from sqlalchemy import func, select, update
from sqlalchemy.orm import Session

from app.core.security import COOKIE_NAME, AuthError
from app.integrations.google import GoogleAccount, GoogleOIDC
from app.models import AuthSession, GoogleIdentity, OAuthFlow, User
from app.models.types import Role, utc_now
from app.services.google_auth import FLOW_COOKIE


@pytest.fixture(autouse=True)
def migrated(database):
    pass


@pytest.fixture
def google(api, settings, monkeypatch):
    settings.google_client_id = "test-client.apps.googleusercontent.com"
    settings.google_client_secret = __import__("pydantic").SecretStr(
        "test-only-client-secret"
    )
    settings.google_redirect_uri = "http://127.0.0.1:8000/api/v1/auth/google/callback"
    settings.frontend_origin = "http://127.0.0.1:3000"
    provider = GoogleOIDC(settings)
    monkeypatch.setattr(
        provider,
        "exchange",
        lambda *a, **kw: GoogleAccount("google-subject", "google@example.com"),
    )
    # application lifespan initializes this after api fixture resolution
    return provider


def start(client, api, google, path="/api/v1/auth/google/start"):
    api.state.google = google
    response = client.get(path, follow_redirects=False)
    assert response.status_code == 303, response.text
    query = parse_qs(urlsplit(response.headers["location"]).query)
    assert query["scope"] == ["openid email"]
    assert query["code_challenge_method"] == ["S256"]
    assert query["nonce"]
    assert "test-only-client-secret" not in response.headers["location"]
    return query["state"][0]


def finish(client, state, **extra):
    return client.get(
        "/api/v1/auth/google/callback",
        params={"state": state, "code": "test-code", **extra},
        follow_redirects=False,
    )


def test_new_google_user_cookie_and_repeat_login(client, api, google, database):
    state = start(client, api, google)
    assert finish(client, state).headers["location"].endswith("/live/moderation/text")
    user = client.get("/api/v1/auth/me").json()
    assert (
        user["role"] == "user"
        and user["has_password"] is False
        and user["google_linked"] is True
    )
    assert (
        finish(client, state)
        .headers["location"]
        .endswith("google_error=google_flow_expired")
    )
    assert client.post("/api/v1/auth/logout").status_code == 204
    assert finish(client, start(client, api, google)).status_code == 303
    assert client.get("/api/v1/auth/me").json()["id"] == user["id"]
    with Session(database) as s:
        assert s.scalar(select(func.count()).select_from(User)) == 1
        assert s.scalar(select(User.password_hash)) is None


@pytest.mark.parametrize("bad", ["state", "browser", "expired", "cancel"])
def test_browser_binding_expiry_and_cancel(client, api, google, database, bad):
    state = start(client, api, google)
    if bad == "state":
        state = "wrong"
    if bad == "browser":
        client.cookies.clear()
    if bad == "expired":
        with Session(database) as s, s.begin():
            s.execute(
                update(OAuthFlow).values(expires_at=utc_now() - timedelta(seconds=1))
            )
    result = finish(
        client, state, **({"error": "access_denied"} if bad == "cancel" else {})
    )
    assert "google_error=" in result.headers["location"]
    assert client.get("/api/v1/auth/me").status_code == 401
    with Session(database) as s:
        assert s.scalar(select(func.count()).select_from(User)) == 0


def test_email_collision_requires_explicit_password_link(
    client, api, google, database, settings, monkeypatch
):
    user_id = account(database, username="google", role=Role.ADMIN)
    result = finish(client, start(client, api, google))
    assert result.headers["location"].endswith("google_error=google_link_required")
    authorize(client, settings, database, user_id)
    old = client.cookies.get(COOKIE_NAME)
    client.cookies.delete(COOKIE_NAME)
    client.cookies.set(COOKIE_NAME, old, domain="testserver.local", path="/")
    api.state.google = google
    assert (
        client.post(
            "/api/v1/auth/google/link", json={"current_password": "wrong"}
        ).status_code
        == 403
    )
    response = client.post(
        "/api/v1/auth/google/link", json={"current_password": PASSWORD}
    )
    assert response.status_code == 200, response.text
    state = parse_qs(urlsplit(response.json()["authorization_url"]).query)["state"][0]
    result = finish(client, state)
    assert result.headers["location"].endswith("/live/profile?google=linked")
    user = client.get("/api/v1/auth/me").json()
    assert (
        user["id"] == user_id
        and user["role"] == "admin"
        and user["google_linked"]
        and user["has_password"]
    )
    assert client.cookies.get(COOKIE_NAME) != old
    with Session(database) as s:
        assert s.scalar(select(func.count()).select_from(AuthSession)) == 1
    client.post("/api/v1/auth/logout")
    assert (
        finish(client, start(client, api, google))
        .headers["location"]
        .endswith("/live/admin/analytics")
    )


@pytest.mark.parametrize(
    "change", ["wrong_email", "revoked", "different_browser_session"]
)
def test_link_rechecks_email_and_original_session(
    client, api, google, database, settings, monkeypatch, change
):
    user_id = account(database, username="google")
    principal = authorize(client, settings, database, user_id)
    api.state.google = google
    response = client.post(
        "/api/v1/auth/google/link", json={"current_password": PASSWORD}
    )
    state = parse_qs(urlsplit(response.json()["authorization_url"]).query)["state"][0]
    if change == "wrong_email":
        monkeypatch.setattr(
            google,
            "exchange",
            lambda *a, **kw: GoogleAccount("google-subject", "another@example.com"),
        )
    if change == "revoked":
        with Session(database) as s, s.begin():
            s.delete(s.get(AuthSession, principal.session_id))
    if change == "different_browser_session":
        client.cookies.delete(COOKIE_NAME)
        authorize(client, settings, database, user_id)
    result = finish(client, state)
    assert "google_error=" in result.headers["location"]
    with Session(database) as s:
        assert s.scalar(select(func.count()).select_from(GoogleIdentity)) == 0


def test_disabled_user_and_profile_reauthentication(client, api, google, database):
    finish(client, start(client, api, google))
    user_id = client.get("/api/v1/auth/me").json()["id"]
    result = client.post(
        "/api/v1/auth/google/profile", json={"username": "new-google-name"}
    )
    assert result.status_code == 200, result.text
    state = parse_qs(urlsplit(result.json()["authorization_url"]).query)["state"][0]
    assert finish(client, state).headers["location"].endswith("/login?updated=1")
    assert client.get("/api/v1/auth/me").status_code == 401
    finish(client, start(client, api, google))
    assert client.get("/api/v1/auth/me").json()["username"] == "new-google-name"
    with Session(database) as s, s.begin():
        s.get(User, user_id).is_active = False
    assert (
        "google_error=google_signin_failed"
        in finish(client, start(client, api, google)).headers["location"]
    )


@pytest.mark.parametrize(
    "next_path", ["https://evil.example", "//evil.example", "/login", "/live/\\evil"]
)
def test_return_url_is_local(client, api, google, next_path):
    from urllib.parse import quote

    assert (
        finish(
            client,
            start(
                client,
                api,
                google,
                "/api/v1/auth/google/start?next=" + quote(next_path),
            ),
        ).headers["location"]
        == "http://127.0.0.1:3000/live/moderation/text"
    )


@pytest.fixture(scope="module")
def signing_key():
    return RSAKey.generate_key(2048, parameters={"kid": "test-key"})


@pytest.mark.parametrize(
    "changed",
    [
        {},
        {"iss": "https://evil.example"},
        {"aud": "other"},
        {"nonce": "wrong"},
        {"exp": 0},
        {"email_verified": False},
        {"sub": ""},
        {"iat": 99999999999},
        {"azp": "other"},
        {"auth_time": 1},
    ],
)
def test_id_token_checks(settings, signing_key, monkeypatch, changed):
    settings.google_client_id = "test-client"
    provider = GoogleOIDC(settings)
    monkeypatch.setattr(provider, "keys", lambda kid: KeySet([signing_key]))
    claims = {
        "iss": "https://accounts.google.com",
        "aud": "test-client",
        "sub": "subject",
        "iat": int(time()),
        "exp": int(time()) + 300,
        "nonce": "expected",
        "email": "google@example.com",
        "email_verified": True,
        "auth_time": int(time()),
        **changed,
    }
    encoded = jwt.encode({"alg": "RS256", "kid": "test-key"}, claims, signing_key)
    if changed:
        with pytest.raises(AuthError):
            provider.verify({"id_token": encoded}, "expected", reauth=True)
    else:
        assert provider.verify(
            {"id_token": encoded}, "expected", reauth=True
        ) == GoogleAccount("subject", "google@example.com")


def test_origin_and_configuration(client, api, google):
    api.state.google = google
    client.headers["Origin"] = "https://evil.example"
    assert (
        client.post(
            "/api/v1/auth/google/link", json={"current_password": PASSWORD}
        ).status_code
        == 403
    )
    assert client.get("/api/v1/auth/providers").json() == {"google_enabled": True}


@pytest.mark.parametrize(
    "changed",
    [
        {"google_client_id": "partial"},
        {
            "google_client_id": "client",
            "google_client_secret": "secret",
            "google_redirect_uri": "https://api.example.com/api/v1/auth/google/callback",
            "frontend_origin": "https://app.example.com",
        },
    ],
)
def test_bad_google_configuration_is_rejected(changed):
    from pydantic import ValidationError

    from app.core.config import Settings

    with pytest.raises(ValidationError):
        Settings(_env_file=None, **changed)


def test_forged_signature_and_missing_nonce(settings, signing_key, monkeypatch):
    settings.google_client_id = "test-client"
    provider = GoogleOIDC(settings)
    monkeypatch.setattr(provider, "keys", lambda kid: KeySet([signing_key]))
    claims = {
        "iss": "https://accounts.google.com",
        "aud": "test-client",
        "sub": "subject",
        "iat": int(time()),
        "exp": int(time()) + 300,
        "email": "google@example.com",
        "email_verified": True,
    }
    for key in [signing_key, RSAKey.generate_key(2048, parameters={"kid": "test-key"})]:
        encoded = jwt.encode({"alg": "RS256", "kid": "test-key"}, claims, key)
        with pytest.raises(AuthError):
            provider.verify({"id_token": encoded}, "expected", reauth=False)


def test_simultaneous_callbacks_consume_only_once(client, api, google, database):
    from concurrent.futures import ThreadPoolExecutor

    from app.services.google_auth import consume

    state = start(client, api, google)
    browser = client.cookies.get(FLOW_COOKIE)

    def attempt(_):
        with Session(database, expire_on_commit=False) as s:
            try:
                consume(s, state, browser)
                return True
            except AuthError:
                return False

    with ThreadPoolExecutor(max_workers=2) as executor:
        assert sorted(executor.map(attempt, range(2))) == [False, True]


def test_exchange_sends_code_verifier_and_secret_only_to_token_endpoint(
    settings, signing_key, monkeypatch
):
    import httpx2 as httpx
    from authlib.integrations.httpx_client import OAuth2Client
    from pydantic import SecretStr

    from app.integrations.google import TOKEN

    settings.google_client_id = "test-client"
    settings.google_client_secret = SecretStr("test-secret")
    provider = GoogleOIDC(settings)
    monkeypatch.setattr(provider, "keys", lambda kid: KeySet([signing_key]))

    def transport(request):
        assert str(request.url) == TOKEN and request.method == "POST"
        fields = parse_qs(request.content.decode())
        assert fields["code_verifier"] == ["test-verifier"]
        assert fields["client_secret"] == ["test-secret"]
        assert fields["code"] == ["test-code"]
        token = jwt.encode(
            {"alg": "RS256", "kid": "test-key"},
            {
                "iss": "https://accounts.google.com",
                "aud": "test-client",
                "sub": "subject",
                "iat": int(time()),
                "exp": int(time()) + 300,
                "nonce": "expected",
                "email": "google@example.com",
                "email_verified": True,
            },
            signing_key,
        )
        return httpx.Response(
            200,
            json={
                "access_token": "test-access-token",
                "token_type": "Bearer",
                "id_token": token,
            },
        )

    monkeypatch.setattr(
        provider,
        "client",
        lambda: OAuth2Client(
            "test-client",
            "test-secret",
            token_endpoint_auth_method="client_secret_post",
            transport=httpx.MockTransport(transport),
        ),
    )
    assert (
        provider.exchange(
            "test-code", "expected", "test-verifier", reauth=False
        ).subject
        == "subject"
    )
