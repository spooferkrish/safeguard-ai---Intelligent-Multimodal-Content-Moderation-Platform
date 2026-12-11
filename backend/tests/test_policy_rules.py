import pytest

from app.models.types import Category
from app.schemas.inputs import Thresholds
from app.services.content_rules import BlockRule
from app.services.moderation_policy import PolicySnapshot
from app.services.moderation_setup import activate_policy, load_policy, publish_policy


def test_published_rules_follow_immutable_version(session):
    policy = PolicySnapshot(
        version="custom-v1",
        thresholds={c: Thresholds(review=4, block=6) for c in Category},
        blocklist=(BlockRule(phrase="private phrase", action="blocked"),),
    )
    publish_policy(session, policy)
    assert load_policy(session) == policy
    session.rollback()
    with pytest.raises(ValueError, match="immutable"):
        publish_policy(session, policy)
    clean = PolicySnapshot(version="clean-v2", thresholds=policy.thresholds)
    publish_policy(session, clean)
    activate_policy(session, "custom-v1")
    assert load_policy(session).blocklist == policy.blocklist
