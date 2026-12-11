"""Migration preserves historical suggestions and refuses lossy rollback."""

import pytest
from alembic import command
from alembic.config import Config
from sqlalchemy import select, text
from sqlalchemy.orm import Session

from app.core.config import BACKEND_ROOT
from app.database.session import create_database_engine
from app.models import AIRewrite


def test_existing_rewrite_survives_upgrade_and_downgrade(settings):
    config = Config(str(BACKEND_ROOT / "alembic.ini"))
    config.attributes["settings"] = settings
    command.upgrade(config, "20261210_0003")
    engine = create_database_engine(settings)
    try:
        with Session(engine, expire_on_commit=False) as session:
            with session.begin():
                session.execute(
                    text(
                        "INSERT INTO users (id,username,email,password_hash,"
                        "role,is_active,created_at,updated_at) VALUES "
                        "(1,'legacy','legacy@example.test','disabled','user',"
                        "1,'2026-12-10','2026-12-10')"
                    )
                )
                session.execute(
                    text(
                        "INSERT INTO submissions (id,user_id,content_type,"
                        "original_text,status,created_at,updated_at) VALUES "
                        "(1,1,'text','Original','review','2026-12-10','2026-12-10')"
                    )
                )
                session.execute(
                    text(
                        "INSERT INTO ai_rewrites (submission_id, original_text, "
                        "rewritten_text, rewrite_status, created_at) "
                        "VALUES (:id, 'Original', 'Historical alternative', "
                        "'validated', '2026-12-10 00:00:00')"
                    ),
                    {"id": 1},
                )
        command.upgrade(config, "head")
        with Session(engine) as session:
            record = session.scalar(select(AIRewrite))
            assert record.rewritten_text == "Historical alternative"
            assert record.source_result_id is None and record.request_key is None
        command.downgrade(config, "20261210_0003")
        command.upgrade(config, "head")
        with Session(engine) as session, session.begin():
            record = session.scalar(select(AIRewrite))
            session.add(
                AIRewrite(
                    submission_id=record.submission_id,
                    original_text="Original",
                    rewritten_text=None,
                    rewrite_status="failed",
                )
            )
        with pytest.raises(RuntimeError, match="backup"):
            command.downgrade(config, "20261210_0003")
        with Session(engine) as session:
            assert len(list(session.scalars(select(AIRewrite)))) == 2
    finally:
        engine.dispose()
