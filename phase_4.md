# PHASE 4 – AZURE AI CONTENT SAFETY INTEGRATION

Integrate the real Azure AI Content Safety service into SafeGuard AI.

Act as an experienced AI integration engineer.

## 1. Azure configuration

Use secure environment variables:

AZURE_CONTENT_SAFETY_ENDPOINT=
AZURE_CONTENT_SAFETY_KEY=

Never expose credentials to the frontend or commit them to GitHub.

Use the official supported Azure Python SDK or REST API.

## 2. Text moderation

Implement text moderation for four categories:

- Hate
- Violence
- Self-harm
- Sexual

For every submission:
1. Validate the request.
2. Submit text to Azure AI Content Safety.
3. Retrieve severity levels.
4. Store the result in SQLite.
5. Apply moderation policy.
6. Return a structured response.

## 3. Severity-based decisions

Implement configurable policy thresholds.

Initial conceptual policy:

- Low risk: automatic approval.
- Medium risk: human review.
- High risk: automatic blocking.

Important: Verify the actual severity scale returned by the Azure API. The default four-level classification commonly uses 0, 2, 4, and 6. Do not assume every integer severity is returned.

Do not hardcode unsupported severity assumptions.

Make policies configurable.

## 4. Image moderation

Implement image moderation.

Requirements:
- Validate image type.
- Validate image size.
- Validate dimensions.
- Prevent unsafe file uploads.
- Generate safe unique filenames.
- Store files locally.
- Analyze images using Azure Content Safety.
- Store moderation results in SQLite.
- Return category severity information.

Never trust the original filename or uploaded MIME type alone.

## 5. API endpoints

POST /api/v1/moderation/text

POST /api/v1/moderation/image

GET /api/v1/moderation/history

GET /api/v1/moderation/{submission_id}

## 6. Error handling

Handle:
- Invalid API credentials.
- Azure service failures.
- Network timeouts.
- Rate limits.
- Invalid requests.
- Unsupported images.
- Service unavailability.

Do not silently substitute fake AI results.

## 7. Testing

Test real Azure integration where credentials are available.

Use separate mocked providers for automated tests.

Clearly distinguish real results from development mocks.

Verify that moderation results are saved correctly in SQLite.

Document Azure resource setup and configuration.