"""Bound raw moderation requests before multipart parsing can spool upload files."""

from starlette.responses import JSONResponse
from starlette.types import ASGIApp, Message, Receive, Scope, Send


class ModerationBodyLimits:
    def __init__(self, app: ASGIApp, allowed_origins: list[str]):
        self.app = app
        self.allowed_origins = set(allowed_origins)

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        path = scope.get("path", "")
        if (
            scope["type"] != "http"
            or scope.get("method") != "POST"
            or path not in {"/api/v1/moderation/text", "/api/v1/moderation/image"}
        ):
            await self.app(scope, receive, send)
            return
        headers = dict(scope.get("headers", []))
        origin = headers.get(b"origin")
        if origin is not None and origin.decode("latin-1") not in self.allowed_origins:
            await JSONResponse({"detail": "origin_not_allowed"}, status_code=403)(
                scope, receive, send
            )
            return
        limit = 4_100_000 if path.endswith("/image") else 64_000
        length = headers.get(b"content-length")
        if length is not None:
            try:
                count = int(length)
            except ValueError:
                count = -1
            if count < 0:
                await JSONResponse(
                    {"detail": "invalid_content_length"}, status_code=400
                )(scope, receive, send)
                return
            if count > limit:
                await JSONResponse({"detail": "request_too_large"}, status_code=413)(
                    scope, receive, send
                )
                return
        body = bytearray()
        while True:
            message = await receive()
            if message["type"] == "http.disconnect":
                return
            chunk = message.get("body", b"")
            if len(body) + len(chunk) > limit:
                await JSONResponse({"detail": "request_too_large"}, status_code=413)(
                    scope, receive, send
                )
                return
            body.extend(chunk)
            if not message.get("more_body", False):
                break
        replayed = False

        async def limited_receive() -> Message:
            nonlocal replayed
            if not replayed:
                replayed = True
                return {"type": "http.request", "body": bytes(body), "more_body": False}
            return await receive()

        await self.app(scope, limited_receive, send)
