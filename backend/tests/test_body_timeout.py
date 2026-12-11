import asyncio

from app.api.body_limits import ModerationBodyLimits


def test_slow_body_stops_before_handler():
    messages = []

    async def app(*args):
        raise AssertionError("Handler must not execute")

    async def receive():
        raise TimeoutError

    async def send(message):
        messages.append(message)

    scope = {
        "type": "http",
        "path": "/api/v1/moderation/text",
        "method": "POST",
        "headers": [(b"origin", b"http://test")],
    }
    asyncio.run(ModerationBodyLimits(app, ["http://test"])(scope, receive, send))
    assert messages[0]["status"] == 408
