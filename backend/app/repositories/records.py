"""Persistence primitives for the concrete business entities."""

from typing import TypeVar

from sqlalchemy.orm import Session

from app.database.base import Base

Record = TypeVar("Record", bound=Base)


def add[Record: Base](session: Session, record: Record) -> Record:
    session.add(record)
    session.flush()
    return record


def get[Record: Base](
    session: Session, model: type[Record], record_id: int
) -> Record | None:
    return session.get(model, record_id)


def delete(session: Session, record: Base) -> None:
    session.delete(record)
    session.flush()
