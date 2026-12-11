"""Offline database/upload archives; restore only into a new empty directory."""

import hashlib
import json
import shutil
import sqlite3
import tarfile
import tempfile
from contextlib import closing
from pathlib import Path

from sqlalchemy.engine import make_url

from app.core.config import Settings


def checksum(path: Path) -> str:
    with path.open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest()


def backup(settings: Settings, destination: Path) -> None:
    database = Path(str(make_url(settings.database_url).database))
    if not database.is_file():
        raise ValueError("An existing database is required")
    with tempfile.TemporaryDirectory(prefix="safeguard-backup-") as temporary:
        staging = Path(temporary)
        snapshot = staging / "safeguard.db"
        with (
            closing(
                sqlite3.connect(database.as_uri() + "?mode=ro", uri=True)
            ) as source,
            closing(sqlite3.connect(snapshot)) as target,
        ):
            source.backup(target)
            if target.execute("PRAGMA integrity_check").fetchone()[0] != "ok":
                raise ValueError("Database integrity verification failed")
            references = {
                row[0]
                for row in target.execute(
                    "SELECT image_path FROM submissions WHERE image_path IS NOT NULL"
                )
            }
        files = {"safeguard.db": snapshot}
        if settings.upload_directory.exists():
            for path in settings.upload_directory.iterdir():
                if not path.is_file() or path.is_symlink():
                    raise ValueError("Upload storage must contain regular files only")
                files["uploads/" + path.name] = path
        if any(
            not isinstance(name, str)
            or Path(name).name != name
            or "uploads/" + name not in files
            for name in references
        ):
            raise ValueError("Referenced image evidence is missing or invalid")
        manifest = staging / "manifest.json"
        manifest.write_text(
            json.dumps(
                {name: checksum(path) for name, path in files.items()}, sort_keys=True
            ),
            encoding="utf-8",
        )
        destination.parent.mkdir(parents=True, exist_ok=True)
        with (
            destination.open("xb") as output,
            tarfile.open(fileobj=output, mode="w:gz") as archive,
        ):
            for name, path in {**files, "manifest.json": manifest}.items():
                archive.add(path, arcname=name, recursive=False)


def restore(archive_path: Path, destination: Path) -> None:
    if destination.exists() and (
        not destination.is_dir() or any(destination.iterdir())
    ):
        raise ValueError(
            "Restore requires an empty destination; existing data is never overwritten"
        )
    with tempfile.TemporaryDirectory(prefix="safeguard-restore-") as temporary:
        staging = Path(temporary)
        with tarfile.open(archive_path, "r:gz") as archive:
            members = archive.getmembers()
            names = {member.name for member in members}
            if (
                len(names) != len(members)
                or not {"manifest.json", "safeguard.db"} <= names
            ):
                raise ValueError("Invalid backup contents")
            for member in members:
                if not member.isfile() or not (
                    member.name in {"manifest.json", "safeguard.db"}
                    or (
                        member.name.startswith("uploads/")
                        and len(Path(member.name).parts) == 2
                        and ".." not in Path(member.name).parts
                        and "\\" not in member.name
                    )
                ):
                    raise ValueError("Unsafe archive member")
            archive.extractall(staging, filter="data")
        manifest = json.loads((staging / "manifest.json").read_text(encoding="utf-8"))
        if not isinstance(manifest, dict) or set(manifest) != names - {"manifest.json"}:
            raise ValueError("Invalid backup manifest")
        if any(checksum(staging / name) != digest for name, digest in manifest.items()):
            raise ValueError("Backup checksum verification failed")
        with closing(
            sqlite3.connect((staging / "safeguard.db").as_uri() + "?mode=ro", uri=True)
        ) as connection:
            if (
                connection.execute("PRAGMA integrity_check").fetchone()[0] != "ok"
                or connection.execute("PRAGMA foreign_key_check").fetchall()
            ):
                raise ValueError("Backup database integrity verification failed")
        destination.mkdir(parents=True, exist_ok=True)
        for name in manifest:
            target = destination / name
            target.parent.mkdir(parents=True, exist_ok=True)
            shutil.copy2(staging / name, target)
