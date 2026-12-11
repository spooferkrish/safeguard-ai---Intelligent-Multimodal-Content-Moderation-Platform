import io
import tarfile

import pytest
from pydantic import SecretStr
from sqlalchemy.engine import make_url

from app.services.container_setup import initialize
from app.services.storage_backup import backup, restore


def test_container_initialization_preserves_secrets_and_requires_explicit_key_copy(
    settings, tmp_path
):
    settings.azure_content_safety_key = SecretStr("private-test-key")
    initialize(tmp_path, settings, from_native_azure=False)
    jwt = (tmp_path / "secrets/JWT_SECRET").read_text()
    assert len(jwt) >= 32
    assert not (tmp_path / "secrets/AZURE_CONTENT_SAFETY_KEY").read_text()
    initialize(tmp_path, settings, from_native_azure=True)
    assert (tmp_path / "secrets/JWT_SECRET").read_text() == jwt
    assert (
        tmp_path / "secrets/AZURE_CONTENT_SAFETY_KEY"
    ).read_text() == "private-test-key"
    assert "private-test-key" not in (tmp_path / "compose.env").read_text()


def test_backup_restore_preserves_database_and_refuses_overwrite(
    database, settings, tmp_path
):
    settings.upload_directory = tmp_path / "uploads"
    settings.upload_directory.mkdir()
    (settings.upload_directory / "evidence.png").write_bytes(b"image evidence")
    archive = tmp_path / "backup.tar.gz"
    backup(settings, archive)
    restored = tmp_path / "restored"
    restore(archive, restored)
    assert (restored / "uploads/evidence.png").read_bytes() == b"image evidence"
    assert (restored / "safeguard.db").is_file()
    with pytest.raises(ValueError, match="empty destination"):
        restore(archive, restored)
    with pytest.raises(FileExistsError):
        backup(settings, archive)
    assert make_url(settings.database_url).database != str(restored / "safeguard.db")


def test_restore_rejects_traversal_before_writing(tmp_path):
    archive = tmp_path / "unsafe.tar.gz"
    with tarfile.open(archive, "w:gz") as stream:
        for name in ("manifest.json", "safeguard.db", "../escape"):
            entry = tarfile.TarInfo(name)
            entry.size = 2
            stream.addfile(entry, io.BytesIO(b"{}"))
    with pytest.raises(ValueError, match="Unsafe"):
        restore(archive, tmp_path / "destination")
    assert not (tmp_path / "escape").exists()
