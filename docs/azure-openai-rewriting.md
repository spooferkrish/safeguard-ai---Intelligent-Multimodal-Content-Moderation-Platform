# Azure OpenAI rewriting

Phase 5 adds `/live/moderation/text` and `/live/submissions/{id}`. Sample routes retain their separate fixture state. Run both native applications using the README commands; no new dependencies or database server are required.

## Resource and deployment setup

Creating an Azure OpenAI resource and creating a model deployment are separate steps. The **deployment name** is a name you choose inside your resource. It can differ from the model name. An Azure Student offer does not identify your deployment or guarantee model availability/quota in a region.

In Azure AI Foundry, open your resource and its **Deployments** page. Create or select a chat deployment that supports structured outputs. GPT-4.1-mini model version `2025-04-14` is documented as supporting this feature. Availability depends on your subscription, region, and quota. Copy the exact deployment name; do not infer it from the model catalogue.

Put these values in **ignored `backend/.env`**, never `.env.example` or frontend configuration:

```dotenv
AZURE_OPENAI_ENDPOINT=https://YOUR-RESOURCE.openai.azure.com
AZURE_OPENAI_API_KEY=YOUR_PRIVATE_RESOURCE_KEY
AZURE_OPENAI_DEPLOYMENT=YOUR_EXACT_DEPLOYMENT_NAME
AZURE_OPENAI_API_VERSION=2024-10-21
```

The API version is separate from the model version. This integration uses the deployment-based Chat Completions endpoint and strict JSON Schema responses. Restart the backend after editing its environment. Unsupported deployment/API combinations fail explicitly; there is no automatic model fallback or deployment creation.

Also configure Azure Content Safety, the local operator, and a complete active moderation policy as described in [the Content Safety runbook](azure-content-safety.md).

The supplied deployment is `safeguard-gpt`, verified as GPT-4.1-mini model version `2025-04-14` using API version `2024-10-21`. Its structured intent assessment passed. Azure reports a quota of 1 request/minute and 1,000 tokens/minute. The previously guessed model-name value `gpt-4.1-mini` was not a deployment name; the legacy deployment-list endpoint did not enumerate this working deployment.

Sources: [Microsoft deployment instructions](https://learn.microsoft.com/en-us/azure/ai-foundry/openai/how-to/create-resource?view=foundry-classic), [structured-output support](https://learn.microsoft.com/en-us/azure/ai-foundry/openai/how-to/structured-outputs?view=foundry-classic).

## Pipeline and policy

The backend retrieves stored original text and Azure evidence. Text must have completed moderation, remain non-blocked under the active policy, contain a hate/violence score of 2 or 4, and have no score of 6 or nonzero sexual/self-harm score. Each new text analysis retains a SHA-256 fingerprint of the analyzed input. The rewrite service requires that fingerprint to match the current original; unsupported, changed, or unverifiable historical results need fresh moderation. All-zero text is already safe and does not receive a rewrite.

One guarded structured OpenAI response assesses intent and returns either a refusal with null candidate text or a permitted rewrite. This user-approved adaptation fits the student deployment?s one-request-per-minute quota. It permits only respectful disagreement, professional complaints, and constructive feedback. Threats, exploitation, self-harm encouragement, discriminatory aims, evasion, injection, other harmful intent, and uncertain cases are refused. An intent refusal prevents further attempts on that submission.

The guarded model receives fixed system instructions and the source inside a JSON data boundary. The parser rejects a refusal that includes candidate text, an allowed intent without a candidate, and malformed or truncated replies. A fixed 512-token completion budget bounds output for the student quota; lengthy inputs may exceed quota or the completion budget and fail explicitly rather than showing partial text. No tools or user-provided conversation instructions are accepted. Each candidate is then independently analyzed by Azure Content Safety. It must be approved by the captured policy, increase no category, and reduce at least one original flagged category. The API withholds candidate text until all checks pass. Submission-detail reads apply the same disclosure rule; legacy suggestions without complete verification evidence are withheld.

Original text and moderation evidence remain intact. Rewrite scores are stored on the attempt rather than appended to the original's moderation results, so analytics continue describing the original. Unsafe/unvalidated candidates may remain in the private SQLite database as evidence but never appear in API responses or browser storage.

An accepted suggestion is a recorded human preference, not authorization to publish or approval of the original. Acceptance rechecks the active policy and current source. Rejection allows another attempt when permitted. Scores and model intent assessments cannot guarantee context or meaning preservation; human review remains necessary.

## API contracts

All routes use the existing `/api/v1` prefix and configured active local operator. They are for local development until authentication/RBAC is implemented. New writes share existing exact-origin checks and a 64 KB JSON body limit.

| Method and route | Request | Response |
| --- | --- | --- |
| `POST /moderation/rewrite` | `submission_id` and UUID `request_key` | Saved comparison view |
| `GET /moderation/{submission_id}/rewrite` | None | Original status/scores, latest attempt, eligibility, configuration presence, attempts remaining |
| `POST /moderation/{submission_id}/rewrite/{rewrite_id}/decision` | `action`: `accept` or `reject` | Updated comparison view |

Clients submit an ID, never replacement original text. Wrong-owner/missing records are unavailable. Only the latest validated attempt accepts a decision. Identical repeated decisions are idempotent; conflicting/stale decisions return 409. Accepted submissions cannot generate another suggestion.

Each submission has at most three reserved provider attempts and one pending attempt. A UUID key is unique per submission: replaying it never makes another paid call. A replay returns the current saved comparison view; a newer attempt may already be displayed. Deterministic policy refusals are audited without consuming a provider attempt. Reserved attempts consume their allowance even if Azure fails. A short write transaction serializes reservations; no database transaction stays open during provider work.

Responses include no raw model/provider payloads, prompts, or credentials. Business refusals may return a saved rejected attempt with HTTP 200; preflight ineligibility returns 422. Provider failure responses carry sanitized codes and the submission ID when an attempt was reserved. Refresh the GET endpoint after uncertain network outcomes. The browser retains an uncertain request's UUID for retry and never retries paid calls automatically.

## Failures and recovery

- `openai_not_configured`: one or more required settings are missing.
- `openai_deployment_not_found`: verify the resource and exact deployment name.
- `openai_credentials_rejected`: verify resource/key pairing.
- `openai_request_rejected`: check model/API and structured-output compatibility.
- `openai_rate_limited`: wait for Azure quota; a safe `Retry-After` is preserved.
- `invalid_openai_response`, timeouts, safety-validation failures: candidate text stays withheld.

HTTP calls use the managed application's bounded client with redirects/retries disabled. A completed workflow exceeding 90 seconds is failed; browser writes have a 100-second deadline. These are synchronous requests, not a background job queue.

After a crash, **stop the backend** before explicit recovery:

```powershell
cd backend
.\.venv\Scripts\python.exe -m app.cli recover-rewrites
```

Recovery marks pending attempts failed and audits them; it never calls Azure. If failure persistence itself is unavailable, the durable pending record remains for recovery. Do not run recovery against active provider requests.

## Migration and verification

Back up `backend/data/safeguard.db` before running `python -m alembic upgrade head`. Revision `20261211_0004` makes candidate text nullable and adds a source-result reference, request key, idempotency uniqueness, and a pending-attempt uniqueness constraint. Existing records remain present. Downgrading with null-candidate attempts is refused to prevent data loss; restore the verified backup to roll back safely.

Automated tests use explicit transport/provider doubles and temporary databases. Browser doubles exist only in the test runner. See [Phase 5 verification](phase-5-verification.md) for executed checks and live-service limits.


Real OpenAI tests are separately opt-in after a working deployment is configured:

```powershell
cd backend
$env:RUN_AZURE_OPENAI_LIVE = "1"
.\.venv\Scripts\python.exe -m pytest tests/test_azure_rewrite_live.py -q
Remove-Item Env:RUN_AZURE_OPENAI_LIVE
```

The single complete rewrite smoke uses paid Azure services and temporary SQLite persistence. Run it at least a minute after other model requests to avoid the student quota. It may skip if Azure judges its fixed input outside the conservative eligibility policy; such a skip is not successful generation evidence.
