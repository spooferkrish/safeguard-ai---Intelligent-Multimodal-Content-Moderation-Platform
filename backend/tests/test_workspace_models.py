"""Persistence contracts exercised against real migrated SQLite files."""

import time
from datetime import UTC, datetime, timedelta, timezone

import pytest
from pydantic import ValidationError
from sqlalchemy import inspect, select, text
from sqlalchemy.exc import IntegrityError, OperationalError
from sqlalchemy.orm import Session

from app.database.session import create_database_engine
from app.models import (
    ModerationPolicy,
    ModerationResult,
    Submission,
    User,
)
from app.schemas.inputs import (
    AuditInput,
    DecisionInput,
    PolicyInput,
    ResultInput,
    ReviewInput,
    RewriteInput,
    SubmissionInput,
    UserInput,
)
from app.services import records
from app.services.records import InvalidOperation


def user_input(**changes):
    return UserInput(
        username="Member",
        email="Member@example.com",
        password_hash="opaque-test-hash",
        **changes,
    )


def seed(session):
    user = records.create_user(session, user_input())
    submission = records.create_submission(
        session,
        SubmissionInput(
            user_id=user.id,
            content_type="text",
            original_text="A message",
            status="review",
        ),
    )
    return user, submission


def test_mutable_crud_and_utc(session):
    user, submission = seed(session)
    assert user.username == "member" and user.email == "member@example.com"
    assert user.created_at.tzinfo is UTC
    earlier = user.updated_at
    updated = records.update_user(
        session,
        user.id,
        UserInput(
            username="Renamed", email="renamed@example.com", password_hash="hash"
        ),
    )
    assert updated.updated_at >= earlier
    records.update_submission(
        session,
        submission.id,
        SubmissionInput(
            user_id=user.id, content_type="image", image_path="images/test.jpg"
        ),
    )
    records.delete_submission(session, submission.id)
    records.delete_user(session, user.id)
    assert session.get(User, user.id) is None


def test_policy_versions_are_unique_and_immutable(session):
    policy = records.create_policy(
        session,
        PolicyInput(
            policy_name="Default",
            policy_version="v1",
            category="hate",
            thresholds={"review": 2, "block": 6},
        ),
    )
    policy_id = policy.id
    assert records.set_policy_active(session, policy_id, True).is_active
    with pytest.raises(IntegrityError):
        records.create_policy(
            session,
            PolicyInput(
                policy_name="Duplicate",
                policy_version="v1",
                category="hate",
                thresholds={"review": 1, "block": 5},
            ),
        )
    records.delete_policy(session, policy_id)
    assert session.get(ModerationPolicy, policy_id) is None


def test_all_append_records_and_relationships(session):
    user, item = seed(session)
    moderator = records.create_user(
        session,
        UserInput(
            username="moderator",
            email="moderator@example.com",
            password_hash="hash",
            role="moderator",
        ),
    )
    for score in (2, 6):
        records.append_result(
            session,
            ResultInput(
                submission_id=item.id,
                hate_severity=score,
                violence_severity=0,
                self_harm_severity=0,
                sexual_severity=0,
                provider="explicit-test-provider",
                raw_result={"private": "payload"},
            ),
        )
    records.append_decision(
        session,
        DecisionInput(
            submission_id=item.id,
            decision="review",
            reason="Context",
            policy_version="v1",
        ),
    )
    records.append_rewrite(
        session,
        RewriteInput(
            submission_id=item.id,
            original_text=item.original_text,
            rewritten_text="Alternative",
        ),
    )
    records.append_review(
        session,
        ReviewInput(submission_id=item.id, moderator_id=moderator.id, action="approve"),
    )
    audit = records.append_audit(
        session,
        AuditInput(
            user_id=None,
            action="test",
            entity_type="submission",
            entity_id=str(item.id),
            metadata={"source": "test"},
        ),
    )
    assert audit.event_metadata == {"source": "test"}
    user_id, item_id = user.id, item.id
    session.expire_all()
    stored = session.get(Submission, item.id)
    assert len(stored.results) == 2
    assert (
        len(stored.decisions) == len(stored.rewrites) == len(stored.review_actions) == 1
    )
    session.rollback()
    with pytest.raises(IntegrityError):
        records.delete_user(session, user_id)
    with pytest.raises(IntegrityError):
        records.delete_submission(session, item_id)


@pytest.mark.parametrize(
    "path",
    [
        "/private/image.jpg",
        "../image.jpg",
        "a/../b.jpg",
        "C:/image.jpg",
        "a\\b.jpg",
        "a//b.jpg",
        "a/./b.jpg",
        "\x00.jpg",
    ],
)
def test_invalid_paths(path):
    with pytest.raises(ValidationError):
        SubmissionInput(user_id=1, content_type="image", image_path=path)


@pytest.mark.parametrize(
    "fields",
    [
        {"content_type": "text", "original_text": "   "},
        {"content_type": "text", "original_text": "x", "image_path": "x.jpg"},
        {"content_type": "image", "original_text": "x", "image_path": "x.jpg"},
        {"content_type": "video", "original_text": "x"},
        {"content_type": "text", "original_text": "x" * 5001},
    ],
)
def test_invalid_content(fields):
    with pytest.raises(ValidationError):
        SubmissionInput(user_id=1, **fields)


@pytest.mark.parametrize("score", [-1, 8, 2.5, True])
def test_invalid_severities(score):
    with pytest.raises(ValidationError):
        ResultInput(
            submission_id=1,
            hate_severity=score,
            violence_severity=0,
            self_harm_severity=0,
            sexual_severity=0,
            provider="test",
        )


def test_unicode_limit_counts_codepoints():
    SubmissionInput(user_id=1, content_type="text", original_text="😀" * 5000)


def test_invalid_policy_thresholds():
    with pytest.raises(ValidationError):
        PolicyInput(
            policy_name="Default",
            policy_version="v1",
            category="hate",
            thresholds={"review": 6, "block": 2},
        )


@pytest.mark.parametrize(
    "change",
    [
        {"username": ""},
        {"username": "has space"},
        {"email": "invalid"},
        {"password_hash": ""},
        {"role": "owner"},
    ],
)
def test_invalid_users(change):
    values = dict(username="test", email="test@example.com", password_hash="hash")
    values.update(change)
    with pytest.raises(ValidationError):
        UserInput(**values)


def test_identity_uniqueness_and_foreign_key(session):
    records.create_user(session, user_input())
    with pytest.raises(IntegrityError):
        records.create_user(session, user_input())
    with pytest.raises(IntegrityError), session.begin():
        session.add(Submission(user_id=9999, content_type="text", original_text="x"))


def test_database_constraints_bypass_schema(session):
    _, item = seed(session)
    with pytest.raises(IntegrityError), session.begin():
        session.add(
            ModerationResult(
                submission_id=item.id,
                provider="test",
                hate_severity=8,
                violence_severity=0,
                self_harm_severity=0,
                sexual_severity=0,
            )
        )
    with pytest.raises(IntegrityError), session.begin():
        session.add(
            Submission(user_id=item.user_id, content_type="text", original_text=None)
        )
    with pytest.raises(IntegrityError), session.begin():
        session.add(
            User(
                username="UPPER",
                email="upper@example.com",
                password_hash="hash",
                role="user",
            )
        )
    with pytest.raises(IntegrityError), session.begin():
        session.execute(text("UPDATE submissions SET status='invalid'"))


def test_failed_multi_record_transaction_rolls_back(session):
    with pytest.raises(IntegrityError), session.begin():
        user = User(username="rolled", email="rolled@example.com", password_hash="hash")
        session.add(user)
        session.flush()
        session.add(Submission(user_id=user.id, content_type="text"))
        session.flush()
    assert session.scalar(select(User).where(User.username == "rolled")) is None


def test_timezone_roundtrip(session):
    instant = datetime(2026, 12, 10, 8, tzinfo=timezone(timedelta(hours=5, minutes=30)))
    with session.begin():
        user = User(
            username="utc",
            email="utc@example.com",
            password_hash="hash",
            created_at=instant,
        )
        session.add(user)
    session.expire(user)
    assert user.created_at == instant.astimezone(UTC)
    assert user.created_at.tzinfo is UTC


def test_inactive_review_actor_rejected(session):
    user, item = seed(session)
    item_id, user_id = item.id, user.id
    with pytest.raises(InvalidOperation):
        records.append_review(
            session,
            ReviewInput(submission_id=item_id, moderator_id=user_id, action="approve"),
        )
    with pytest.raises(InvalidOperation):
        records.append_rewrite(
            session,
            RewriteInput(
                submission_id=item_id, original_text="Unrelated", rewritten_text="New"
            ),
        )


def test_business_data_survives_engine_restart(database, settings):
    with Session(database, expire_on_commit=False) as session:
        _, item = seed(session)
        item_id = item.id
    database.dispose()
    restarted = create_database_engine(settings)
    try:
        with Session(restarted) as session:
            assert session.get(Submission, item_id).original_text == "A message"
    finally:
        restarted.dispose()


def test_concurrent_writer_wait_is_bounded(database):
    with database.connect() as first, database.connect() as second:
        first.execute(
            text(
                "INSERT INTO users "
                "(username,email,password_hash,role,is_active,created_at"
                ",updated_at) VALUES "
                "('lock','lock@example.com','hash','user',1,CURRENT_TIME"
                "STAMP,CURRENT_TIMESTAMP)"
            )
        )
        started = time.monotonic()
        with pytest.raises(OperationalError):
            second.execute(
                text(
                    "INSERT INTO users "
                    "(username,email,password_hash,role,is_active,created_at"
                    ",updated_at) VALUES "
                    "('other','other@example.com','hash','user',1,CURRENT_TI"
                    "MESTAMP,CURRENT_TIMESTAMP)"
                )
            )
        assert 4 <= time.monotonic() - started < 9
        second.rollback()
        first.rollback()


def test_migration_schema_matches_metadata(database):
    assert set(inspect(database).get_table_names()) == {
        "google_identities",
        "oauth_flows",
        "auth_sessions",
        "auth_attempts",
        "alembic_version",
        "users",
        "submissions",
        "moderation_results",
        "moderation_decisions",
        "ai_rewrites",
        "review_actions",
        "audit_logs",
        "moderation_policies",
        "policy_rules",
    }
    assert inspect(database).get_foreign_keys("submissions")
    assert inspect(database).get_indexes("submissions")


def test_original_whitespace_is_preserved(session):
    user = records.create_user(session, user_input())
    original = "  First line\nSecond line  "
    submission = records.create_submission(
        session,
        SubmissionInput(user_id=user.id, content_type="text", original_text=original),
    )
    assert submission.original_text == original


def test_positive_primary_key_enforced(session):
    with pytest.raises(IntegrityError), session.begin():
        session.add(
            User(id=0, username="zero", email="zero@example.com", password_hash="hash")
        )


def test_decision_changes_status_atomically(session, monkeypatch):
    _, item = seed(session)
    item_id = item.id
    decision = DecisionInput(
        submission_id=item_id,
        decision="approved",
        reason="Human context",
        policy_version="v1",
    )

    def failed_add(*args, **kwargs):
        raise RuntimeError("append failed")

    with monkeypatch.context() as context:
        context.setattr(records.records, "add", failed_add)
        with pytest.raises(RuntimeError):
            records.append_decision(session, decision)
    assert session.get(Submission, item_id).status == "review"
    session.rollback()
    records.append_decision(session, decision)
    assert session.get(Submission, item_id).status == "approved"


def test_used_policy_cannot_be_deleted(session):
    _, item = seed(session)
    policy = records.create_policy(
        session,
        PolicyInput(
            policy_name="Default",
            policy_version="v1",
            category="hate",
            thresholds={"review": 2, "block": 6},
        ),
    )
    policy_id = policy.id
    records.append_decision(
        session,
        DecisionInput(
            submission_id=item.id,
            decision="review",
            reason="Context",
            policy_version="v1",
        ),
    )
    with pytest.raises(InvalidOperation):
        records.delete_policy(session, policy_id)


@pytest.mark.parametrize("email", ["a@b..com", ".a@example.com", "a@-bad.com"])
def test_invalid_email_structure(email):
    with pytest.raises(ValidationError):
        UserInput(username="member", email=email, password_hash="hash")
