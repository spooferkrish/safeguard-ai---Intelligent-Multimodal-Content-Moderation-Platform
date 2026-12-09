import json
import logging

from app.core.logging import JsonFormatter


def test_formatter_preserves_json_structure_and_utc() -> None:
    record = logging.LogRecord(
        "safeguard", logging.WARNING, __file__, 1, 'A "quoted" message\nnext', (), None
    )
    record.status = 503
    entry = json.loads(JsonFormatter().format(record))
    assert entry["level"] == "WARNING"
    assert entry["message"] == 'A "quoted" message\nnext'
    assert entry["status"] == 503
    assert entry["timestamp"].endswith("+00:00")
