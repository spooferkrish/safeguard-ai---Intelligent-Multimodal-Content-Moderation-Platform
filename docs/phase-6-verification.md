# Phase 6 verification

Date: 2026-12-11, Asia/Colombo. Native Windows, SQLite, Python 3.12, Next.js 16.5.1. Phase 6 is delivered in twenty descriptive commits after `dd5341d`.

## Executed checks

| Check | Result |
| --- | --- |
| Backend pytest suite | 315 passed; 3 opt-in Azure tests skipped |
| Frontend Vitest | 69 passed across 8 files |
| Backend Ruff lint/format, strict mypy | Passed; 64 application source files checked |
| Frontend ESLint and TypeScript | Passed |
| Frontend optimized build | Passed; protected routes rendered dynamically |
| Python dependency consistency | `pip check` passed |
| Configured credential scan | JWT/Azure secrets absent from tracked files, Phase 6 patches, and browser bundles |
| SQLite migration | Upgraded real local file from 0004 to `20261211_0005` |
| Schema drift | `alembic check`: no new upgrade operations |
| Database preservation | All rows/columns in eight historical tables exactly match pre-migration backup |
| SQLite integrity and foreign keys | Passed |
| Isolated real HTTP smoke | Passed: signed cookie, Origin rejection, revocation, owner isolation, private image, staff review, administrator views |
| Phase 6 Edge browser suite | Added; execution blocked by isolated frontend server launch rejection |

The backend suite covers password hashing, invalid credentials, cookie attributes, algorithm/signature/audience/issuer/expiry checks, session replay, current database roles, privilege injection, user isolation, private images, review conflicts, comments, administrator protections, policy controls, and authenticated existing moderation/rewrite workflows. Provider doubles are explicit test dependencies. Runtime Azure integrations have no test fallback.

The HTTP smoke used only a temporary database and explicit test identities. It verified persistence and permission checks over actual loopback HTTP, including Content-Type/no-store private image handling, without consuming Azure quota. The three live Azure tests remain opt-in; existing Phase 5 Azure verification is historical proof, not a new Phase 6 cloud run.

## Browser verification limit

Automatic approval review rejected launching the isolated frontend server with the reason `blocked by policy`. The production build, unit tests, lint/types and real backend HTTP checks were completed. Phase 6 browser cases have **not** executed, and screenshots have not been reviewed for this phase. Historical passing Phase 5 browser results do not establish Phase 6 browser behavior.

New browser cases exercise real registration/login, HttpOnly token handling, cross-tab logout and replay rejection, cross-owner access, role routes, moderator decisions/comments, administrator role/policy changes, profile password confirmation, and private navigation at 1440/768/390 pixels. Previous rewrite fixtures now supply protected detail records and server-provided capabilities. Public sample and health tests remain in the suite.

## Reproduce automated checks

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

## Reproduce isolated browser checks

Use a **fresh temporary database for each complete suite run**: role/profile/review tests intentionally mutate test accounts and decisions. Never seed known test passwords in the actual workspace database. `tests/browser_app.py` refuses paths outside the system temporary directory and requires the `safeguard-phase6-e2e-` filename prefix. It uses a random signing key, fixture content and no Azure credentials.

Terminal 1, from `backend/`:

```powershell
$env:E2E_DATABASE_PATH = Join-Path $env:TEMP ('safeguard-phase6-e2e-' + [guid]::NewGuid().ToString() + '.db')
.\.venv\Scripts\python.exe -m uvicorn browser_app:app --app-dir tests --host 127.0.0.1 --port 8001 --no-proxy-headers
```

Terminal 2, from `frontend/`:

```powershell
$env:NEXT_DIST_DIR = '.next-e2e'
$env:NEXT_PUBLIC_API_BASE_URL = 'http://127.0.0.1:8001/api/v1'
npm.cmd run build
npm.cmd run start -- --hostname 127.0.0.1 --port 3001
```

Terminal 3, from `frontend/`:

```powershell
$env:E2E_BASE_URL = 'http://127.0.0.1:3001'
$env:E2E_API_BASE_URL = 'http://127.0.0.1:8001/api/v1'
npm.cmd run test:e2e
```

Global setup logs in to the isolated backend and writes ignored HttpOnly cookie states under `frontend/playwright/.auth`. Fixtures are intentionally test-only. No test authenticates production by overriding a dependency. Private browser traces/cookie states are ignored and must not be shared publicly. Stop both test processes afterward. Clear the two NEXT environment overrides before building the regular application on ports 3000/8000.

## Final hardening

Blank signing-key entries from the tracked example are treated as unconfigured so `init-auth` works on a fresh installation; authentication remains unavailable until a real key is generated. Unicode passphrase limits count code points consistently in registration, login and profile confirmation, preserving significant spaces. Live image selection uses the same 4,000,000-byte limit as the backend. The staff queue exposes only its pending-review filter, and profile saves explain the required re-login. Browser tests default to the isolated ports, never the regular workspace database.

## Local data and remaining setup

The verified backup is `backend/data/backups/phase6-before-20261210T214050Z.db` (UTC filename), outside Git. The upgraded database retained every original business record and had zero active administrators at verification time. No real account was given a default or test password. Run the interactive [administrator bootstrap](authentication.md#first-administrator) with your chosen credentials.

The updated backend was restarted on port 8000 and returned healthy/ready while rejecting anonymous business reads. The prior frontend was stopped before building the updated application; start the regular frontend manually with `npm.cmd run start -- --hostname 127.0.0.1 --port 3000` from `frontend/`.

The private signing key was generated in ignored `backend/.env`. Azure endpoints/keys and `safeguard-gpt` deployment configuration remain there. The student quota is unchanged: one request/minute and 1,000 tokens/minute. This phase does not create cloud resources or require paid smoke calls.

Email recovery, MFA, refresh tokens, public deployment and reassignment of historical operator submissions are outside scope. Production HTTPS and a supported same-site cookie topology are required before public hosting.

## Browser baseline completed before Phase 7

On 2026-12-11 the isolated servers launched successfully. The full Edge run passed 54 of 56 cases and exposed a live mobile-menu focus restoration defect plus a profile-test synchronization issue. Restoring focus to the menu trigger, waiting for the confirmed profile failure and cleared password field, and rebuilding resolved both; both focused reruns passed. This completes verification of all 56 baseline cases. The browser cookie fixture ignore pattern was also corrected to match the nested frontend directory; no cookie fixtures were committed.

The launch-blocker description above records the earlier Phase 6 session; it no longer blocks the Phase 7 baseline. New Phase 7 proof is recorded separately.
