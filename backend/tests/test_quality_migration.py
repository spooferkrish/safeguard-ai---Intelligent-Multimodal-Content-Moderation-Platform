import pytest
from alembic import command
from alembic.config import Config
from sqlalchemy import text

from app.core.config import BACKEND_ROOT
from app.database.session import create_database_engine


def test_quality_migration_roundtrip_and_loss_guard(settings):
    config = Config(str(BACKEND_ROOT / "alembic.ini"))
    config.attributes["settings"] = settings
    command.upgrade(config, "20261211_0006")
    engine = create_database_engine(settings)
    command.upgrade(config, "head")
    with engine.begin() as connection:
        assert connection.scalar(text("PRAGMA integrity_check")) == "ok"
        assert not connection.execute(text("PRAGMA foreign_key_check")).all()
        connection.execute(text("INSERT INTO policy_rules VALUES ('test-v1','[]')"))
    with pytest.raises(RuntimeError, match="Phase 8 evidence exists"):
        command.downgrade(config, "20261211_0006")
    with engine.begin() as connection:
        connection.execute(text("DELETE FROM policy_rules"))
    command.downgrade(config, "20261211_0006")
    command.upgrade(config, "head")
    engine.dispose()
