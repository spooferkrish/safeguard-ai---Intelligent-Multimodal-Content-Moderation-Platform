import pytest
from pydantic import ValidationError

from app.integrations.content_safety import Analysis
from app.models.types import Category, Decision
from app.schemas.inputs import Thresholds
from app.services.content_rules import BlockRule, matching_action
from app.services.moderation_policy import PolicySnapshot, evaluate


def test_normalization_and_block_precedence():
    rules = (
        BlockRule(phrase=" BAD\tWORD "),
        BlockRule(phrase="danger", action="blocked"),
    )
    assert matching_action("A ＢＡＤ word", rules) == "review"
    assert matching_action("bad word and DANGER", rules) == "blocked"
    assert matching_action("ordinary text", rules) is None
    with pytest.raises(ValidationError):
        BlockRule(phrase="\x00")


def test_rules_do_not_change_scores_or_weaken_azure_block():
    policy = PolicySnapshot(
        version="rules-v1",
        thresholds={c: Thresholds(review=4, block=6) for c in Category},
        blocklist=(BlockRule(phrase="quoted"),),
    )
    analysis = Analysis("azure_content_safety", {c: 6 for c in Category}, {})
    assert evaluate(analysis, policy, text="quoted")[0] == Decision.BLOCKED
    assert all(score == 6 for score in analysis.severities.values())
    with pytest.raises(ValidationError):
        PolicySnapshot(
            version="v1",
            thresholds=policy.thresholds,
            blocklist=[{"phrase": "BAD"}, {"phrase": "bad"}],
        )
