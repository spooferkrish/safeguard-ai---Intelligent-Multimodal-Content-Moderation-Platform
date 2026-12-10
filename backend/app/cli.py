"""Explicit local moderation administration. Run recovery with the server stopped."""

import argparse
import json
from pathlib import Path

from sqlalchemy.orm import Session

from app.core.config import Settings
from app.database.session import create_database_engine
from app.repositories import moderation as repository
from app.services.moderation_policy import PolicySnapshot
from app.services.moderation_setup import activate_policy, publish_policy, setup


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest="command", required=True)
    commands.add_parser("setup-moderation")
    publish = commands.add_parser("publish-policy")
    publish.add_argument("file", type=Path)
    activate = commands.add_parser("activate-policy")
    activate.add_argument("version")
    commands.add_parser("recover-moderation")
    args = parser.parse_args()
    engine = create_database_engine(Settings())
    try:
        with Session(engine, expire_on_commit=False) as session:
            if args.command == "setup-moderation":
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
            else:
                with session.begin():
                    ids = repository.interrupted(session)
                    for record_id in ids:
                        repository.fail(session, record_id, "interrupted_request")
                print(f"Recovered {len(ids)} interrupted submissions.")
    finally:
        engine.dispose()


if __name__ == "__main__":
    main()
