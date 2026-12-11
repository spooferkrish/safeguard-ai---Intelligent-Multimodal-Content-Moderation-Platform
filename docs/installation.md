# Installation and local operation

Commands use PowerShell from the repository root. Native operation requires no
Docker. Containers use separate settings/storage and Docker's Linux engine with
a current Compose plugin. Never overwrite existing configuration or data.

## Native Windows

Install Python 3.12 and Node.js 22.19+ in a supported release line. Browser tests
use Microsoft Edge. In the backend terminal:

```powershell
cd backend
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements-dev.txt
if (-not (Test-Path -LiteralPath .env)) {
    Copy-Item -LiteralPath .env.example -Destination .env
}
.\.venv\Scripts\python.exe -m alembic upgrade head
.\.venv\Scripts\python.exe -m app.cli init-auth
.\.venv\Scripts\python.exe -m app.cli bootstrap-admin --username your-admin --email you@example.com
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000 --no-proxy-headers
```

Bootstrap prompts privately and refuses when an active administrator exists.
It also initializes the default policy. If `py` fails, use your installed Python
3.12 executable; the verified local installation is under
`$env:LOCALAPPDATA\Programs\Python\Python312\python.exe`.

In another terminal:

```powershell
cd frontend
npm.cmd ci
if (-not (Test-Path -LiteralPath .env.local)) {
    Copy-Item -LiteralPath .env.example -Destination .env.local
}
npm.cmd run dev -- --hostname 127.0.0.1 --port 3000
```

Use `127.0.0.1` consistently for UI and API. The public API defaults to
`http://127.0.0.1:8000/api/v1`; backend `CORS_ORIGINS` must contain the exact
frontend origin. Credentialed requests are enabled for allowed origins.
Native persistence is `backend/data/safeguard.db` and its private uploads.
For a production-mode frontend check, stop the dev server, run `npm.cmd run build`,
then `npm.cmd run start -- --hostname 127.0.0.1 --port 3000` from frontend.

## Credentials

Put Content Safety endpoint/key and OpenAI endpoint/key/deployment/API version
in ignored `backend/.env`. The existing deployment identifier is `safeguard-gpt`,
distinct from the Azure resource name. Keep Prompt Shields enabled for guarded
rewriting. See the Azure guides for the exact variables.

`JWT_SECRET` signs sessions. `init-auth` generates it privately when missing;
preserve it across restarts. Rotation signs everyone out. Never put credentials
in frontend configuration. Starting the application does not call a model.

## Docker Desktop

The installed native backend environment can initialize private container files:

```powershell
cd backend
.\.venv\Scripts\python.exe -m app.cli init-containers --from-native-azure
cd ..
docker compose --env-file .local/compose.env build
docker compose --env-file .local/compose.env run --rm --no-deps backend python -m alembic upgrade head
docker compose --env-file .local/compose.env run --rm --no-deps -it backend python -m app.cli bootstrap-admin --username your-admin --email you@example.com
docker compose --env-file .local/compose.env up -d --wait --wait-timeout 120
```

Omit `--from-native-azure` to leave Azure key files blank. Login/status work;
moderation reports missing configuration. Initialization preserves existing
signing keys and populated Azure key files. Review `.local/compose.env` for public
endpoints/model settings; secrets live separately in `.local/secrets`.

Open `https://localhost`. Caddy creates a local CA, which browsers do not trust
automatically. For interactive local use, inspect/export its root certificate
and explicitly trust it using your operating system's procedure. This project
does not install a CA. Automated tests opt into accepting only the local test
certificate. Never disable TLS verification for public deployment or Azure.

Only proxy ports 80/443 bind to loopback. SQLite and uploads share the project's
`backend_data` Linux volume, owned by UID 10001. Keep the Compose project name
stable and run one backend. Native data is not imported. Certificates have their
own persistent volumes. Use the documented Azure override for a future public host.

```powershell
docker compose --env-file .local/compose.env ps
docker compose --env-file .local/compose.env logs --tail 50 backend frontend proxy
docker compose --env-file .local/compose.env stop
docker compose --env-file .local/compose.env up -d --wait
```

`stop` and ordinary `down` preserve volumes. `down -v` deletes them. Migrate
explicitly after backup; the backend refuses an unmigrated schema. See
[storage operations](storage-operations.md). Changing the public origin requires
a frontend rebuild. `INTERNAL_API_BASE_URL` stays server-only. The fixed private
subnet must not overlap another network; run one default stack at a time.

## Troubleshooting

- Missing `package.json`: run npm from `frontend`.
- PowerShell npm policy: use `npm.cmd`/`npx.cmd` without changing policy.
- Cookie failures: use consistent hostnames and exact allowed origins.
- Unhealthy backend: inspect logs, migration state and secret-file readability.
  Readiness does not spend Azure quota or establish provider availability.
- SQLite busy: keep one writer and inspect long transactions.
- Busy ports: stop another stack before starting verification.
- Data after a project rename: inspect retained volumes before initializing or
  restoring anything. Never overwrite retained data to guess the right volume.
