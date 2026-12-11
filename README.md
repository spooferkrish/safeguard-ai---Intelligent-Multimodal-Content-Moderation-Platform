# SafeGuard AI

Intelligent Multimodal Content Moderation Platform.

Phase 8 adds versioned custom phrase rules, conservative multilingual/context review, owner-scoped duplicate detection, structured reviewer feedback, Prompt Shields before rewriting, durable usage limits, and a bounded evaluation framework. Sinhala and Tamil text require human review. See the [safeguards and evaluation runbook](docs/phase-8-safeguards.md) and [executed verification and limitations](docs/phase-8-verification.md). The real database is migrated; restart/rebuild the application to load the new code and private shield setting. Browser verification completed on 2026-12-12: all 70 Edge tests passed, with screenshots reviewed at desktop, tablet, and mobile sizes.

Phase 7 completes human review with priority queues, escalation, additional review, per-submission audit history, and a live administrator dashboard backed by real aggregates. See [human moderation workflows and API contracts](docs/human-moderation.md).

Phase 6 adds real registration, cookie-based JWT sessions, Argon2id passwords, and backend-enforced user/moderator/admin permissions. The private `/live` workspace now includes image uploads, personal history, reviews, profiles, and administrator tools. See [authentication setup and permissions](docs/authentication.md).

Phase 5 adds a dedicated [live text workspace](http://127.0.0.1:3000/live/moderation/text), Azure OpenAI rewriting, independent safety validation, and persisted accept/reject decisions. See [OpenAI deployment setup and rewriting](docs/azure-openai-rewriting.md). The verified private deployment is `safeguard-gpt` (GPT-4.1-mini). Its limited student quota requires bounded model requests; see the setup guide for current verification and limits.

Phase 4 adds real Azure AI Content Safety text/image moderation, versioned policy evaluation, private image storage and atomic result persistence. See [Azure configuration and API usage](docs/azure-content-safety.md) and [Phase 4 verification](docs/phase-4-verification.md).

Phase 3 adds eight persistent business tables, typed read APIs, repositories/services and migrations. Phase 3 migrations create empty business tables, and Phase 4 setup adds the operator/policies. See [database schema and migration instructions](docs/database-schema.md) and [Phase 3 verification](docs/phase-3-verification.md).

Phase 2 provides the complete responsive frontend preview: landing and account forms, moderation preparation, sample results and rewrites, review queue, history, analytics, users, policies and settings. The native Windows Phase 1 backend, persistent SQLite and migration baseline are extended by Phase 3.

The sample workspace remains clearly labelled and public. `/live` requires a real account and connects to stored moderation records. Email recovery, MFA, and public deployment remain outside this phase.

## Prerequisites

- Windows 11, Git, and two terminal windows.
- Node.js 22.19 or newer in a supported Node release line; npm.
- CPython 3.12 with virtual environment support.
- Microsoft Edge for the Playwright browser tests.

Verified runtime versions and check results are recorded in [implementation status](IMPLEMENTATION_STATUS.md).

## Install and run

Run the following from the repository root unless a command changes directories. Frontend and backend run independently. No Docker or database server is needed. Azure moderation additionally needs a configured Azure AI Content Safety resource.

### Backend terminal

The command below uses the per-user CPython installation verified on this machine. If Python is installed elsewhere, substitute its full executable path or use a working Python 3.12 launcher.

```powershell
cd backend
& "$env:LOCALAPPDATA\Programs\Python\Python312\python.exe" -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements-dev.txt
if (-not (Test-Path -LiteralPath .env)) {
    Copy-Item -LiteralPath .env.example -Destination .env
}
.\.venv\Scripts\python.exe -m alembic upgrade head
.\.venv\Scripts\python.exe -m app.cli init-auth
.\.venv\Scripts\python.exe -m app.cli bootstrap-admin --username your-admin --email you@example.com
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000 --no-proxy-headers
```

Activation is optional: these commands invoke the virtual environment directly. For a runtime-only installation, install `requirements.txt` instead.

The default database is `backend/data/safeguard.db`. It survives server restarts and is intentionally ignored by Git. Migrations are an explicit setup/deployment step; startup never changes the schema.

### Frontend terminal

```powershell
cd frontend
npm.cmd ci
if (-not (Test-Path -LiteralPath .env.local)) {
    Copy-Item -LiteralPath .env.example -Destination .env.local
}
npm.cmd run dev -- --hostname 127.0.0.1 --port 3000
```

Open [SafeGuard AI](http://127.0.0.1:3000). Register a personal account or sign in as your bootstrapped administrator. Bootstrap is a first-install step and refuses when an active administrator already exists. Select **Explore preview** for public sample pages. The frontend preview works independently of the backend. [Service status](http://127.0.0.1:3000/status) checks actual backend/database availability on load and with **Retry checks**; stopping the backend keeps that page usable and reports the database as unverified.

### Production-mode frontend verification

Stop the frontend development server before using its port:

```powershell
cd frontend
npm.cmd run build
npm.cmd run start -- --hostname 127.0.0.1 --port 3000
```

This verifies a production build locally. Real authentication is configured through the backend; public hosting is outside this phase. Use 127.0.0.1 consistently for both applications.

## Explore Phase 2

| Page                          | Route                                                  |
| ----------------------------- | ------------------------------------------------------ |
| Landing                       | `/`                                                    |
| Login, registration, recovery | `/login`, `/register`, `/forgot-password`              |
| Dashboard                     | `/dashboard`                                           |
| Text and image preparation    | `/moderation/text`, `/moderation/image`                |
| Sample result and rewrite     | `/submissions/SG-1002`, `/submissions/SG-1002/rewrite` |
| Human review                  | `/review-queue`                                        |
| History and analytics         | `/history`, `/analytics`                               |
| User management               | `/users`                                               |
| Moderation policies           | `/policies`                                            |
| Profile and appearance        | `/settings`                                            |
| Real service connectivity     | `/status`                                              |

Try a sample text scenario, inspect its result and compare the alternative. Accepting a suggestion does not approve the original. Approve a pending sample in the review queue to see dashboard/history counts change together.

Custom text (up to 5,000 Unicode code points) and PNG/JPEG files (up to 5 MiB) stay in the browser. Image progress reflects local file reading; nothing is uploaded or analyzed. The public sample tools remain local. Login and registration now create real backend sessions; the recovery page explains that email delivery is not available.

User, profile, policy, rewrite and review edits are temporary. They survive navigation within the workspace, then reset on refresh, leaving the workspace, or **Reset preview**. Only theme/sidebar preferences are stored locally. Preview roles do not restrict access. Policy changes do not reclassify sample submissions.

## Configuration

Copy the examples only when creating your local configuration. Never commit secrets. Examples contain empty Azure entries. Actual credentials belong only in backend/.env or backend environment variables.

| Location                              | Variable                   | Default / purpose                                                         |
| ------------------------------------- | -------------------------- | ------------------------------------------------------------------------- |
| Backend environment or `backend/.env` | `APP_ENV`                  | `development`; accepts `development`, `test`, or `production`             |
| Backend                               | `LOG_LEVEL`                | `INFO`; standard uppercase Python logging levels                          |
| Backend                               | `CORS_ORIGINS`             | JSON array containing `http://localhost:3000` and `http://127.0.0.1:3000` |
| Backend                               | `DATABASE_URL`             | `sqlite:///data/safeguard.db`; relative paths resolve from `backend/`     |
| `frontend/.env.local`                 | `NEXT_PUBLIC_API_BASE_URL` | `http://127.0.0.1:8000/api/v1`; public browser URL                        |

Backend environment variables override its `.env`. The backend locates its `.env` independently of the working directory. Public frontend variables are embedded at build time; restart development or rebuild after changing them. Never place credentials in a `NEXT_PUBLIC_` variable.

For a different frontend port or hostname, add that exact origin to `CORS_ORIGINS`. Cross-origin credentials are disabled. A frontend dev-server port change requires updating CORS; the browser test suite uses the documented default ports.

## API

| URL                                             | Result                                                                                                       |
| ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| [Health](http://127.0.0.1:8000/api/v1/health)   | `200 {"status":"ok"}`; no database access                                                                    |
| [Readiness](http://127.0.0.1:8000/api/v1/ready) | `200 {"status":"ready","database":"ok"}`, or sanitized `503 {"status":"not_ready","database":"unavailable"}` |
| [Swagger](http://127.0.0.1:8000/docs)           | Interactive API reference                                                                                    |
| [OpenAPI](http://127.0.0.1:8000/openapi.json)   | Machine-readable API schema                                                                                  |

Readiness checks database connectivity, not migration currency or future AI provider availability. Apply migrations before serving application traffic.

## Checks

From `backend/`:

```powershell
.\.venv\Scripts\python.exe -m pytest
.\.venv\Scripts\python.exe -m ruff check app tests migrations
.\.venv\Scripts\python.exe -m ruff format --check app tests migrations
.\.venv\Scripts\python.exe -m mypy app
.\.venv\Scripts\python.exe -m pip check
```

Database unit tests use temporary files, including migration round trips and test-only tables. They never modify your development database.

From `frontend/`:

```powershell
npm.cmd test
npm.cmd run lint
npm.cmd run typecheck
npm.cmd run format:check
npm.cmd run build
```

With the backend and production-mode frontend running on the default ports:

```powershell
npm.cmd run test:e2e
```

Playwright uses installed Microsoft Edge, so no browser download is needed. The 37 tests cover preview workflows and invariants, forms, local file validation, loading/error/empty states, keyboard dialogs, light/dark themes and layouts at 1440/768/390px. The preserved status tests perform read-only health requests; outage scenarios intercept requests inside the test browser. Failure traces are written to ignored `frontend/test-results/`.

See [Phase 2 verification](docs/phase-2-verification.md) for executed checks, screenshot locations and limitations.

## Phase 3 read APIs

The backend provides database-backed GET endpoints at /api/v1/submissions, /api/v1/submissions/{record_id}, /api/v1/moderation/history, /api/v1/analytics/overview, /api/v1/reviews and /api/v1/reviews/{record_id}. Lists use limit/offset pagination. Reviews identify pending submissions by submission ID. Swagger documents parameters and response schemas.

Phase 4 explicitly provisions a local operator and default policies. The frontend sample workspace continues independently. Real moderation POST APIs are documented in the Azure runbook. Authentication and integration of the remaining sample screens await their respective phases. Phase 5 connects its dedicated live text/rewrite pages. Run the backend on 127.0.0.1 for local development.

Before upgrading an existing database, stop the backend and follow the [backup and migration runbook](docs/database-schema.md).

## Phase 4 moderation

After installing backend requirements and applying migrations, follow [Azure setup](docs/azure-content-safety.md). Store the actual endpoint/key in ignored backend/.env. Run the explicit operator setup command and save its printed operator ID in the same private environment file.

The backend exposes POST /api/v1/moderation/text, POST /api/v1/moderation/image and GET /api/v1/moderation/{submission_id}. Existing decision history remains at GET /api/v1/moderation/history. Use [Swagger](http://127.0.0.1:8000/docs) to exercise the live APIs.

Text is limited to 5,000 Unicode code points. Backend images accept decoded PNG/JPEG, at most 4,000,000 bytes before/after normalization and dimensions from 50ÃƒÂ¯Ã‚Â¿Ã‚Â½7200 pixels. These live-backend limits differ from the frontend's local preview limits.

The setup, policy-publication, error and interrupted-request recovery commands are in the Azure runbook. The opt-in live tests send two harmless requests to Azure using temporary databases. The standard backend tests use explicitly labelled test providers.

## Windows troubleshooting

- **PowerShell blocks npm:** use `npm.cmd` and `npx.cmd`; no execution-policy change is required.
- **Python launcher reports access denied:** check `py -0p`. This machine has a working interpreter at the following path; use it instead of the broken Store alias if the path exists:

  ```powershell
  & "$env:LOCALAPPDATA\Programs\Python\Python312\python.exe" -m venv .venv
  ```

  Otherwise install/repair CPython 3.12, then recreate the project-local virtual environment.

- **Connection unavailable:** keep both terminals running, check the API URL and exact CORS origin, and use Retry checks. A database reported as unverified has not been proven unavailable.
- **SQLite lock errors:** use one backend worker and short write transactions. Connections wait at most five seconds for a lock. This phase has no business writes.
- **Port already in use:** stop the existing application or choose a new port and update the matching configuration.
- **npm peer warnings:** the current Next.js ESLint preset accepts ESLint 10, while some bundled plugin peer ranges still stop at ESLint 9. The installed configuration is verified by linting; do not suppress peer validation with `--force` or `--legacy-peer-deps`.

See [architecture](ARCHITECTURE.md), [project context](project_context.md), [Phase 2 requirements](backend/phase_2.md), and the original [Phase 1 requirements](phase_1.md).

## Phase 6 live routes

| Page | Route | Access |
| --- | --- | --- |
| Text / image moderation | `/live/moderation/text`, `/live/moderation/image` | Signed-in accounts |
| Personal history / evidence | `/live/history`, `/live/submissions/{id}` | Owner; authorized staff evidence reads |
| Profile | `/live/profile` | Current account, password-confirmed edits |
| Review queue / decision | `/live/reviews`, `/live/reviews/{id}` | Moderator and administrator |
| Users / policies | `/live/admin/users`, `/live/admin/policies` | Administrator |
| Organization submissions / dashboard / audits | `/live/admin/submissions`, `/live/admin/analytics`, `/live/admin/audit-logs` | Administrator |

New submissions belong to the signed-in account. Historical local-operator records retain their owner and are accessible to administrators. See [Phase 6 verification](docs/phase-6-verification.md) for tests and remaining verification limits.

## Human moderation and live administration

Moderators open `/live/reviews` to filter flagged submissions by owner, type, category, stage, priority and UTC dates. Priority is urgent for escalations, high for additional review or severity at least 6, otherwise normal. Review details retain original text/private images, original AI scores, captured policy thresholds, validated rewrites and review/audit history.

Reject, escalate and request additional review require a comment; approval does not. Escalations require an administrator's final decision. The person requesting another review cannot finalize it, even after escalation. Stale actions return a conflict and refresh the screen. Finalized records remain readable and cannot be reopened in this phase.

Administrators land on `/live/admin/analytics`: total, approved, blocked/rejected, pending and high-risk submissions, trends, category distributions and real reviewer activity. The default range is thirty UTC dates. Submission metrics use creation dates; staff activity uses action dates. The global audit screen supports actor, activity, record and date filters.

All four analytics APIs are administrator-only: `/api/v1/analytics/overview`, `/trends`, `/categories`, `/moderators`. Staff can read scoped audit events at `/api/v1/reviews/{id}/audit-logs`; global audits remain administrator-only. See [Phase 7 verification](docs/phase-7-verification.md) for executed proof.
