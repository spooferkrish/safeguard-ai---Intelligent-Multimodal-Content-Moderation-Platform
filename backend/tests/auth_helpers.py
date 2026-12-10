"""Explicit test-only identities and real signed sessions; no auth dependency bypass."""

from uuid import uuid4

from sqlalchemy.orm import Session

from app.core.security import COOKIE_NAME, Principal, encode_session, hash_password
from app.models import AuthSession, User
from app.models.types import Role

PASSWORD = "A private test passphrase."
ENCODED = hash_password(PASSWORD)


def account(database, username="member", role=Role.USER):
    with Session(database) as session, session.begin():
        user = User(
            username=username,
            email=username + "@example.com",
            password_hash=ENCODED,
            role=role,
        )
        session.add(user)
        session.flush()
        return user.id


def authorize(client, settings, database, user_id, role=None):
    session_id = str(uuid4())
    token, expires = encode_session(settings, user_id, session_id)
    with Session(database) as session, session.begin():
        user = session.get(User, user_id)
        if role is not None:
            user.role = role
        principal = Principal(user.id, user.role, session_id)
        session.add(AuthSession(id=session_id, user_id=user_id, expires_at=expires))
    client.cookies.set(COOKIE_NAME, token)
    client.headers["Origin"] = "http://127.0.0.1:3000"
    return principal
