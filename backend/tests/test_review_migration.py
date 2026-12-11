"""The enum migration preserves evidence and refuses a lossy downgrade."""

import pytest
from alembic import command
from alembic.config import Config
from sqlalchemy import text

from app.core.config import BACKEND_ROOT
from app.database.session import create_database_engine


def test_review_handoff_migration_preserves_records(settings):
    config = Config(str(BACKEND_ROOT / "alembic.ini"))
    config.attributes["settings"] = settings
    command.upgrade(config, "20261211_0005")
    engine = create_database_engine(settings)
    with engine.begin() as connection:
        connection.execute(
            text(
                "INSERT INTO users (id,username,email,password_hash,role,is_a"
                "ctive,created_at,updated_at) VALUES (1,'reviewer','reviewer@"
                "example.com','opaque','moderator',1,'2026-12-11','2026-12-11"
                "')"
            )
        )
        connection.execute(
            text(
                "INSERT INTO submissions (id,user_id,content_type,original_te"
                "xt,status,created_at,updated_at) VALUES (1,1,'text','Stored "
                "original','review','2026-12-11','2026-12-11')"
            )
        )
        connection.execute(
            text(
                "INSERT INTO review_actions (id,submission_id,moderator_id,ac"
                "tion,comments,created_at) VALUES (1,1,1,'approve',NULL,'2026"
                "-12-11')"
            )
        )
    command.upgrade(config, "head")
    with engine.begin() as connection:
        assert connection.execute(
            text("SELECT id,action,comments FROM review_actions")
        ).all() == [(1, "approve", None)]
        assert not connection.execute(text("PRAGMA foreign_key_check")).all()
        connection.execute(
            text(
                "INSERT INTO review_actions (id,submission_id,moderator_id,ac"
                "tion,comments,created_at) VALUES (2,1,1,'escalate','Needs ad"
                "min','2026-12-11')"
            )
        )
    with pytest.raises(RuntimeError, match="Review handoffs exist"):
        command.downgrade(config, "20261211_0005")
    with engine.begin() as connection:
        assert connection.scalar(text("SELECT count(*) FROM review_actions")) == 2
        connection.execute(text("DELETE FROM review_actions WHERE id=2"))
    command.downgrade(config, "20261211_0005")
    command.upgrade(config, "head")
    with engine.connect() as connection:
        assert connection.scalar(text("SELECT count(*) FROM review_actions")) == 1
        assert connection.scalar(text("PRAGMA integrity_check")) == "ok"
    engine.dispose()
