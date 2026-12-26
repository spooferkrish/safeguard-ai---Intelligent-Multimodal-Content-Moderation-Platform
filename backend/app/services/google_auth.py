"""One-use OAuth flows and transactional changes to local Google accounts."""

from datetime import timedelta
from hashlib import sha256
from secrets import token_urlsafe
from urllib.parse import urlsplit
from uuid import uuid4

from sqlalchemy import delete, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.config import Settings
from app.core.security import AuthError, Principal, verify_password
from app.integrations.google import GoogleAccount, GoogleOIDC
from app.models import GoogleIdentity, OAuthFlow, User
from app.models.types import Role, utc_now
from app.repositories import auth as repository
from app.services import auth

FLOW_SECONDS = 600
FLOW_COOKIE = "safeguard_google_flow"


def digest(value: str) -> str:
    return sha256(value.encode()).hexdigest()


def safe_return(value: str | None, role: Role = Role.USER) -> str:
    home = {
        Role.ADMIN: "/live/admin/analytics",
        Role.MODERATOR: "/live/reviews",
        Role.USER: "/live/moderation/text",
    }[role]
    if (
        not value
        or len(value) > 2048
        or any(ord(c) < 32 for c in value)
        or "\\" in value
    ):
        return home
    parsed = urlsplit(value)
    if parsed.scheme or parsed.netloc or not parsed.path.startswith("/live/"):
        return home
    return parsed.path + ("?" + parsed.query if parsed.query else "")


def start(
    session: Session,
    provider: GoogleOIDC,
    *,
    client: str,
    purpose: str = "login",
    next_path: str | None = None,
    actor: Principal | None = None,
    password: str | None = None,
    username: str | None = None,
) -> tuple[str, str]:
    if not provider.enabled:
        raise AuthError(503, "google_unavailable")
    repository.reserve_attempt(session, "google_start", "browser", client)
    if purpose != "login":
        assert actor is not None
        with session.begin():
            user = auth.require_actor(session, actor)
            encoded = user.password_hash
            email = user.email
        if purpose == "link":
            repository.reserve_attempt(session, "login", email, client)
        if purpose == "link" and not verify_password(password or "", encoded):
            raise AuthError(403, "password_confirmation_failed")
        if purpose == "profile" and encoded is not None:
            raise AuthError(409, "account_changed")
    state, browser, nonce, verifier = (token_urlsafe(32) for _ in range(4))
    url = provider.authorize(state, nonce, verifier, reauth=purpose != "login")
    with session.begin():
        if actor is not None:
            locked_user = repository.lock_user(session, actor.id)
            auth.require_actor(session, actor)
            if locked_user is None or locked_user.password_hash != encoded:
                raise AuthError(409, "account_changed")
            if purpose == "link" and locked_user.google_linked:
                raise AuthError(409, "google_already_linked")
        session.execute(delete(OAuthFlow).where(OAuthFlow.expires_at <= utc_now()))
        session.add(
            OAuthFlow(
                state_hash=digest(state),
                browser_hash=digest(browser),
                nonce=nonce,
                verifier=verifier,
                purpose=purpose,
                return_path=safe_return(next_path) if next_path else "",
                user_id=actor.id if actor else None,
                session_id=actor.session_id if actor else None,
                username=username,
                expires_at=utc_now() + timedelta(seconds=FLOW_SECONDS),
            )
        )
    return url, browser


def consume(session: Session, state: str, browser: str | None) -> OAuthFlow:
    if not browser or not state or len(state) > 128 or len(browser) > 128:
        raise AuthError(400, "google_flow_expired")
    with session.begin():
        flow = session.scalar(
            delete(OAuthFlow)
            .where(
                OAuthFlow.state_hash == digest(state),
                OAuthFlow.browser_hash == digest(browser),
                OAuthFlow.expires_at > utc_now(),
            )
            .returning(OAuthFlow)
        )
    if flow is None:
        raise AuthError(400, "google_flow_expired")
    # The consumed row is a snapshot. Later account-transaction rollbacks must
    # not try to reload the row which was deliberately deleted above.
    session.expunge(flow)
    return flow


def finish(
    session: Session,
    settings: Settings,
    flow: OAuthFlow,
    account: GoogleAccount,
    actor: Principal | None,
) -> tuple[str, str | None]:
    try:
        with session.begin():
            if flow.purpose == "login":
                identity = session.scalar(
                    select(GoogleIdentity).where(
                        GoogleIdentity.subject == account.subject
                    )
                )
                if identity:
                    user = repository.lock_user(session, identity.user_id)
                    if user is None or not user.is_active:
                        raise AuthError(403, "google_signin_failed")
                else:
                    if session.scalar(
                        select(User.id).where(User.email == account.email)
                    ):
                        raise AuthError(409, "google_link_required")
                    user = User(
                        username="g-" + uuid4().hex,
                        email=account.email,
                        password_hash=None,
                        role=Role.USER,
                        is_active=True,
                    )
                    session.add(user)
                    session.flush()
                    session.add(
                        GoogleIdentity(user_id=user.id, subject=account.subject)
                    )
                    repository.audit(session, "google_registered", user.id)
                _, token = auth.issue(session, settings, user)
                repository.audit(session, "google_login", user.id)
                return safe_return(flow.return_path, user.role), token

            if (
                actor is None
                or actor.id != flow.user_id
                or actor.session_id != flow.session_id
            ):
                raise AuthError(400, "google_flow_expired")
            user = repository.lock_user(session, actor.id)
            auth.require_actor(session, actor)
            if user is None:
                raise AuthError(400, "google_flow_expired")
            if flow.purpose == "link":
                if account.email != user.email:
                    raise AuthError(409, "google_email_mismatch")
                existing = session.scalar(
                    select(GoogleIdentity).where(
                        GoogleIdentity.subject == account.subject
                    )
                )
                if user.google_linked or existing:
                    raise AuthError(409, "google_already_linked")
                session.add(GoogleIdentity(user_id=user.id, subject=account.subject))
                repository.revoke(session, user.id)
                _, token = auth.issue(session, settings, user)
                repository.audit(session, "google_linked", user.id)
                return "/live/profile?google=linked", token

            identity = user.google_identity
            if (
                user.has_password
                or identity is None
                or identity.subject != account.subject
                or not flow.username
            ):
                raise AuthError(409, "account_changed")
            if flow.username == "local-moderation":
                raise AuthError(409, "registration_conflict")
            user.username = flow.username
            repository.revoke(session, user.id)
            repository.audit(session, "profile_updated", user.id)
            session.flush()
            return "/login?updated=1", None
    except IntegrityError:
        raise AuthError(409, "google_account_conflict") from None
