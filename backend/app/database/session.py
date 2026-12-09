"""SQLite connections and request-scoped SQLAlchemy sessions."""

import sqlite3
from collections.abc import Generator
from pathlib import Path
from typing import Annotated, cast

from fastapi import Depends, Request
from sqlalchemy import Engine, create_engine, event
from sqlalchemy.engine import make_url
from sqlalchemy.orm import Session
from sqlalchemy.pool import ConnectionPoolEntry

from app.core.config import Settings


def create_database_engine(settings: Settings) -> Engine:
    database = make_url(settings.database_url).database
    assert database is not None
    Path(database).parent.mkdir(parents=True, exist_ok=True)
    engine = create_engine(
        settings.database_url,
        connect_args={"autocommit": False, "timeout": 5},
    )

    @event.listens_for(engine, "connect")
    def enable_foreign_keys(
        connection: sqlite3.Connection, _record: ConnectionPoolEntry
    ) -> None:
        # sqlite3 only applies this PRAGMA outside a transaction.
        previous = connection.autocommit
        connection.autocommit = True
        try:
            connection.execute("PRAGMA foreign_keys=ON").close()
        finally:
            connection.autocommit = previous

    return engine


def get_session(request: Request) -> Generator[Session, None, None]:
    engine = cast(Engine, request.app.state.engine)
    with Session(engine, expire_on_commit=False) as session:
        yield session


SessionDependency = Annotated[Session, Depends(get_session)]
