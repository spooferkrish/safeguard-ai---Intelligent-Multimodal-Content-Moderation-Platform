from collections.abc import Iterator
from pathlib import Path

import pytest
from alembic import command
from alembic.config import Config
from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy import Engine, inspect, text
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session
from starlette.requests import Request

from app.core.config import BACKEND_ROOT, Settings
from app.database.session import create_database_engine, get_session


@pytest.fixture
def engine(settings: Settings) -> Iterator[Engine]:
    connection = create_database_engine(settings)
    try:
        yield connection
    finally:
        connection.dispose()


def test_foreign_keys_and_busy_timeout_on_each_connection(engine: Engine) -> None:
    with engine.connect() as first, engine.connect() as second:
        for connection in (first, second):
            assert connection.scalar(text("PRAGMA foreign_keys")) == 1
            assert connection.scalar(text("PRAGMA busy_timeout")) == 5000


def test_foreign_key_violations_are_rejected(engine: Engine) -> None:
    with engine.begin() as connection:
        connection.execute(text("CREATE TABLE parent (id INTEGER PRIMARY KEY)"))
        connection.execute(
            text("CREATE TABLE child (parent_id INTEGER REFERENCES parent(id))")
        )
    with pytest.raises(IntegrityError), engine.begin() as connection:
        connection.execute(text("INSERT INTO child VALUES (999)"))


def test_session_transaction_rolls_back_on_error(engine: Engine) -> None:
    with engine.begin() as connection:
        connection.execute(text("CREATE TABLE sample (id INTEGER PRIMARY KEY)"))
    with pytest.raises(RuntimeError), Session(engine) as session, session.begin():
        session.execute(text("INSERT INTO sample VALUES (1)"))
        raise RuntimeError("cancel transaction")
    with engine.connect() as connection:
        assert connection.scalar(text("SELECT COUNT(*) FROM sample")) == 0


def test_request_session_rolls_back_uncommitted_changes(
    api: FastAPI, client: TestClient
) -> None:
    engine = api.state.engine
    with engine.begin() as connection:
        connection.execute(text("CREATE TABLE sample (id INTEGER PRIMARY KEY)"))
    request = Request({"type": "http", "app": api})
    dependency = get_session(request)
    session = next(dependency)
    session.execute(text("INSERT INTO sample VALUES (1)"))
    dependency.close()
    with engine.connect() as connection:
        assert connection.scalar(text("SELECT COUNT(*) FROM sample")) == 0


def test_committed_data_survives_engine_restart(settings: Settings) -> None:
    first = create_database_engine(settings)
    try:
        with first.begin() as connection:
            connection.execute(text("CREATE TABLE sample (value TEXT NOT NULL)"))
            connection.execute(text("INSERT INTO sample VALUES ('persistent')"))
    finally:
        first.dispose()
    second = create_database_engine(settings)
    try:
        with second.connect() as connection:
            assert connection.scalar(text("SELECT value FROM sample")) == "persistent"
    finally:
        second.dispose()


def test_transactional_ddl_is_rolled_back(engine: Engine) -> None:
    with pytest.raises(RuntimeError), engine.begin() as connection:
        connection.execute(text("CREATE TABLE cancelled (id INTEGER PRIMARY KEY)"))
        raise RuntimeError("cancel schema change")
    assert "cancelled" not in inspect(engine).get_table_names()


def test_migration_round_trip_uses_only_temporary_database(
    settings: Settings, engine: Engine, monkeypatch: pytest.MonkeyPatch, tmp_path: Path
) -> None:
    monkeypatch.chdir(tmp_path)
    configuration = Config(str(BACKEND_ROOT / "alembic.ini"))
    configuration.attributes["settings"] = settings
    command.upgrade(configuration, "head")
    assert inspect(engine).get_table_names() == ["alembic_version"]
    with engine.connect() as connection:
        assert connection.scalar(text("SELECT version_num FROM alembic_version")) == (
            "20261209_0001"
        )
    command.downgrade(configuration, "base")
    with engine.connect() as connection:
        assert (
            connection.scalar(text("SELECT version_num FROM alembic_version")) is None
        )
    command.upgrade(configuration, "head")
    command.upgrade(configuration, "head")
    with engine.connect() as connection:
        assert connection.scalar(text("SELECT version_num FROM alembic_version")) == (
            "20261209_0001"
        )
