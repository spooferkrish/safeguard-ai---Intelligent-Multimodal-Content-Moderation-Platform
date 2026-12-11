"""Exercise offline backup/restore and startup refusal on disposable storage."""

import argparse
import json
import subprocess

from container_runtime import ROOT, SNAPSHOT, Stack


def verify(stack: Stack) -> None:
    stack.guard()
    before = stack.python(SNAPSHOT)
    stack.compose("stop", "backend")
    try:
        archive = "/app/data/backups/phase9-recovery.tar.gz"
        restored = "/app/data/recovery-verification"
        stack.compose(
            "run",
            "--rm",
            "--no-deps",
            "backend",
            "python",
            "-m",
            "app.cli",
            "backup-storage",
            archive,
        )
        stack.compose(
            "run",
            "--rm",
            "--no-deps",
            "backend",
            "python",
            "-m",
            "app.cli",
            "restore-storage",
            archive,
            restored,
        )
        snapshot = stack.compose(
            "run",
            "--rm",
            "--no-deps",
            "backend",
            "python",
            "-c",
            SNAPSHOT.replace("/app/data/safeguard.db", restored + "/safeguard.db"),
        )
        assert json.loads(snapshot.strip().splitlines()[-1]) == before
        stack.compose(
            "run",
            "--rm",
            "--no-deps",
            "backend",
            "python",
            "-c",
            "from pathlib import Path;import hashlib;"
            "digest=lambda p:hashlib.sha256(p.read_bytes()).hexdigest();"
            "source=Path('/app/data/uploads');"
            "target=Path('/app/data/recovery-verification/uploads');"
            "assert {p.name:digest(p) for p in source.iterdir()}=="
            "{p.name:digest(p) for p in target.iterdir()}",
        )
    finally:
        stack.compose("up", "-d", "--wait", "--wait-timeout", "120")
    assert stack.python(SNAPSHOT) == before
    gate = subprocess.run(
        [
            "docker",
            "run",
            "--rm",
            "--network",
            "none",
            "--read-only",
            "--tmpfs",
            "/app/data:uid=10001,gid=10001",
            "--tmpfs",
            "/tmp:rw,mode=1777",
            "--cap-drop",
            "ALL",
            "safeguard-backend:phase9",
        ],
        capture_output=True,
        text=True,
        check=False,
    )
    assert gate.returncode != 0
    assert "Database is not on all head revisions" in gate.stdout + gate.stderr
    (ROOT / ".local/verification/recovery.json").write_text(
        json.dumps(
            {
                "offline_backup_restore": True,
                "restored_tables_and_images_match": True,
                "original_database_unchanged": True,
                "unmigrated_startup_refused": True,
            },
            indent=2,
        )
        + "\n",
        encoding="utf-8",
    )
    print("Offline recovery and unmigrated-schema startup gate passed.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--project", required=True)
    parser.add_argument("--env-file", default=".local/compose.env")
    args = parser.parse_args()
    verify(Stack(args.project, args.env_file))
