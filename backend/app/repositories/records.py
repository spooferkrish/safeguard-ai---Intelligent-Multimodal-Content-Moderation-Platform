"""Persistence primitives for the concrete business entities."""

from typing import TypeVar

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database.base import Base
from app.models import User

Record = TypeVar("Record", bound=Base)


def add(session: Session, record: Record) -> Record:
    session.add(record)
    session.flush()
    return record


def get(session: Session, model: type[Record], record_id: int) -> Record | None:
    return session.get(model, record_id)


def delete(session: Session, record: Base) -> None:
    session.delete(record)
    session.flush()


def find_identity(session: Session, username: str, email: str) -> User | None:
    return session.scalar(select(User).where((User.username == username) | (User.email == email)))
