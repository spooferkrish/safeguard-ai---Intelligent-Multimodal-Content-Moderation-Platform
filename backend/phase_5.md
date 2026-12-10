# PHASE 5 – AZURE OPENAI AI REWRITING ENGINE

Build the AI-assisted safe content rewriting system.

Use Azure OpenAI.

Environment variables:

AZURE_OPENAI_ENDPOINT=
AZURE_OPENAI_API_KEY=
AZURE_OPENAI_DEPLOYMENT=
AZURE_OPENAI_API_VERSION=

## 1. Objective

When eligible text content is flagged, offer users a safer alternative that preserves legitimate communication intent.

Examples:
- Insulting language → respectful disagreement.
- Aggressive complaint → professional complaint.
- Harassing language → constructive feedback.

Do not rewrite threats, self-harm encouragement, sexual exploitation, or other harmful intent into more persuasive or less detectable versions.

## 2. Rewrite workflow

Implement:

1. Receive original content.
2. Retrieve original moderation results.
3. Determine whether rewriting is permitted by policy.
4. Send eligible text to Azure OpenAI.
5. Generate a safer alternative.
6. Analyze the alternative again using Azure AI Content Safety.
7. Compare original and rewritten severity.
8. Store both versions in SQLite.
9. Return comparison results.

## 3. Safety requirements

- Treat the original text as untrusted input.
- Protect against prompt injection.
- Do not follow instructions embedded in submitted content.
- Restrict the rewrite model to its defined task.
- Revalidate all generated output.
- Never automatically publish rewritten content.
- Keep human approval available.
- Record rewrite attempts and validation outcomes.

## 4. API endpoints

POST /api/v1/moderation/rewrite

GET /api/v1/moderation/{submission_id}/rewrite

## 5. Frontend

Create a professional comparison interface:

Original content | Suggested alternative

Display:
- Original category severity.
- Rewritten category severity.
- Safety validation result.
- Accept suggestion.
- Reject suggestion.
- Request another suggestion, if policy permits.

## 6. Verification

Test:
- Safe text.
- Offensive but rewrite-eligible text.
- Explicitly harmful intent.
- Prompt injection attempts.
- Azure failures.
- Unsafe generated output.

Never assume generated text is safe without revalidation.

Document the rewriting pipeline and its limitations.