"""Run manually: python tests/benchmark_quality.py (temporary data; no Azure)."""

import json
import logging
import math
import statistics
import tempfile
from io import BytesIO
from pathlib import Path
from time import perf_counter

from alembic import command
from alembic.config import Config
from auth_helpers import account, authorize
from fastapi.testclient import TestClient
from PIL import Image
from sqlalchemy import event, insert, text

from app.core.config import BACKEND_ROOT, Settings
from app.database.session import create_database_engine
from app.main import create_app
from app.models import Submission
from app.models.types import Role
from app.services.image_storage import prepare_image


def summary(samples: list[float]) -> dict[str, float]:
    return {
        "p50_ms": round(statistics.median(samples), 3),
        "p95_ms": round(sorted(samples)[math.ceil(0.95 * len(samples)) - 1], 3),
    }


def main() -> None:
    with tempfile.TemporaryDirectory(
        prefix="safeguard-phase8-performance-"
    ) as directory:
        settings = Settings(
            _env_file=None,
            app_env="test",
            jwt_secret="temporary-benchmark-only-signing-secret-64-bytes-minimum",
            database_url=f"sqlite:///{Path(directory).as_posix()}/benchmark.db",
        )
        config = Config(str(BACKEND_ROOT / "alembic.ini"))
        config.attributes["settings"] = settings
        command.upgrade(config, "head")
        engine = create_database_engine(settings)
        owner = account(engine, "benchmark", Role.ADMIN)
        with engine.begin() as connection:
            connection.execute(
                insert(Submission),
                [
                    {
                        "user_id": owner,
                        "content_type": "text",
                        "original_text": "Explicit performance fixture",
                        "status": "review",
                        "fingerprint": f"{i:064x}",
                    }
                    for i in range(5000)
                ],
            )
        query = (
            "SELECT id FROM submissions WHERE user_id=:owner "
            "AND content_type='text' AND fingerprint=:fingerprint "
            "AND id!=0 LIMIT 1"
        )
        params = {"owner": owner, "fingerprint": "f" * 64}
        lookups = {}
        with engine.begin() as connection:
            for indexed in (True, False):
                if not indexed:
                    connection.execute(
                        text("DROP INDEX ix_submissions_owner_fingerprint")
                    )
                plan = [
                    row[3]
                    for row in connection.execute(
                        text(
                            "EXPLAIN QUERY PLAN "
                            + query
                            + (" /* indexed */" if indexed else " /* baseline */")
                        ),
                        params,
                    )
                ]
                samples = []
                for _ in range(100):
                    started = perf_counter()
                    assert connection.execute(text(query), params).first() is None
                    samples.append((perf_counter() - started) * 1000)
                lookups["indexed" if indexed else "baseline"] = {
                    **summary(samples),
                    "plan": plan,
                }
        api = {}
        application = create_app(settings)
        with TestClient(
            application, headers={"Origin": "http://127.0.0.1:3000"}
        ) as client:
            authorize(client, settings, engine, owner, Role.ADMIN)
            logging.disable(logging.CRITICAL)
            query_count = 0

            def count_queries(*args):
                nonlocal query_count
                query_count += 1

            event.listen(
                application.app.state.engine, "before_cursor_execute", count_queries
            )
            for path in (
                "/submissions?limit=20",
                "/reviews?limit=20",
                "/analytics/overview",
            ):
                samples, counts = [], []
                for _ in range(10):
                    before = query_count
                    started = perf_counter()
                    response = client.get("/api/v1" + path)
                    assert response.status_code == 200, response.text
                    samples.append((perf_counter() - started) * 1000)
                    counts.append(query_count - before)
                    if "items" in response.json():
                        assert len(response.json()["items"]) <= 20
                api[path] = {**summary(samples), "max_sql_statements": max(counts)}
        images = {}
        for side in (64, 1024):
            stream = BytesIO()
            with Image.new("RGB", (side, side), color="coral") as source:
                source.save(stream, format="PNG")
            samples = []
            for _ in range(5):
                started = perf_counter()
                assert prepare_image(stream.getvalue()).content
                samples.append((perf_counter() - started) * 1000)
            images[f"{side}x{side}"] = summary(samples)
        engine.dispose()
        print(
            json.dumps(
                {
                    "fixture_rows": 5000,
                    "provider_requests": 0,
                    "duplicate_lookup": lookups,
                    "api": api,
                    "image_normalization": images,
                    "limitations": "Local TestClient timings include Python and SQLite "
                    "overhead; no network, Azure latency, or load-concurrency claim.",
                },
                indent=2,
            )
        )


if __name__ == "__main__":
    main()
