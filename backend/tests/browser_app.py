"""Isolated browser-test server: real auth, explicit fixture records, no Azure keys."""

import os
import tempfile
from pathlib import Path
from secrets import token_urlsafe

from alembic import command
from alembic.config import Config
from PIL import Image
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import BACKEND_ROOT, Settings
from app.core.security import hash_password
from app.database.session import create_database_engine
from app.main import create_app
from app.models import ModerationDecision, ModerationResult, Submission, User
from app.models.types import Role
from app.services.moderation_setup import ensure_default_policy

path = Path(os.environ["E2E_DATABASE_PATH"]).resolve()
if not path.is_relative_to(
    Path(tempfile.gettempdir()).resolve()
) or not path.name.startswith("safeguard-phase6-e2e-"):
    raise RuntimeError("Browser tests require a named temporary database")
settings = Settings(
    _env_file=None,
    _secrets_dir=[],
    app_env="production" if os.getenv("E2E_HTTPS") == "1" else "test",
    database_url=f"sqlite:///{path.as_posix()}",
    jwt_secret=token_urlsafe(48),
    cors_origins=[os.getenv("E2E_FRONTEND_ORIGIN", "http://127.0.0.1:3001")],
    upload_directory=path.parent / (path.stem + "-uploads"),
)
config = Config(str(BACKEND_ROOT / "alembic.ini"))
config.attributes["settings"] = settings
command.upgrade(config, "head")
engine = create_database_engine(settings)
with Session(engine) as session, session.begin():
    ensure_default_policy(session)
    if session.scalar(select(User.id).limit(1)) is None:
        encoded = hash_password("Browser testing passphrase only.")
        users = []
        for name, role in (
            ("admin", Role.ADMIN),
            ("moderator", Role.MODERATOR),
            ("member", Role.USER),
            ("profile", Role.USER),
            ("target", Role.USER),
            ("second", Role.MODERATOR),
            ("otheradmin", Role.ADMIN),
        ):
            user = User(
                username="browser-" + name,
                email=name + "@browser.safeguard.test",
                password_hash=encoded,
                role=role,
            )
            session.add(user)
            session.flush()
            users.append(user)
        rows = [
            Submission(
                user_id=users[2].id,
                content_type="text",
                original_text="Service complaint awaiting review.",
                status="review",
            ),
            Submission(
                user_id=users[2].id,
                content_type="text",
                original_text="Thank you for your help.",
                status="approved",
            ),
            Submission(
                user_id=users[2].id,
                content_type="image",
                image_path="fixture.png",
                status="review",
            ),
            Submission(
                user_id=users[3].id,
                content_type="text",
                original_text="Other account private evidence.",
                status="approved",
            ),
        ]
        rows.extend(
            [
                Submission(
                    user_id=users[2].id,
                    content_type="text",
                    original_text="Additional review browser fixture.",
                    status="review",
                ),
                Submission(
                    user_id=users[2].id,
                    content_type="text",
                    original_text="Escalation browser fixture.",
                    status="review",
                ),
                Submission(
                    user_id=users[2].id,
                    content_type="text",
                    original_text="Competing review browser fixture.",
                    status="review",
                ),
                Submission(
                    user_id=users[2].id,
                    content_type="text",
                    original_text="High-risk browser fixture.",
                    status="blocked",
                ),
                Submission(
                    user_id=users[2].id,
                    content_type="text",
                    original_text="Explicit multilingual browser fixture.",
                    status="review",
                    language="si",
                    context="Explicit untrusted context for browser verification.",
                    duplicate_detected=True,
                ),
            ]
        )
        session.add_all(rows)
        session.flush()
        for row in rows:
            session.add(
                ModerationDecision(
                    submission_id=row.id,
                    decision=row.status,
                    reason="Explicit browser fixture",
                    policy_version="azure-four-level-v1",
                )
            )
            session.add(
                ModerationResult(
                    submission_id=row.id,
                    provider="browser_test",
                    hate_severity=6
                    if row.status == "blocked"
                    else 4
                    if row.status == "review"
                    else 0,
                    violence_severity=0,
                    self_harm_severity=0,
                    sexual_severity=0,
                )
            )
settings.upload_directory.mkdir(exist_ok=True)
with Image.new("RGB", (128, 128), (180, 205, 225)) as image:
    image.save(settings.upload_directory / "fixture.png")
engine.dispose()
app = create_app(settings)
