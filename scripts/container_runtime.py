"""Verify production containers with synthetic data, never a deployment volume."""

import argparse
import hashlib
import json
import subprocess
from pathlib import Path
from secrets import token_urlsafe

import httpx2

ROOT = Path(__file__).resolve().parents[1]


def verification_project(project: str) -> str:
    if (
        not project.startswith("safeguard-verify-")
        or not project.replace("-", "").isalnum()
    ):
        raise ValueError("Verification requires a safeguard-verify-* project")
    return project


class Stack:
    def __init__(self, project: str, env_file: str):
        self.project = verification_project(project)
        self.prefix = [
            "docker",
            "compose",
            "--env-file",
            env_file,
            "-p",
            project,
            "-f",
            "docker-compose.yml",
            "-f",
            "docker-compose.verify.yml",
        ]

    def compose(self, *arguments: str, data: str | None = None) -> str:
        result = subprocess.run(
            [*self.prefix, *arguments],
            input=data,
            text=True,
            encoding="utf-8",
            capture_output=True,
            cwd=ROOT,
            check=False,
        )
        if result.returncode:
            log = ROOT / ".local/verification/command-error.log"
            log.parent.mkdir(parents=True, exist_ok=True)
            log.write_text(result.stdout + result.stderr, encoding="utf-8")
            raise RuntimeError(
                "Container operation failed; see the private verification log"
            )
        return result.stdout

    def python(self, source: str, payload: object = None) -> object:
        output = self.compose(
            "exec", "-T", "backend", "python", "-c", source, data=json.dumps(payload)
        )
        return json.loads(output.strip().splitlines()[-1])

    def guard(self) -> None:
        container_id = self.compose("ps", "-q", "backend").strip()
        info = json.loads(
            subprocess.check_output(["docker", "inspect", container_id], text=True)
        )[0]
        if any("browser_app" in argument for argument in info["Config"]["Cmd"]):
            raise ValueError(
                "Persistence checks require the production runtime, not fixtures"
            )
        mount = next(
            item for item in info["Mounts"] if item["Destination"] == "/app/data"
        )
        if mount["Type"] != "volume":
            raise ValueError("Verification must not use a host data bind mount")
        volume = json.loads(
            subprocess.check_output(
                ["docker", "volume", "inspect", mount["Name"]], text=True
            )
        )[0]
        labels = volume.get("Labels") or {}
        if (
            labels.get("com.docker.compose.project") != self.project
            or labels.get("io.safeguard.verification") != "true"
        ):
            raise ValueError(
                "Refusing to seed a volume not marked as disposable verification data"
            )


BOOTSTRAP = """
import json,sys
from sqlalchemy.orm import Session
from app.core.config import Settings
from app.database.session import create_database_engine
from app.schemas.auth import Registration
from app.services.auth_setup import bootstrap_admin
engine=create_database_engine(Settings())
with Session(engine) as session:
    bootstrap_admin(session, Registration.model_validate(json.load(sys.stdin)))
engine.dispose()
print(json.dumps({'bootstrapped':True}))
"""

SEED = """
import hashlib,json,sys
from io import BytesIO
from PIL import Image
from sqlalchemy import select
from sqlalchemy.orm import Session
from app.core.config import Settings
from app.database.session import create_database_engine
from app.models import User,Submission,ModerationDecision,ModerationResult,AuditLog
from app.services.image_storage import prepare_image,save_image
from app.services.moderation_setup import load_policy
settings=Settings(); engine=create_database_engine(settings)
payload=json.load(sys.stdin)
with Session(engine) as session, session.begin():
    owner=session.scalar(select(User).where(User.email==payload['email']))
    policy=load_policy(session)
    stream=BytesIO()
    with Image.new('RGB',(80,80),(80,150,160)) as image: image.save(stream,format='PNG')
    prepared=prepare_image(stream.getvalue())
    filename=save_image(settings.upload_directory,prepared)
    ids=[]
    for kind in ('text','image'):
        row=Submission(
            user_id=owner.id, content_type=kind,
            original_text='Explicit offline fixture.' if kind=='text' else None,
            image_path=filename if kind=='image' else None, status='review')
        session.add(row);session.flush();ids.append(row.id)
        session.add(ModerationResult(submission_id=row.id,provider='container_fixture',hate_severity=4,violence_severity=0,self_harm_severity=0,sexual_severity=0))
        session.add(ModerationDecision(
            submission_id=row.id, decision='review',
            reason='Explicit offline fixture; no Azure analysis',
            policy_version=policy.version,
            policy_snapshot=policy.model_dump(mode='json')))
        session.add(AuditLog(user_id=owner.id,action='verification.fixture_created',entity_type='submission',entity_id=str(row.id),event_metadata={}))
engine.dispose()
print(json.dumps({'text_id':ids[0],'image_id':ids[1],'image_sha256':hashlib.sha256(prepared.content).hexdigest()}))
"""

SNAPSHOT = """
import hashlib,json,sqlite3
from contextlib import closing
uri='file:/app/data/safeguard.db?mode=ro'
with closing(sqlite3.connect(uri,uri=True)) as connection:
    assert connection.execute('PRAGMA integrity_check').fetchone()[0]=='ok'
    assert not connection.execute('PRAGMA foreign_key_check').fetchall()
    query="SELECT name FROM sqlite_master WHERE type='table' "
    query+="AND name NOT LIKE 'sqlite_%' ORDER BY name"
    tables=[r[0] for r in connection.execute(query)]
    result={}
    for table in tables:
        assert table.replace('_','').isalnum()
        rows=connection.execute('SELECT * FROM '+table+' ORDER BY rowid').fetchall()
        result[table]={'rows':len(rows),'sha256':hashlib.sha256(repr(rows).encode()).hexdigest()}
print(json.dumps(result))
"""


def client() -> httpx2.Client:
    # Only this isolated localhost verification client accepts the local test CA.
    return httpx2.Client(
        base_url="https://localhost/api/v1",
        verify=False,
        timeout=100,
        headers={"Origin": "https://localhost"},
        follow_redirects=False,
    )


def login(connection: httpx2.Client, state: dict) -> None:
    response = connection.post(
        "/auth/login", json={"email": state["email"], "password": state["password"]}
    )
    assert response.status_code == 200, "Container sign-in failed"
    cookie = response.headers["set-cookie"].lower()
    assert "secure" in cookie and "httponly" in cookie and "samesite=lax" in cookie
    assert connection.get("/auth/me").json()["role"] == "admin"


def initialize(stack: Stack, state_file: Path) -> dict:
    stack.guard()
    state = {
        "username": "verification-admin",
        "email": "admin@container.safeguard.test",
        "password": token_urlsafe(32),
        "project": stack.project,
    }
    state_file.parent.mkdir(parents=True, exist_ok=True)
    with state_file.open("x", encoding="utf-8") as stream:
        json.dump(state, stream)
    stack.python(
        BOOTSTRAP, {key: state[key] for key in ("username", "email", "password")}
    )
    return state


def verify(stack: Stack, state_file: Path, report_file: Path) -> None:
    state = initialize(stack, state_file)
    evidence = stack.python(SEED, state)
    with client() as connection:
        login(connection, state)
        assert connection.get("/ready").status_code == 200
        image_url = f"/submissions/{evidence['image_id']}/image"
        assert (
            hashlib.sha256(connection.get(image_url).content).hexdigest()
            == evidence["image_sha256"]
        )
        reviewed = connection.post(
            f"/reviews/{evidence['text_id']}/decision",
            json={
                "action": "approve",
                "comments": "Synthetic container verification",
                "expected_review_action_id": None,
                "feedback": ["false_positive"],
            },
        )
        assert reviewed.status_code == 200
        assert reviewed.json()["status"] == "approved"
        assert reviewed.json()["decisions"][0]["decision"] == "review"
        assert connection.get("/analytics/overview").json()["total"] == 2
        assert connection.get("/admin/audit-logs").json()["total"] >= 3
        html = connection.get("https://localhost/live/admin/analytics")
        assert html.status_code == 200 and "Moderation dashboard" in html.text
        assert (
            connection.post(
                "/auth/logout", headers={"Origin": "https://attacker.invalid"}
            ).status_code
            == 403
        )
        with client() as other:
            response = other.post(
                "/auth/register",
                json={
                    "username": "verification-member",
                    "email": "member@container.safeguard.test",
                    "password": token_urlsafe(32),
                },
            )
            assert response.status_code == 201
            assert other.get("/admin/users").status_code == 403
            assert other.get(image_url).status_code == 404
        before = stack.python(SNAPSHOT)
        for operation in ("restart", "recreate", "rebuild"):
            if operation == "restart":
                stack.compose("stop")
            elif operation == "rebuild":
                stack.compose("stop")
                stack.compose("build", "backend", "frontend")
            arguments = ["up", "-d", "--wait", "--wait-timeout", "120"]
            if operation != "restart":
                arguments.append("--force-recreate")
            stack.compose(*arguments)
            assert connection.get("/auth/me").status_code == 200, (
                "Session/JWT did not survive recreation"
            )
            assert (
                hashlib.sha256(connection.get(image_url).content).hexdigest()
                == evidence["image_sha256"]
            )
            assert stack.python(SNAPSHOT) == before, (
                f"Stored evidence changed after {operation}"
            )
    report_file.parent.mkdir(parents=True, exist_ok=True)
    report_file.write_text(
        json.dumps(
            {
                "project": stack.project,
                "https_authentication": True,
                "secure_cookie": True,
                "internal_ssr": True,
                "authorization_and_origin": True,
                "reviews_analytics_audits": True,
                "database_and_image_persistence": ["restart", "recreate", "rebuild"],
                "provider_calls": 0,
                "fixture_provider": "container_fixture",
                "database_snapshot": before,
            },
            indent=2,
        )
        + "\n",
        encoding="utf-8",
    )
    print("Production container authentication, persistence, and image checks passed.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--project", required=True)
    parser.add_argument("--env-file", default=".local/compose.env")
    parser.add_argument(
        "--state", type=Path, default=ROOT / ".local/verification/runtime-state.json"
    )
    parser.add_argument(
        "--report", type=Path, default=ROOT / ".local/verification/runtime.json"
    )
    arguments = parser.parse_args()
    verify(
        Stack(arguments.project, arguments.env_file), arguments.state, arguments.report
    )
