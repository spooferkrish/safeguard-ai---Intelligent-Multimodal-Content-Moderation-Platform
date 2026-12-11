"""Priority and evidence filtering must happen before queue pagination."""

from datetime import UTC, datetime

from sqlalchemy.orm import Session

from app.models import ModerationResult, ReviewAction, Submission, User
from app.repositories.reviews import queue
from app.schemas.reviews import ReviewFilters


def test_queue_latest_evidence_priority_filters_and_pagination(database):
    with Session(database) as session, session.begin():
        user = User(
            username="reviewer",
            email="reviewer@example.com",
            password_hash="opaque",
            role="moderator",
        )
        session.add(user)
        session.flush()
        items = [
            Submission(
                user_id=user.id,
                content_type="text",
                original_text="Stored evidence",
                status="review",
                created_at=datetime(2026, 12, index + 1, tzinfo=UTC),
            )
            for index in range(4)
        ]
        session.add_all(items)
        session.flush()
        for row, score in [(items[0], 4), (items[1], 6), (items[2], 6), (items[2], 0)]:
            session.add(
                ModerationResult(
                    submission_id=row.id,
                    provider="explicit_test",
                    hate_severity=score,
                    violence_severity=0,
                    self_harm_severity=0,
                    sexual_severity=0,
                )
            )
        session.add(
            ReviewAction(
                submission_id=items[0].id,
                moderator_id=user.id,
                action="escalate",
                comments="Admin needed",
            )
        )
        session.add(
            ReviewAction(
                submission_id=items[3].id,
                moderator_id=user.id,
                action="request_review",
                comments="Another perspective",
            )
        )
        ids = [row.id for row in items]
    with Session(database) as session:
        page = queue(session, ReviewFilters(limit=2))
        assert page.total == 4 and [r.id for r in page.items] == ids[:2]
        assert page.items[0].priority == "urgent"
        assert page.items[0].submitter.username == "reviewer"
        page = queue(session, ReviewFilters(limit=2, offset=2))
        assert [r.id for r in page.items] == [ids[3], ids[2]]
        assert page.items[0].scores is None
        assert page.items[1].scores["hate"] == 0
        assert queue(session, ReviewFilters(category="hate")).total == 2
        assert queue(session, ReviewFilters(priority="high")).total == 2
        assert queue(session, ReviewFilters(stage="escalated")).items[0].id == ids[0]
        assert queue(session, ReviewFilters(sort="newest")).items[0].id == ids[3]
