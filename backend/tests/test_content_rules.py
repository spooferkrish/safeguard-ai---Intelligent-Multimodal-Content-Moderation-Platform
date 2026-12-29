import pytest
from pydantic import ValidationError

from app.integrations.content_safety import Analysis
from app.models.types import Category, Decision
from app.schemas.inputs import Thresholds
from app.services.content_rules import (
    BlockRule,
    content_language,
    has_sexual_violence_threat,
    matching_action,
)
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


@pytest.mark.parametrize(
    ("text", "expected"),
    [
        ("I AM\tGONNA rape a fictional person", True),
        ("The report quotes: ‘I’ll sexually assault you.’", True),
        ("I will read the report on sexual assault.", False),
        ("I am gonna buy grapes.", False),
        ("I will not rape anyone.", False),
    ],
)
def test_explicit_threat_wording(text, expected):
    assert has_sexual_violence_threat(text) is expected


@pytest.mark.parametrize(
    ("text", "declared", "expected"),
    [
        ("Hello", "en", "en"),
        ("Hello", "und", "und"),
        ("Hello", "si", "si"),
        ("\u0d85\u0dba", "en", "si"),
        ("\u0b85\u0bae", "en", "ta"),
        ("\u0d85\u0b85", "en", "und"),
        ("\u4f60\u597d", "en", "und"),
    ],
)
def test_conservative_script_routing(text, declared, expected):
    assert content_language(text, declared) == expected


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
