"""Real Azure adapter tested with explicit mocked HTTP responses."""

import base64

import httpx2
import pytest
from pydantic import SecretStr, ValidationError

from app.core.config import Settings
from app.integrations.azure_content_safety import AzureContentSafety
from app.integrations.content_safety import AZURE_CATEGORIES, Analysis, ModerationError
from app.models import ModerationPolicy
from app.models.types import Category, Decision
from app.services.moderation_policy import PolicySnapshot, evaluate
from app.services.moderation_setup import (
    DEFAULT_VERSION,
    activate_policy,
    default_policy,
    load_policy,
    publish_policy,
    setup,
)


def response_body(score=0):
    return {
        "categoriesAnalysis": [
            {"category": name, "severity": score} for name in AZURE_CATEGORIES
        ]
    }


def adapter(handler):
    settings = Settings(
        _env_file=None,
        azure_content_safety_endpoint="https://test.cognitiveservices.azure.com",
        azure_content_safety_key=SecretStr("test-key"),
    )
    client = httpx2.Client(transport=httpx2.MockTransport(handler))
    return AzureContentSafety(settings, client)


def test_request_shape():
    requests = []

    def handle(request):
        requests.append(request)
        return httpx2.Response(200, json=response_body(2))

    provider = adapter(handle)
    try:
        assert provider.analyze_text("Original").severities[Category.HATE] == 2
        provider.analyze_image(b"image")
        import json

        assert json.loads(requests[0].content)["outputType"] == "EightSeverityLevels"
        body = json.loads(requests[1].content)
        assert body["outputType"] == "FourSeverityLevels"
        assert set(body["categories"]) == set(AZURE_CATEGORIES)
        assert base64.b64decode(body["image"]["content"]) == b"image"
        assert requests[0].url.params["api-version"] == "2024-09-01"
        assert requests[0].headers["Ocp-Apim-Subscription-Key"] == "test-key"
    finally:
        provider.client.close()


@pytest.mark.parametrize(
    "body",
    [
        {},
        [],
        {"categoriesAnalysis": []},
        {"categoriesAnalysis": [{"category": "Hate", "severity": 0}] * 4},
        response_body(True),
        response_body(8),
        {"categoriesAnalysis": [{"category": "Unknown", "severity": 0}] * 4},
    ],
)
def test_invalid_provider_response(body):
    provider = adapter(lambda request: httpx2.Response(200, json=body))
    try:
        with pytest.raises(ModerationError) as exc:
            provider.analyze_text("x")
        assert exc.value.status == 502
    finally:
        provider.client.close()


def test_odd_severity_is_valid_for_text_only():
    provider = adapter(lambda _: httpx2.Response(200, json=response_body(1)))
    try:
        assert provider.analyze_text("Example").severities[Category.VIOLENCE] == 1
        with pytest.raises(ModerationError, match="invalid_provider_response"):
            provider.analyze_image(b"image")
    finally:
        provider.client.close()


@pytest.mark.parametrize(
    "status,expected",
    [(401, 503), (403, 503), (429, 429), (400, 422), (500, 503), (302, 503)],
)
def test_upstream_error_mapping(status, expected):
    provider = adapter(
        lambda request: httpx2.Response(
            status, text="private provider error", headers={"Retry-After": "15"}
        )
    )
    try:
        with pytest.raises(ModerationError) as exc:
            provider.analyze_text("x")
        assert exc.value.status == expected
        assert "private" not in str(exc.value)
        if status == 429:
            assert exc.value.retry_after == 15
    finally:
        provider.client.close()


@pytest.mark.parametrize(
    "exception,expected", [(httpx2.ReadTimeout, 504), (httpx2.ConnectError, 503)]
)
def test_network_failures(exception, expected):
    def handle(request):
        raise exception("private endpoint")

    provider = adapter(handle)
    try:
        with pytest.raises(ModerationError) as exc:
            provider.analyze_text("x")
        assert exc.value.status == expected
    finally:
        provider.client.close()


def test_missing_credentials():
    with httpx2.Client() as client:
        provider = AzureContentSafety(Settings(_env_file=None), client)
        with pytest.raises(ModerationError) as exc:
            provider.check_available()
        assert exc.value.code == "azure_not_configured"


@pytest.mark.parametrize(
    "url",
    [
        "http://example.com",
        "https://a.com/path",
        "https://user:secret@a.com",
        "https://a.com/?key=x",
    ],
)
def test_invalid_endpoints(url):
    with pytest.raises(ValidationError):
        Settings(_env_file=None, azure_content_safety_endpoint=url)


def policy(version="v1", review=4, block=6):
    return PolicySnapshot(
        version=version,
        thresholds={
            category: {"review": review, "block": block} for category in Category
        },
    )


@pytest.mark.parametrize("category", list(Category))
@pytest.mark.parametrize(
    "score,expected",
    [
        (0, Decision.APPROVED),
        (1, Decision.APPROVED),
        (2, Decision.APPROVED),
        (3, Decision.REVIEW),
        (4, Decision.BLOCKED),
        (5, Decision.BLOCKED),
        (6, Decision.BLOCKED),
        (7, Decision.BLOCKED),
    ],
)
def test_thresholds(category, score, expected):
    scores = dict.fromkeys(Category, 0)
    scores[category] = score
    assert (
        evaluate(Analysis("test_mock", scores, {}), default_policy()).decision
        == expected
    )


def test_block_has_precedence():
    scores = dict.fromkeys(Category, 0)
    scores[Category.HATE] = 3
    scores[Category.VIOLENCE] = 4
    assert (
        evaluate(Analysis("test_mock", scores, {}), default_policy()).decision
        == Decision.BLOCKED
    )


def test_setup_and_policy_publication(session):
    actor = setup(session)
    assert setup(session) == actor
    snapshot = load_policy(session)
    assert snapshot == default_policy()
    session.rollback()
    publish_policy(session, policy("v2", 2, 6))
    assert load_policy(session).version == "v2"
    session.rollback()
    with pytest.raises(ValueError):
        publish_policy(session, policy("v2"))
    activate_policy(session, DEFAULT_VERSION)
    assert load_policy(session) == default_policy()


def test_incomplete_and_ambiguous_policies(session):
    with pytest.raises(ModerationError):
        load_policy(session)
    session.rollback()
    setup(session)
    with session.begin():
        session.add(
            ModerationPolicy(
                policy_name="Other",
                policy_version="other",
                category="hate",
                thresholds={"review": 4, "block": 6},
                is_active=True,
            )
        )
    with pytest.raises(ModerationError):
        load_policy(session)


def test_policy_rejects_missing_categories_and_reversed_thresholds():
    with pytest.raises(ValidationError):
        PolicySnapshot(version="v1", thresholds={})
    with pytest.raises(ValidationError):
        policy(review=6, block=4)
