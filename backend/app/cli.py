"""Explicit local moderation administration. Run recovery with the server stopped."""

import argparse
import json
import re
import sys
from getpass import getpass
from pathlib import Path
from secrets import token_urlsafe

from pydantic import ValidationError
from sqlalchemy.orm import Session

from app.core.config import BACKEND_ROOT, Settings
from app.database.session import create_database_engine
from app.models import Submission
from app.repositories import moderation as repository
from app.repositories import rewrites
from app.schemas.auth import Registration
from app.services.auth_setup import bootstrap_admin, reset_password
from app.services.moderation import recheck_threat
from app.services.moderation_policy import PolicySnapshot
from app.services.moderation_setup import (
    activate_policy,
    default_policy,
    publish_policy,
    setup,
)
from app.services.rewrites import finish


def prompt_passphrase() -> str:
    while True:
        try:
            password = getpass("New passphrase (15-128 characters): ")
            try:
                # Reuse the account password policy without storing an identity.
                Registration(
                    username="validation-only",
                    email="validation@example.com",
                    password=password,
                )
            except ValidationError:
                print(
                    "Use 15-128 characters, including a non-space character, "
                    "without null characters. Try again.",
                    file=sys.stderr,
                )
                continue
            if password != getpass("Confirm passphrase: "):
                print("Passphrases do not match. Try again.", file=sys.stderr)
                continue
            return password
        except (EOFError, KeyboardInterrupt):
            print("\nPassphrase entry cancelled. No changes made.", file=sys.stderr)
            raise SystemExit(1) from None


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest="command", required=True)
    commands.add_parser("setup-moderation")
    commands.add_parser("init-auth")
    containers = commands.add_parser("init-containers")
    containers.add_argument(
        "--directory", type=Path, default=BACKEND_ROOT.parent / ".local"
    )
    containers.add_argument("--from-native-azure", action="store_true")
    archive = commands.add_parser(
        "backup-storage", help="Stop the backend before backing up database and uploads"
    )
    archive.add_argument("destination", type=Path)
    restoration = commands.add_parser(
        "restore-storage", help="Restore a verified archive into an empty directory"
    )
    restoration.add_argument("archive", type=Path)
    restoration.add_argument("destination", type=Path)
    bootstrap = commands.add_parser("bootstrap-admin")
    bootstrap.add_argument("--username", required=True)
    bootstrap.add_argument("--email", required=True)
    reset = commands.add_parser("reset-password")
    reset.add_argument("--username", required=True)
    publish = commands.add_parser("publish-policy")
    publish.add_argument("file", type=Path)
    activate = commands.add_parser("activate-policy")
    activate.add_argument("version")
    commands.add_parser("recover-moderation")
    commands.add_parser("recover-rewrites")
    recheck = commands.add_parser(
        "recheck-threat", help="Recheck one previously approved text"
    )
    recheck.add_argument("submission_id", type=int)
    evaluation = commands.add_parser("evaluate")
    evaluation.add_argument(
        "--live",
        action="store_true",
        help="Explicitly spend the bounded Content Safety budget",
    )
    evaluation.add_argument("--max-requests", type=int, default=6, choices=range(1, 9))
    evaluation.add_argument(
        "--shields",
        action="store_true",
        help="Include up to two Prompt Shields probes within the same budget",
    )
    evaluation.add_argument(
        "--output",
        type=Path,
        default=BACKEND_ROOT / "data" / "evaluation" / "phase8-smoke.json",
    )
    args = parser.parse_args()
    settings = Settings()
    if args.command == "init-containers":
        from app.services.container_setup import initialize

        initialize(args.directory, settings, from_native_azure=args.from_native_azure)
        print("Private container configuration is ready. Credentials were not printed.")
        return
    if args.command in {"backup-storage", "restore-storage"}:
        from app.services.storage_backup import backup, restore

        if args.command == "backup-storage":
            backup(settings, args.destination)
        else:
            restore(args.archive, args.destination)
        print("Storage operation completed; existing files were not overwritten.")
        return
    if args.command == "evaluate":
        import httpx2

        from app.integrations.azure_content_safety import AzureContentSafety
        from app.services.evaluation import evaluation_report
        from app.services.evaluation_runner import load_cases, smoke_evaluation
        from app.services.moderation_setup import load_policy

        cases = load_cases()
        if not args.live:
            print(json.dumps(evaluation_report(cases, {}, default_policy()), indent=2))
            return
        engine = create_database_engine(settings)
        try:
            with Session(engine) as session:
                policy = load_policy(session)
            with httpx2.Client(
                timeout=20,
                follow_redirects=False,
                transport=httpx2.HTTPTransport(retries=0),
            ) as client:
                report = smoke_evaluation(
                    cases,
                    policy,
                    AzureContentSafety(settings, client),
                    args.output,
                    budget=args.max_requests,
                    shields=args.shields,
                    resource_identity=settings.azure_content_safety_endpoint or "",
                )
            print(
                json.dumps(
                    {
                        "requests_used": report["requests_used"],
                        "report": report["report"],
                    },
                    indent=2,
                )
            )
        finally:
            engine.dispose()
        return
    if args.command == "init-auth":
        if settings.jwt_secret is None:
            path = BACKEND_ROOT / ".env"
            text = path.read_text(encoding="utf-8-sig") if path.exists() else ""
            key = "JWT_SECRET=" + token_urlsafe(48)
            pattern = r"(?m)^[ \t]*JWT_SECRET[ \t]*=[^\r\n]*"
            text = (
                re.sub(pattern, lambda _: key, text)
                if re.search(pattern, text)
                else text.rstrip() + "\n" + key + "\n"
            )
            path.write_text(text, encoding="utf-8")
        print("Private authentication signing configuration is ready.")
        return
    engine = create_database_engine(settings)
    try:
        with Session(engine, expire_on_commit=False) as session:
            if args.command in {"bootstrap-admin", "reset-password"}:
                password = prompt_passphrase()
                try:
                    if args.command == "bootstrap-admin":
                        bootstrap_admin(
                            session,
                            Registration(
                                username=args.username,
                                email=args.email,
                                password=password,
                            ),
                        )
                        print("Administrator created. Sign in through the app.")
                    else:
                        reset_password(session, args.username, password)
                        print("Passphrase reset and existing sessions revoked.")
                except ValidationError:
                    parser.error("Invalid account details. Check username and email.")
            elif args.command == "setup-moderation":
                print(f"MODERATION_OPERATOR_USER_ID={setup(session)}")
            elif args.command == "publish-policy":
                policy = PolicySnapshot.model_validate(
                    json.loads(args.file.read_text(encoding="utf-8"))
                )
                publish_policy(session, policy)
                print("Policy published and activated.")
            elif args.command == "activate-policy":
                activate_policy(session, args.version)
                print("Policy activated.")
            elif args.command == "recover-moderation":
                with session.begin():
                    ids = repository.interrupted(session)
                    for record_id in ids:
                        repository.fail(session, record_id, "interrupted_request")
                print(f"Recovered {len(ids)} interrupted submissions.")
            elif args.command == "recheck-threat":
                decision = recheck_threat(session, args.submission_id)
                print(
                    f"Recorded {decision.value}."
                    if decision
                    else "No decision changed."
                )
            else:
                with session.begin():
                    attempts = rewrites.interrupted(session)
                    for attempt in attempts:
                        submission = session.get(Submission, attempt.submission_id)
                        assert submission is not None
                        evidence = {
                            **(attempt.validation_result or {}),
                            "validation_passed": False,
                            "code": "interrupted_request",
                        }
                        finish(
                            session,
                            attempt.id,
                            None,
                            attempt.rewritten_text,
                            evidence,
                            failed=True,
                        )
                print(f"Recovered {len(attempts)} interrupted rewrites.")
    finally:
        engine.dispose()


if __name__ == "__main__":
    main()
