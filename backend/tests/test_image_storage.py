"""Real image bytes exercise validation and private storage behavior."""

from io import BytesIO
from pathlib import Path
from unittest.mock import patch

import pytest
from PIL import Image
from PIL.PngImagePlugin import PngInfo

from app.integrations.content_safety import ModerationError
from app.services.image_storage import (
    MAX_IMAGE_BYTES,
    discard_image,
    prepare_image,
    save_image,
)


def image_bytes(size=(64, 64), mode="RGB", format="PNG"):
    stream = BytesIO()
    with Image.new(mode, size, color=1) as image:
        metadata = PngInfo()
        metadata.add_text("private", "should disappear")
        kwargs = {"pnginfo": metadata} if format == "PNG" else {}
        image.save(stream, format=format, **kwargs)
    return stream.getvalue()


@pytest.mark.parametrize("format", ["PNG", "JPEG"])
def test_supported_image_normalization(format):
    prepared = prepare_image(image_bytes(format=format))
    with Image.open(BytesIO(prepared.content)) as result:
        assert result.size == (64, 64)
        assert result.format == format
        assert "private" not in result.info
    assert prepared.extension == (".png" if format == "PNG" else ".jpg")


def test_palette_pixels_survive_normalization():
    with Image.new("P", (64, 64)) as source:
        source.putpalette([255, 0, 0] + [0, 0, 0] * 255)
        stream = BytesIO()
        source.save(stream, format="PNG")
    prepared = prepare_image(stream.getvalue())
    with Image.open(BytesIO(prepared.content)) as result:
        assert result.convert("RGB").getpixel((0, 0)) == (255, 0, 0)


@pytest.mark.parametrize("size", [(49, 50), (50, 49), (7201, 50)])
def test_invalid_dimensions(size):
    with pytest.raises(ModerationError) as exc:
        prepare_image(image_bytes(size=size))
    assert exc.value.code == "invalid_image_dimensions"


def test_dimension_boundary():
    prepare_image(image_bytes(size=(50, 50)))
    prepare_image(image_bytes(size=(7200, 50)))


@pytest.mark.parametrize("data", [b"", b"not an image", b"<svg/>", image_bytes()[:50]])
def test_invalid_content(data):
    with pytest.raises(ModerationError):
        prepare_image(data)


def test_oversized_input():
    with pytest.raises(ModerationError) as exc:
        prepare_image(b"x" * (MAX_IMAGE_BYTES + 1))
    assert exc.value.status == 413


def test_total_pixel_budget_rejects_before_decode():
    content = image_bytes(size=(4001, 4000))
    with patch("PIL.Image.Image.load", side_effect=AssertionError("Must not decode")):
        with pytest.raises(ModerationError, match="image_pixel_limit"):
            prepare_image(content)


def test_decode_slot_is_bounded():
    with patch("app.services.image_storage._decode_slot") as slot:
        slot.acquire.return_value = False
        with pytest.raises(ModerationError, match="image_processor_busy"):
            prepare_image(b"nonempty")
        slot.acquire.assert_called_once_with(timeout=1)
        slot.release.assert_not_called()


def test_unsupported_format():
    with pytest.raises(ModerationError) as exc:
        prepare_image(image_bytes(format="GIF"))
    assert exc.value.status == 415


def test_animated_png():
    stream = BytesIO()
    with (
        Image.new("RGB", (64, 64), "red") as first,
        Image.new("RGB", (64, 64), "blue") as second,
    ):
        first.save(
            stream,
            format="PNG",
            save_all=True,
            append_images=[second],
            duration=100,
            loop=0,
        )
    with pytest.raises(ModerationError) as exc:
        prepare_image(stream.getvalue())
    assert exc.value.code == "animated_image"


def test_decompression_bomb_rejected():
    with patch("PIL.Image.open", side_effect=Image.DecompressionBombError):
        with pytest.raises(ModerationError):
            prepare_image(b"image")


def test_encoded_size_limit():

    class Oversized(BytesIO):
        def getvalue(self):
            return b"x" * (MAX_IMAGE_BYTES + 1)

    # The source must remain readable while the encoded output exceeds the limit.
    content = image_bytes()
    with patch(
        "app.services.image_storage.BytesIO",
        side_effect=lambda *args: BytesIO(*args) if args else Oversized(),
    ):
        with pytest.raises(ModerationError) as exc:
            prepare_image(content)
    assert exc.value.status == 413


def test_safe_unique_private_filenames(tmp_path):
    prepared = prepare_image(image_bytes())
    one = save_image(tmp_path, prepared)
    two = save_image(tmp_path, prepared)
    assert one != two and len(Path(one).stem) == 32
    assert (tmp_path / one).read_bytes() == prepared.content
    discard_image(tmp_path, one)
    assert not (tmp_path / one).exists()
    with pytest.raises(ValueError):
        discard_image(tmp_path, "../outside.png")
