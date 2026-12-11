# Phase 7 verification

Date: 2026-12-11, Asia/Colombo. Native Windows, Python 3.12, SQLite and Next.js 16.5.1. Delivery consists of twenty descriptive commits after `491280f`.

## Executed checks

| Check | Result |
| --- | --- |
| Backend pytest | 362 passed; three optional Azure tests skipped |
| Frontend Vitest | 79 passed across ten files |
| Backend Ruff lint/format | Passed |
| Strict mypy | Passed for 72 application source files |
| Frontend lint and TypeScript | Passed |
| Optimized frontend build | Passed; private routes remain dynamic |
| Dependency consistency | `pip check` passed |
| Edge browser suite | All 64 cases passed in the final full run |
| Schema drift | `alembic check`: no new upgrade operations |
| Migration preservation | All ten existing application tables matched the verified backup exactly |
| SQLite integrity and foreign keys | Passed |
| Configured credential scan | JWT/Azure values absent from tracked files, Phase 7 commits and isolated browser bundles |

The backend proof covers all four review actions; required comments; different-reviewer separation; administrator-only escalation; persistent requester restrictions after escalation; stale action IDs; competing final decisions and competing handoffs; revoked actors; and rollback when audit insertion fails. Authenticated text and image workflows persist final decisions while retaining original analysis and policy snapshots.

Analytics fixtures verify latest-result selection, overlapping categories, missing analysis, high-risk counts, zero-filled UTC trends, range limits, action-date filtering, former staff statistics, pagination and administrator-only access. Audit tests verify linked rewrite inclusion, unrelated-event exclusion, sanitized responses, protected mutation routes and trusted CLI actors.

## Browser baseline and quality checks

Before Phase 7 feature work, all 56 Phase 6 browser cases were verified: 54 passed in the full run, and two focused reruns passed after fixing live mobile focus restoration and profile-test synchronization. The previous server-launch rejection no longer blocks verification.

The first Phase 7 run passed 61 of 64 cases. It exposed select-label association problems and an alert locator that also matched Next.js's route announcer. Native select fields now use explicit label/ID association; alert checks are scoped to main content. Screenshot review also exposed missing mobile table labels, now supplied from the existing data-label attributes. The full suite was restarted against a fresh temporary database after these fixes and all 64 cases passed. Desktop, tablet and mobile dashboard screenshots were inspected at 1440, 768 and 390 pixels; mobile reviewer counts retain visible labels.

New scenarios exercise queue filtering, required comments, additional review by a second person, administrator escalation, stale browser actions, owner-visible history, live dashboard totals, filtered audits, and keyboard navigation at 1440, 768 and 390 pixels. Existing public sample, authentication, rewrite and service-status checks remain in the suite.

Test providers and browser records are explicitly fixtures. The isolated browser server uses real authentication, a random signing secret, a temporary database, and no Azure credentials. No runtime provider silently falls back to a test result. Cookie fixtures, traces, screenshots and private data are ignored by Git.

## Reproduce checks

From the repository root:

```powershell
.\backend\.venv\Scripts\python.exe -m pytest backend/tests -q
.\backend\.venv\Scripts\python.exe -m ruff check backend
.\backend\.venv\Scripts\python.exe -m ruff format --check backend
.\backend\.venv\Scripts\python.exe -m mypy backend/app
.\backend\.venv\Scripts\python.exe -m pip check
cd frontend
npm.cmd run test
npm.cmd run lint
npm.cmd run typecheck
npm.cmd run build
```

For browser tests, use a fresh database for each full run: tests intentionally change profiles, roles and review decisions. From `backend/`, in a separate terminal:

```powershell
$env:E2E_DATABASE_PATH = Join-Path $env:TEMP ('safeguard-phase6-e2e-' + [guid]::NewGuid().ToString() + '.db')
.\.venv\Scripts\python.exe -m uvicorn browser_app:app --app-dir tests --host 127.0.0.1 --port 8001 --no-proxy-headers
```

The historical filename prefix remains part of the temporary-path safety guard. The server refuses a normal workspace database path.

From `frontend/`, in another terminal:

```powershell
$env:NEXT_DIST_DIR = '.next-e2e'
$env:NEXT_PUBLIC_API_BASE_URL = 'http://127.0.0.1:8001/api/v1'
npm.cmd run build
npm.cmd run start -- --hostname 127.0.0.1 --port 3001
```

From `frontend/`, in a third terminal:

```powershell
npm.cmd run test:e2e
```

The test defaults already select ports 3001/8001. Custom origins can use E2E_BASE_URL and E2E_API_BASE_URL. Global setup creates ignored cookie states under `frontend/playwright/.auth`. Those states and traces are private authentication material and must not be committed or shared. Stop test processes afterward. Use the regular API URL and default `.next` directory when building the main application on ports 3000/8000.

## Local migration and setup

The verified pre-migration backup is `backend/data/backups/phase7-before-20261211T134724Z.db` (UTC filename). It is private and outside Git. Revision `20261211_0006` extends the ReviewAction constraint and adds the review-date index. It does not add a submission status or workflow table. Historical rows, passwords, sessions, ownership, original decisions and evidence remain intact. Integrity and foreign-key checks passed after migration.

Downgrade refuses while escalate/request_review records exist, preventing silent evidence loss. For rollback, stop both applications and restore the matching verified database, code and private upload files. Never overwrite a database while a backend is using it.

The local database had zero active administrators when checked. No default password or known test account was installed in the real database. Create the first administrator interactively using [the authentication guide](authentication.md#first-administrator).

JWT and Azure configuration remain private and unchanged. No paid Azure calls or new cloud resources were required. The existing student quota and independently validated rewrite workflow remain unchanged. An additional-review request can stay pending until a different authorized reviewer is available; there is no self-review override or reopening in this phase.

## Final local runtime state

The regular frontend was rebuilt for `http://127.0.0.1:8000/api/v1`; formatting, lint and production compilation passed after the final copy cleanup. The updated project backend is running on port 8000. Health/readiness succeeded, and all new protected business endpoints returned 401 without a session.

Automatic approval review rejected launching the regular frontend on port 3000 with the reason `blocked by policy`. The isolated production-mode frontend on port 3001 completed all 64 Edge cases; this does not mean the main frontend process was started. Start it manually from `frontend/`:

```powershell
npm.cmd run start -- --hostname 127.0.0.1 --port 3000
```

Isolated test servers are stopped after verification. The user's existing changes to `backend/.env.example` and `phase_7.md` are intentionally left outside the Phase 7 delivery commits.
