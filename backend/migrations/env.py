"""Run migrations using the same settings and engine as the application."""

from alembic import context

from app import models
from app.core.config import Settings
from app.core.logging import configure_logging
from app.database.session import create_database_engine

config = context.config
settings = config.attributes.get("settings") or Settings()
configure_logging(settings.log_level)
target_metadata = models.User.metadata


def run_migrations_offline() -> None:
    context.configure(
        url=settings.database_url,
        target_metadata=target_metadata,
        literal_binds=True,
        dialect_opts={"paramstyle": "named"},
        transactional_ddl=True,
    )
    with context.begin_transaction():
        context.run_migrations()


def run_migrations_online() -> None:
    engine = create_database_engine(settings)
    try:
        with engine.connect() as connection:
            # SQLite batch alterations rebuild referenced tables. Check the full
            # schema before committing instead of enforcing FKs during the copy.
            raw = connection.connection.driver_connection
            assert raw is not None
            raw.autocommit = True
            raw.execute("PRAGMA foreign_keys=OFF")
            raw.autocommit = False
            context.configure(
                connection=connection,
                target_metadata=target_metadata,
                transactional_ddl=True,
            )
            with context.begin_transaction():
                context.run_migrations()
                if connection.exec_driver_sql("PRAGMA foreign_key_check").first():
                    raise RuntimeError("Migration violates foreign key integrity")
    finally:
        engine.dispose()


if context.is_offline_mode():
    run_migrations_offline()
else:
    run_migrations_online()
