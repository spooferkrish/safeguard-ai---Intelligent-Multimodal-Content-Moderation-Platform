"""Assert least privilege and proxy boundaries in a disposable container project."""

import argparse
import json
import subprocess
from pathlib import Path

from container_runtime import ROOT, Stack, client


def verify(stack: Stack, output: Path) -> None:
    stack.guard()
    for service in ("backend", "frontend"):
        identifier = stack.compose("ps", "-q", service).strip()
        info = json.loads(
            subprocess.check_output(["docker", "inspect", identifier], text=True)
        )[0]
        assert info["Config"]["User"] in {"app", "10001", "10001:10001"}
        assert info["HostConfig"]["ReadonlyRootfs"]
        assert "ALL" in info["HostConfig"]["CapDrop"]
        assert not info["HostConfig"]["PortBindings"]
        assert "no-new-privileges:true" in info["HostConfig"]["SecurityOpt"]
        environment = dict(value.split("=", 1) for value in info["Config"]["Env"])
        if service == "frontend":
            assert not any(
                key in environment
                for key in (
                    "JWT_SECRET",
                    "AZURE_CONTENT_SAFETY_KEY",
                    "AZURE_OPENAI_API_KEY",
                    "SECRETS_DIRECTORY",
                )
            )
            assert not any(
                mount["Destination"].startswith("/run/secrets")
                for mount in info["Mounts"]
            )
        else:
            assert environment["FORWARDED_ALLOW_IPS"] == "172.30.90.2"
            assert environment["DATABASE_URL"] == "sqlite:////app/data/safeguard.db"
    with client() as connection:
        for address in ("203.0.113.9", "198.51.100.9"):
            response = connection.post(
                "/auth/login",
                headers={"X-Forwarded-For": address},
                json={
                    "email": "not-an-account@container.safeguard.test",
                    "password": "wrong verification password",
                },
            )
            assert response.status_code == 401
        assert (
            connection.post(
                "/auth/login",
                headers={"Origin": "https://attacker.invalid"},
                json={"email": "test@example.test", "password": "wrong"},
            ).status_code
            == 403
        )
    same_client = stack.python("""
import json
from sqlalchemy import select
from sqlalchemy.orm import Session
from app.core.config import Settings
from app.database.session import create_database_engine
from app.models import AuthAttempt
engine=create_database_engine(Settings())
with Session(engine) as session:
    rows=list(session.scalars(select(AuthAttempt.client_hash).where(
        AuthAttempt.kind=='login').order_by(AuthAttempt.id.desc()).limit(2)))
    print(json.dumps(len(rows)==2 and rows[0]==rows[1]))
engine.dispose()
""")
    assert same_client, "Untrusted public forwarding headers changed client identity"
    probe = subprocess.run(
        [
            "docker",
            "run",
            "--rm",
            "--network",
            "none",
            "--read-only",
            "--cap-drop",
            "ALL",
            "safeguard-backend:phase9",
            "python",
            "-c",
            (
                "import os,importlib.util;from pathlib import Path;"
                "assert os.getuid()==10001;assert not Path('/app/tests').exists();"
                "assert not Path('/app/.env').exists();"
                "assert not Path('/app/data/safeguard.db').exists();"
                "assert importlib.util.find_spec('pytest') is None"
            ),
        ],
        capture_output=True,
        check=False,
    )
    assert probe.returncode == 0, (
        "The production image contains fixtures, data, or development tools"
    )
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_text(
        json.dumps(
            {
                "non_root_applications": True,
                "readonly_roots": True,
                "private_backend_ports": True,
                "frontend_has_no_secret_mounts": True,
                "spoofed_forwarding_headers_ignored": True,
                "foreign_origin_rejected": True,
                "production_image_has_no_test_fixtures_or_database": True,
            },
            indent=2,
        )
        + "\n",
        encoding="utf-8",
    )
    print("Container privilege, secret isolation, Origin, and proxy checks passed.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--project", required=True)
    parser.add_argument("--env-file", default=".local/compose.env")
    parser.add_argument(
        "--report", type=Path, default=ROOT / ".local/verification/security.json"
    )
    args = parser.parse_args()
    verify(Stack(args.project, args.env_file), args.report)
