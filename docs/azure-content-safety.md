# Azure AI Content Safety — Phase 4

Phase 4 provides real text/image moderation through the backend. The frontend retains its labelled sample workspace until API integration is requested.

## Azure resource and private configuration

Create an Azure AI Content Safety resource in an available region. Obtain its endpoint and one subscription key from Azure Portal's Keys and Endpoint page.

Save actual values only in ignored backend/.env or the backend process environment. backend/.env.example contains empty configuration entries and must remain safe to commit. Frontend environment variables must never contain the subscription key.

| Setting                       | Purpose                                                           |
| ----------------------------- | ----------------------------------------------------------------- |
| AZURE_CONTENT_SAFETY_ENDPOINT | HTTPS resource origin with no path, query or embedded credentials |
| AZURE_CONTENT_SAFETY_KEY      | Private subscription key, represented as SecretStr in settings    |
| MODERATION_OPERATOR_USER_ID   | Dedicated local operator ID printed by setup-moderation           |
| UPLOAD_DIRECTORY              | Private file directory; defaults to backend/data/uploads          |

Restart the backend after configuration changes. Health and database readiness remain usable without Azure credentials. Moderation reports azure_not_configured until credentials are present.

Resource setup, supported inputs and API contracts are documented by Microsoft. [Resource overview](https://learn.microsoft.com/en-us/azure/ai-services/content-safety/overview), [input limits](https://learn.microsoft.com/en-us/azure/ai-services/content-safety/region-availability), [text API](https://learn.microsoft.com/en-us/azure/ai-services/content-safety/quickstart-text), [image API](https://learn.microsoft.com/en-us/azure/ai-services/content-safety/quickstart-image)

## Windows setup and migration

From backend/, install requirements and stop the existing backend before backing up and upgrading an existing database. Follow the sqlite3 backup procedure in [the database runbook](database-schema.md).

```powershell
.\.venv\Scripts\python.exe -m pip install -r requirements-dev.txt
.\.venv\Scripts\python.exe -m alembic upgrade head
.\.venv\Scripts\python.exe -m alembic check
.\.venv\Scripts\python.exe -m app.cli setup-moderation
```

Save the printed MODERATION_OPERATOR_USER_ID assignment in backend/.env. Setup creates a dedicated local-moderation account with an unusable password hash and the initial four-category policy. Re-running setup preserves a valid existing active policy.

The explicit setup step creates operational configuration, including one local operator and policy rows. It creates no moderation results. Requests cannot select their owner. All live submissions are assigned to the configured active operator while authentication is deferred.

Start the service locally.

```powershell
.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

Use http://127.0.0.1:8000/docs to submit text or files. These APIs are intended for local development until authentication, authorization and deployment controls are implemented.

## Endpoints and input limits

| Endpoint                               | Behavior                                              |
| -------------------------------------- | ----------------------------------------------------- |
| POST /api/v1/moderation/text           | JSON object with a text field                         |
| POST /api/v1/moderation/image          | Multipart form with exactly one file field named file |
| GET /api/v1/moderation/history         | Existing paginated decision-event history             |
| GET /api/v1/moderation/{submission_id} | Existing redacted submission-detail structure         |

Successful POST requests return 201 and the persisted submission detail. Results identify provider azure_content_safety and expose the four category scores. Decisions include policy version, reason and an exact threshold snapshot. Existing Phase 3 decisions have a null snapshot.

Text must be nonblank, contain no NUL characters, and fit the existing 5,000-code-point limit. Original whitespace is preserved.

Images must decode as PNG or JPEG, be at most 4,000,000 bytes before and after normalization, and have each dimension within 50–7200 pixels. Decoding determines format; the submitted MIME type and filename are ignored as authorities. Animated, corrupt and unsupported images are rejected.

Normalization applies orientation, preserves palette appearance and removes metadata. Private filenames are generated from UUIDs with decoded-format extensions. No upload route serves these files publicly. A process-wide decode slot bounds concurrent image-decoding memory use.

Raw request bodies are bounded before parsing, including chunked transfers. The multipart envelope limit is 4,100,000 bytes, with a separate 4,000,000-byte file limit. Text request bodies are capped at 64,000 bytes. Browser origins on moderation POSTs must match configured allowed origins. Requests without Origin support local API tools.

## Provider and policy behavior

The Azure adapter calls REST API version 2024-09-01, explicitly requesting Hate, Violence, SelfHarm and Sexual with outputType FourSeverityLevels. It accepts only scores 0, 2, 4 and 6 and rejects missing, duplicated or malformed category results.

Pinned httpx2 is the backend HTTP client. Redirect following and transport retries are disabled. Connection/pool timeouts are five seconds, read timeout is twenty seconds, and write timeout is ten seconds. These are per-operation network limits.

The initial version azure-four-level-v1 uses review=4 and block=6 for every category. Any category reaching block wins, otherwise any category reaching review wins, otherwise approve. Thresholds can be integers within the stored 0–7 domain, with review ≤ block. Actual Azure four-level scores remain restricted to the supported set.

A policy publication JSON file contains version and a complete thresholds mapping for hate, violence, self-harm and sexual. Each category contains review and block values.

```json
{
  "version": "custom-v2",
  "thresholds": {
    "hate": { "review": 4, "block": 6 },
    "violence": { "review": 4, "block": 6 },
    "self-harm": { "review": 4, "block": 6 },
    "sexual": { "review": 4, "block": 6 }
  }
}
```

Publish and activate a complete new version atomically, or reactivate an existing complete version.

```powershell
.\.venv\Scripts\python.exe -m app.cli publish-policy policy.json
.\.venv\Scripts\python.exe -m app.cli activate-policy azure-four-level-v1
```

Publication rejects reused version identifiers. Invalid or mixed active versions cause policy_not_configured before Azure is called. Every request retains its captured thresholds even if another version becomes active while analysis is running.

## Transactions, failures and recovery

Validation/configuration checks precede file creation and submission insertion. A short transaction commits processing status before the network request. Azure runs without an open database transaction. A second short transaction commits result, decision, final status and audit together.

A failure rolls back partial results and marks the submission failed with a sanitized audit code. Provider-error responses include the submission ID. If the database remains unavailable, processing state remains for explicit recovery. Each POST starts a new submission; automatic provider retries are disabled.

| Response | Meaning                                                                                                             |
| -------- | ------------------------------------------------------------------------------------------------------------------- |
| 422      | Invalid text/dimensions/form, corrupt image or Azure input rejection                                                |
| 413      | File, normalized image or request body exceeds its limit                                                            |
| 415      | Unsupported or animated image                                                                                       |
| 403      | Browser origin is not allowed                                                                                       |
| 429      | Azure rate limit; a valid numeric Retry-After is propagated with a bounded value                                    |
| 502      | Invalid provider response                                                                                           |
| 503      | Missing configuration/operator/policy, rejected Azure credentials, storage failure or unavailable provider/database |
| 504      | Provider network timeout                                                                                            |
| 500      | Unexpected internal moderation failure                                                                              |

Unrecorded staged files are removed on ordinary submission-creation failure. Files associated with recorded submissions are retained, including failed requests. A process crash between file creation and database insertion can leave an orphan file; cleanup failures are logged without exposing content.

With the backend stopped, recover interrupted requests.

```powershell
.\.venv\Scripts\python.exe -m app.cli recover-moderation
```

Recovery marks processing records failed and writes an interrupted_request audit event. It creates no analysis result or decision.

Application logs contain operational IDs, provider names, timing and safe error codes. Credentials, request bodies, image bytes and raw database exception parameters are excluded from these logs. Raw analysis JSON remains private in SQLite and is excluded from public DTOs.

## Tests and live verification

The ordinary suite uses a separate injected test provider labelled test_mock and mocked HTTP responses for adapter tests. Runtime configuration always uses the Azure adapter.

```powershell
.\.venv\Scripts\python.exe -m pytest
$env:RUN_AZURE_LIVE = '1'
try {
    .\.venv\Scripts\python.exe -m pytest tests/test_azure_live.py -q
} finally {
    Remove-Item Env:RUN_AZURE_LIVE
}
```

The opt-in tests make two real billable Azure requests using harmless text and a neutral image. They migrate temporary SQLite files, verify saved results/decisions, and read them after application shutdown. They use private backend credentials and temporary upload directories.
