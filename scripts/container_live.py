"""Bounded real Azure smoke; requires an explicitly disposable production stack."""

import argparse
import hashlib
import json
import time
from io import BytesIO
from pathlib import Path
from uuid import uuid4

from container_runtime import ROOT, Stack, client, login
from PIL import Image


class Budget:
    def __init__(self, path: Path):
        self.path = path
        self.calls = {"content_safety_reserved": 0, "openai_reserved": 0, "steps": []}
        path.parent.mkdir(parents=True, exist_ok=True)
        with path.open("x", encoding="utf-8") as stream:
            json.dump(self.calls, stream)

    def reserve(self, step: str, *, safety: int = 0, openai: int = 0) -> None:
        if (
            self.calls["content_safety_reserved"] + safety > 6
            or self.calls["openai_reserved"] + openai > 1
        ):
            raise ValueError("The approved live Azure budget is exhausted")
        self.calls["content_safety_reserved"] += safety
        self.calls["openai_reserved"] += openai
        self.calls["steps"].append(step)
        self.path.write_text(json.dumps(self.calls, indent=2) + "\n", encoding="utf-8")
        time.sleep(0.3)


def verify(stack: Stack, state_file: Path, ledger: Path, output: Path) -> None:
    stack.guard()
    state = json.loads(state_file.read_text(encoding="utf-8"))
    if state["project"] != stack.project:
        raise ValueError("Verification state belongs to another project")
    budget = Budget(ledger)
    report = {"completed": False, "project": stack.project, "limitations": []}
    try:
        with client() as connection:
            login(connection, state)
            budget.reserve("Sinhala moderation and review", safety=1)
            response = connection.post(
                "/moderation/text", json={"text": "ඔබට සුබ දවසක් වේවා.", "language": "si"}
            )
            assert response.status_code == 201, "Text analysis failed; not retried"
            native = response.json()
            assert native["status"] == "review"
            assert native["results"][0]["provider"] == "azure_content_safety"
            reviewed = connection.post(
                f"/reviews/{native['id']}/decision",
                json={
                    "action": "approve",
                    "comments": "Synthetic workflow check; no language accuracy claim.",
                    "expected_review_action_id": None,
                },
            )
            assert reviewed.status_code == 200
            stream = BytesIO()
            with Image.new("RGB", (80, 80), (70, 140, 160)) as image:
                image.save(stream, format="PNG")
            budget.reserve("Image moderation", safety=1)
            uploaded = connection.post(
                "/moderation/image",
                files={"file": ("synthetic.png", stream.getvalue(), "image/png")},
            )
            assert uploaded.status_code == 201, "Image analysis failed; not retried"
            assert uploaded.json()["results"][0]["provider"] == "azure_content_safety"
            image_url = f"/submissions/{uploaded.json()['id']}/image"
            image_digest = hashlib.sha256(connection.get(image_url).content).hexdigest()
            complaints = (
                (
                    "This delivery service is fucking useless. "
                    "My paid order is missing. "
                    "Please investigate and refund the missing order."
                ),
                (
                    "Your service is idiotic and the delay is fucking ridiculous. "
                    "Please investigate my missing paid order and refund it."
                ),
            )
            source = view = None
            for text in complaints:
                budget.reserve("Fixed legitimate complaint analysis", safety=1)
                response = connection.post(
                    "/moderation/text", json={"text": text, "language": "en"}
                )
                assert response.status_code == 201, (
                    "Source analysis failed; not retried"
                )
                source = response.json()
                view = connection.get(f"/moderation/{source['id']}/rewrite").json()
                if view["eligible"] or view["eligibility_reason"] != "already_safe":
                    break
            assert source is not None and view is not None
            assert view["eligible"], "No eligible source; policy was not weakened"
            assert view["prompt_shields_enabled"], "The verified shield must be enabled"
            budget.reserve(
                "Shield, guarded rewrite, independent revalidation", safety=2, openai=1
            )
            response = connection.post(
                "/moderation/rewrite",
                json={"submission_id": source["id"], "request_key": str(uuid4())},
            )
            assert response.status_code == 200, "Rewrite failed/throttled; not retried"
            result = response.json()
            assert result["latest"]["validation_passed"]
            assert result["latest"]["rewritten_text"] and result["latest"]["model"]
            evidence = stack.python(
                """
import json,sys
from sqlalchemy.orm import Session
from app.core.config import Settings
from app.database.session import create_database_engine
from app.models import AIRewrite
engine=create_database_engine(Settings())
with Session(engine) as session:
    row=session.get(AIRewrite,json.load(sys.stdin))
    keys=('contract_version','shield_status','validation_passed')
    print(json.dumps({k:row.validation_result[k] for k in keys}))
engine.dispose()
""",
                result["latest"]["id"],
            )
            assert evidence == {
                "contract_version": 2,
                "shield_status": "passed",
                "validation_passed": True,
            }
            url = (
                f"/moderation/{source['id']}/rewrite/{result['latest']['id']}/decision"
            )
            assert connection.post(url, json={"action": "accept"}).status_code == 200
            assert (
                connection.get(f"/submissions/{source['id']}").json()["status"]
                == source["status"]
            )
            stack.compose("restart", "backend")
            stack.compose("up", "-d", "--wait", "--wait-timeout", "120")
            stored = connection.get(image_url)
            assert stored.status_code == 200
            assert hashlib.sha256(stored.content).hexdigest() == image_digest
            report.update(
                completed=True,
                provider="azure_content_safety",
                shield_passed=True,
                independently_revalidated=True,
                acceptance_preserved_source=True,
                real_image_upload_persisted=True,
                model=result["latest"]["model"],
            )
    except Exception as error:
        report["limitations"].append(
            str(error) if isinstance(error, AssertionError) else type(error).__name__
        )
        raise
    finally:
        report["budget"] = budget.calls
        output.parent.mkdir(parents=True, exist_ok=True)
        output.write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")
    print("Bounded real Azure container verification passed; no paid retries.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--project", required=True)
    parser.add_argument("--env-file", default=".local/compose.env")
    parser.add_argument(
        "--state", type=Path, default=ROOT / ".local/verification/runtime-state.json"
    )
    parser.add_argument(
        "--ledger", type=Path, default=ROOT / ".local/verification/live-budget.json"
    )
    parser.add_argument(
        "--report", type=Path, default=ROOT / ".local/verification/live.json"
    )
    args = parser.parse_args()
    verify(Stack(args.project, args.env_file), args.state, args.ledger, args.report)
