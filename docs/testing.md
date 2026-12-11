# Verification guide

Run checks from the indicated directory. Unit tests use temporary databases and
labelled provider doubles. They do not require paid Azure requests.

```powershell
cd backend
.\.venv\Scripts\python.exe -m pytest
.\.venv\Scripts\python.exe -m ruff check app tests migrations ../scripts
.\.venv\Scripts\python.exe -m ruff format --check app tests migrations ../scripts
.\.venv\Scripts\python.exe -m mypy app
.\.venv\Scripts\python.exe -m pip check
```

```powershell
cd frontend
npm.cmd test
npm.cmd run lint
npm.cmd run typecheck
npm.cmd run format:check
npm.cmd run build
```

## Container browser checks

Stop other local Compose stacks first: the test stack uses the same localhost
ports and fixed private subnet. It never mounts production/native data or Azure
secrets. The verification image contains browser fixtures; production images do
not. The frontend still uses its production standalone image.

```powershell
docker compose --env-file .local/compose.env -p safeguard-verify -f docker-compose.yml -f docker-compose.test.yml build
docker compose --env-file .local/compose.env -p safeguard-verify -f docker-compose.yml -f docker-compose.test.yml up -d --wait --wait-timeout 120
cd frontend
$env:E2E_BASE_URL = 'https://localhost'
$env:E2E_API_BASE_URL = 'https://localhost/api/v1'
$env:E2E_IGNORE_HTTPS_ERRORS = '1'
npm.cmd run test:e2e
```

The opt-in certificate exception applies to these test clients only. Confirm the
current environment variable names in `e2e/environment.ts` before changing test
hosts. Restart the fixture backend before a fresh full suite so its temporary
database is rebuilt; do not run it against a retained deployment database.
Unset test variables afterward. Browser traces and cookies under frontend test
output/auth directories are ignored and private.

## Production persistence and recovery

Use a fresh `safeguard-verify-*` project with `docker-compose.verify.yml` after
stopping the browser project. Build, explicitly migrate with the backend image,
then `up -d --wait`. This override labels its fresh named data volume disposable.
The scripts refuse unlabelled volumes, host bind mounts and browser fixture
commands before seeding. Never add the verification label to retained data.

```powershell
backend/.venv/Scripts/python.exe scripts/container_runtime.py --project safeguard-verify-runtime
backend/.venv/Scripts/python.exe scripts/container_security.py --project safeguard-verify-runtime
backend/.venv/Scripts/python.exe scripts/container_recovery.py --project safeguard-verify-runtime
```

The runtime script creates synthetic evidence explicitly labelled
`container_fixture`. It checks secure cookies, internal SSR, authorization, human
review, database analytics/audits, and unchanged table/image hashes after shutdown,
recreation and rebuild. Recovery checks an offline archive in a separate empty
directory and proves an unmigrated database cannot start the production image.
Credentials and detailed reports remain ignored under `.local/verification`.
These initialization/archive checks intentionally refuse reuse of their output.

## Paid provider verification

`scripts/container_live.py` is a separate **explicit paid operation**. Do not add
it to ordinary test runs. It requires the same guarded production verification
stack, runtime state and deliberately supplied Azure file secrets. Its exclusive
ledger reserves requests before execution and caps Content Safety at six and
OpenAI at one, including shield/revalidation calls. No paid retry is automatic;
do not delete the ledger to bypass its budget. A new run requires a new deliberate
budget decision. The executed Phase 9 run used five Safety calls and one OpenAI
call; see the final report.

Image scans must use the final runtime image IDs, not the verification target or
only package lockfiles. Example: `docker scout cves --only-severity critical,high
local://safeguard-backend:phase9`. Retain scanner date, image ID and unresolved
findings. A clean npm audit does not establish that OS packages are vulnerability
free. See [Phase 9 report](phase-9-report.md) for actual results and release limits.
