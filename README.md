# SafeGuard AI

Intelligent Multimodal Content Moderation Platform.

Phase 1 provides a native Windows foundation: a Next.js connection status page, a versioned FastAPI backend, persistent SQLite, Alembic migrations, and automated verification. Moderation, authentication, and Azure integrations belong to later phases.

## Prerequisites

- Windows 11, Git, and two terminal windows.
- Node.js 22.19 or newer in a supported Node release line; npm.
- CPython 3.12 with virtual environment support.
- Microsoft Edge for the Playwright browser tests.

Verified runtime versions and check results are recorded in [implementation status](IMPLEMENTATION_STATUS.md).

## Install and run

Run the following from the repository root unless a command changes directories. Frontend and backend run independently. No Docker or database server is needed.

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
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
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

Open [SafeGuard AI](http://127.0.0.1:3000). It checks backend and database availability on load and when you select **Retry checks**. Stopping the backend keeps the page usable and shows the database as unverified.

### Production-mode frontend verification

Stop the frontend development server before using its port:

```powershell
cd frontend
npm.cmd run build
npm.cmd run start -- --hostname 127.0.0.1 --port 3000
```

This verifies a production build locally; Phase 1 does not configure public hosting or authentication.

## Configuration

Copy the examples only when creating your local configuration. Never commit secrets. Examples contain no Azure credentials because this phase makes no AI service calls.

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

Playwright uses installed Microsoft Edge, so no browser download is needed. Its live test performs read-only health requests; outage scenarios intercept requests inside the test browser. It covers connection success, outage/retry recovery, database failure, loading, keyboard operation, three viewport widths, and a JavaScript-disabled fallback. Failure traces are written to ignored `frontend/test-results/`.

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

See [architecture](ARCHITECTURE.md), [project context](project_context.md), and the original [Phase 1 requirements](phase_1.md).
