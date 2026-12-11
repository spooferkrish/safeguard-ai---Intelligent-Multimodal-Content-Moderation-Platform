"""Bounded PNG/JPEG decoding and private, exclusive local file creation."""

from dataclasses import dataclass
from io import BytesIO
from pathlib import Path
from threading import Semaphore
from uuid import uuid4

from PIL import Image, ImageOps, UnidentifiedImageError

from app.integrations.content_safety import ModerationError

MAX_IMAGE_BYTES = 4_000_000
MAX_IMAGE_PIXELS = 16_000_000
_decode_slot = Semaphore(1)


@dataclass(frozen=True)
class PreparedImage:
    content: bytes
    extension: str


def prepare_image(content: bytes) -> PreparedImage:
    if len(content) > MAX_IMAGE_BYTES:
        raise ModerationError(413, "image_too_large")
    if not content:
        raise ModerationError(422, "empty_image")
    if not _decode_slot.acquire(timeout=1):
        raise ModerationError(503, "image_processor_busy", 1)
    try:
        try:
            with Image.open(BytesIO(content)) as probe:
                if probe.format not in {"PNG", "JPEG"}:
                    raise ModerationError(415, "unsupported_image")
                image_format = probe.format
                if getattr(probe, "is_animated", False):
                    raise ModerationError(415, "animated_image")
                if not all(50 <= dimension <= 7200 for dimension in probe.size):
                    raise ModerationError(422, "invalid_image_dimensions")
                if probe.width * probe.height > MAX_IMAGE_PIXELS:
                    raise ModerationError(413, "image_pixel_limit")
                probe.verify()
            with Image.open(BytesIO(content)) as source:
                source.load()
                normalized = ImageOps.exif_transpose(source)
                try:
                    # Converted pixels retain appearance while metadata is discarded.
                    clean = normalized.convert(
                        "RGB" if image_format == "JPEG" else "RGBA"
                    )
                    try:
                        clean.info.clear()
                        output = BytesIO()
                        clean.save(output, format=image_format, quality=90)
                    finally:
                        clean.close()
                finally:
                    normalized.close()
        except (
            UnidentifiedImageError,
            OSError,
            SyntaxError,
            ValueError,
            Image.DecompressionBombError,
        ):
            raise ModerationError(422, "invalid_image") from None
    finally:
        _decode_slot.release()
    encoded = output.getvalue()
    if len(encoded) > MAX_IMAGE_BYTES:
        raise ModerationError(413, "normalized_image_too_large")
    return PreparedImage(encoded, ".jpg" if image_format == "JPEG" else ".png")


def save_image(directory: Path, image: PreparedImage) -> str:
    directory.mkdir(parents=True, exist_ok=True)
    filename = uuid4().hex + image.extension
    target = directory / filename
    try:
        with target.open("xb") as stream:
            stream.write(image.content)
    except OSError:
        target.unlink(missing_ok=True)
        raise
    return filename


def discard_image(directory: Path, filename: str) -> None:
    target = (directory / filename).resolve()
    if target.parent != directory.resolve():
        raise ValueError("Unsafe stored image path")
    target.unlink(missing_ok=True)
