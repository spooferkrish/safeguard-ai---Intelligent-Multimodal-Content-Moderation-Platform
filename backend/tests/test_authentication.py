"""Real hashing, JWT, revocation, CSRF and privilege boundaries on migrated SQLite."""

from datetime import timedelta
from uuid import uuid4

import jwt
import pytest
from auth_helpers import PASSWORD, account, authorize
from fastapi.testclient import TestClient
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.security import (
    AUDIENCE,
    COOKIE_NAME,
    ISSUER,
    verify_password,
)
from app.main import create_app
from app.models import AuthSession, User
from app.models.types import Role, utc_now
from app.schemas.auth import Registration
from app.services.auth_setup import bootstrap_admin


@pytest.fixture(autouse=True)
def migrated(database):
    pass


def register(client, **changes):
    return client.post(
        "/api/v1/auth/register",
        json={
            "username": "member",
            "email": "member@example.com",
            "password": PASSWORD,
            **changes,
        },
    )


def test_registration_hash_cookie_and_current_identity(client, database):
    result = register(client)
    assert result.status_code == 201, result.text
    assert result.json()["role"] == "user"
    assert not {"password", "password_hash", "token"} & result.json().keys()
    cookie = result.headers["set-cookie"].lower()
    assert (
        "httponly" in cookie and "samesite=lax" in cookie and "max-age=1800" in cookie
    )
    assert result.headers["cache-control"] == "no-store"
    assert client.get("/api/v1/auth/me").json() == result.json()
    with Session(database) as session:
        user = session.scalar(select(User))
        assert user.password_hash.startswith("$argon2id$")
        assert verify_password(PASSWORD, user.password_hash)
        assert session.scalar(select(func.count()).select_from(AuthSession)) == 1


@pytest.mark.parametrize(
    "password", ["short", "x" * 14, "x" * 129, "x" * 15 + "\0", " " * 15, 15]
)
def test_password_validation_never_echoes_credentials(client, password):
    result = register(client, password=password)
    assert result.status_code == 422
    assert "input" not in result.text


@pytest.mark.parametrize(
    "changes",
    [{"role": "admin"}, {"is_active": True}, {"password_hash": "evil"}, {"id": 1}],
)
def test_registration_cannot_escalate(client, database, changes):
    assert register(client, **changes).status_code == 422
    with Session(database) as session:
        assert session.scalar(select(func.count()).select_from(User)) == 0


def test_logout_revokes_copied_jwt(client, settings):
    assert register(client).status_code == 201
    token = client.cookies.get(COOKIE_NAME)
    assert client.post("/api/v1/auth/logout").status_code == 204
    client.cookies.set(COOKIE_NAME, token)
    assert client.get("/api/v1/auth/me").status_code == 401


@pytest.mark.parametrize(
    "scenario",
    ["expired", "signature", "audience", "issuer", "algorithm", "missing", "session"],
)
def test_invalid_tokens_fail_closed(client, settings, database, scenario):
    user_id = account(database)
    claims = {
        "sub": str(user_id),
        "jti": str(uuid4()),
        "iat": utc_now(),
        "exp": utc_now() + timedelta(minutes=30),
        "iss": ISSUER,
        "aud": AUDIENCE,
    }
    key = settings.jwt_secret.get_secret_value()
    algorithm = "HS256"
    if scenario == "expired":
        claims["exp"] = utc_now() - timedelta(seconds=1)
    if scenario == "signature":
        key = "different-private-key-of-sufficient-length"
    if scenario == "audience":
        claims["aud"] = "other"
    if scenario == "issuer":
        claims["iss"] = "other"
    if scenario == "algorithm":
        algorithm = "HS384"
    if scenario == "missing":
        del claims["jti"]
    client.cookies.set(COOKIE_NAME, jwt.encode(claims, key, algorithm=algorithm))
    assert client.get("/api/v1/auth/me").status_code == 401


def test_role_is_read_from_database_not_claims(client, settings, database):
    user_id = account(database)
    authorize(client, settings, database, user_id)
    token = client.cookies.get(COOKIE_NAME)
    claims = jwt.decode(
        token,
        settings.jwt_secret.get_secret_value(),
        algorithms=["HS256"],
        audience=AUDIENCE,
    )
    claims["role"] = "admin"
    client.cookies.clear()
    client.cookies.set(
        COOKIE_NAME,
        jwt.encode(claims, settings.jwt_secret.get_secret_value(), algorithm="HS256"),
    )
    assert client.get("/api/v1/admin/users").status_code == 403


@pytest.mark.parametrize("origin", [None, "null", "https://evil.invalid"])
def test_missing_or_foreign_origin_is_rejected(client, origin):
    client.headers.pop("Origin", None)
    headers = {} if origin is None else {"Origin": origin}
    assert (
        client.post("/api/v1/auth/register", json={}, headers=headers).status_code
        == 403
    )


def test_login_failures_are_generic_and_throttled(client, database):
    account(database)
    for _ in range(5):
        response = client.post(
            "/api/v1/auth/login",
            json={"email": "member@example.com", "password": "wrong"},
        )
        assert (
            response.status_code == 401
            and response.json()["detail"] == "invalid_credentials"
        )
    response = client.post(
        "/api/v1/auth/login", json={"email": "member@example.com", "password": PASSWORD}
    )
    assert response.status_code == 429 and response.headers["retry-after"] == "900"


def test_login_unknown_disabled_and_malformed_hash_are_equivalent(client, database):
    user_id = account(database)
    with Session(database) as session, session.begin():
        session.get(User, user_id).password_hash = "!disabled-legacy"
    for email in ("member@example.com", "absent@example.com"):
        response = client.post(
            "/api/v1/auth/login", json={"email": email, "password": PASSWORD}
        )
        assert (
            response.status_code == 401
            and response.json()["detail"] == "invalid_credentials"
        )
    with Session(database) as session, session.begin():
        session.get(User, user_id).is_active = False
    assert (
        client.post(
            "/api/v1/auth/login",
            json={"email": "member@example.com", "password": PASSWORD},
        ).status_code
        == 401
    )


def test_profile_confirmation_and_session_invalidation(client, database):
    user_id = register(client).json()["id"]
    token = client.cookies.get(COOKIE_NAME)
    body = {
        "username": "renamed",
        "email": "new@example.com",
        "current_password": "wrong",
    }
    assert client.patch("/api/v1/auth/me", json=body).status_code == 403
    body["current_password"] = PASSWORD
    assert client.patch("/api/v1/auth/me", json=body).status_code == 200
    client.cookies.set(COOKIE_NAME, token)
    assert client.get("/api/v1/auth/me").status_code == 401
    assert (
        client.post(
            "/api/v1/auth/login",
            json={"email": "new@example.com", "password": PASSWORD},
        ).json()["id"]
        == user_id
    )


def test_admin_changes_revoke_sessions_and_protect_self(client, settings, database):
    admin_id = account(database, "administrator", Role.ADMIN)
    user_id = account(database, "member")
    authorize(client, settings, database, user_id)
    old = client.cookies.get(COOKIE_NAME)
    client.cookies.clear()
    authorize(client, settings, database, admin_id)
    assert (
        client.patch(
            f"/api/v1/admin/users/{admin_id}", json={"role": "user"}
        ).status_code
        == 409
    )
    assert (
        client.patch(
            f"/api/v1/admin/users/{user_id}", json={"role": "moderator"}
        ).status_code
        == 200
    )
    client.cookies.clear()
    client.cookies.set(COOKIE_NAME, old)
    assert client.get("/api/v1/auth/me").status_code == 401


def test_bootstrap_creates_one_admin_without_default_password(database):
    with Session(database) as session:
        bootstrap_admin(
            session,
            Registration(
                username="firstadmin", email="first@example.com", password=PASSWORD
            ),
        )
        with pytest.raises(Exception, match="already exists"):
            bootstrap_admin(
                session,
                Registration(
                    username="secondadmin",
                    email="second@example.com",
                    password=PASSWORD,
                ),
            )


def test_production_cookie_is_secure(settings, database):
    production = settings.model_copy(
        update={"app_env": "production", "cors_origins": ["https://app.safeguard.test"]}
    )
    with TestClient(
        create_app(production),
        base_url="https://api.safeguard.test",
        headers={"Origin": "https://app.safeguard.test"},
    ) as client:
        response = register(client)
        assert "secure" in response.headers["set-cookie"].lower()
        assert client.get("/api/v1/auth/me").status_code == 200


def test_blank_example_secret_is_unconfigured_and_init_can_load_it(
    settings, database, tmp_path
):
    from app.core.config import Settings

    example = tmp_path / ".env"
    example.write_text("JWT_SECRET=\n", encoding="utf-8")
    unconfigured = Settings(_env_file=example, database_url=settings.database_url)
    assert unconfigured.jwt_secret is None
    with TestClient(create_app(unconfigured)) as client:
        assert client.get("/api/v1/health").status_code == 200
        assert client.get("/api/v1/auth/me").status_code == 503
        result = client.post(
            "/api/v1/auth/login",
            headers={"Origin": "http://127.0.0.1:3000"},
            json={"email": "member@example.com", "password": PASSWORD},
        )
        assert result.status_code == 503


def test_unicode_and_significant_spaces_survive_registration_and_login(client):
    password = " " + "\U0001f642" * 126 + " "
    assert register(client, password=password).status_code == 201
    assert client.post("/api/v1/auth/logout").status_code == 204
    assert (
        client.post(
            "/api/v1/auth/login",
            json={"email": "member@example.com", "password": password.strip()},
        ).status_code
        == 401
    )
    assert (
        client.post(
            "/api/v1/auth/login",
            json={"email": "member@example.com", "password": password},
        ).status_code
        == 200
    )
