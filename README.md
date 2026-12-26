# SafeGuard AI

An intelligent multimodal content moderation platform with human review and
guarded AI rewriting. Submit text or images, inspect Azure safety evidence,
resolve flagged content, and track decisions through database-backed analytics
and audit history.

![Administrator dashboard](docs/screenshots/admin-dashboard.png)

## Features

- **Text and image moderation:** Azure AI Content Safety scores four harm
  categories against versioned thresholds and custom phrase rules.
- **Guarded rewriting:** one Azure OpenAI request per eligible rewrite, Prompt
  Shields, independent safety revalidation and explicit accept/reject.
- **Human oversight:** prioritized queues, escalation, additional review,
  concurrency protection and preserved original evidence.
- **Private workspaces:** revocable cookie sessions, Argon2id passwords,
  owner-scoped content and administrator/moderator/user permissions.
- **Operational visibility:** real SQLite analytics, filtered audit history,
  service status, usage limits and bounded evaluation.
- **Portable operation:** native Windows apps or production containers with
  HTTPS, explicit migrations and persistent database/uploads.

The workspace at `/live` uses authenticated API requests and stored records.
Public pages link directly to sign-in and the live workspace; no demonstration
data is served. Legacy workspace URLs redirect to their live equivalents.
Documentation screenshots use synthetic test data, not model accuracy claims.
Sinhala and Tamil require human review pending evaluation.

## Run locally

Follow the [installation guide](docs/installation.md) for first-time setup,
credentials, migrations and Docker Desktop operation. Native prerequisites are
Python 3.12, Node.js 22.19+ and npm. For an installed checkout, use two terminals:

```powershell
cd backend
.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --no-proxy-headers
```

```powershell
cd frontend
npm.cmd run dev -- --hostname 127.0.0.1 --port 3000
```

Open `http://127.0.0.1:3000`. Run npm from **frontend**, not the repository root.
Containers use `https://localhost`, separate storage and a local test CA.

## Architecture and stack

| Layer | Technology |
| --- | --- |
| Web | Next.js 16, React 19, TypeScript, Tailwind CSS, Radix UI, Recharts |
| API | Python 3.12, FastAPI, Pydantic |
| Data | SQLite, SQLAlchemy 2, Alembic, private filesystem uploads |
| AI | Azure AI Content Safety, Prompt Shields, Azure OpenAI |
| Access | Argon2id, revocable JWT cookies, database-enforced roles |
| Verification | Pytest, Vitest, Playwright/Edge, Ruff, mypy, ESLint |
| Containers | Multi-stage Docker images, Compose, Caddy HTTPS |

Only the proxy publishes ports. One backend worker writes to persistent SQLite;
there is no database container. Browser and server API URLs are configured
separately. Azure credentials are mounted only into the backend.

## Documentation

| Guide | Contents |
| --- | --- |
| [Installation](docs/installation.md) | Native/container setup, credentials, troubleshooting |
| [Architecture and ER diagrams](docs/architecture.md) | Service boundaries and eleven application tables |
| [API reference](docs/api-reference.md) | Endpoints, authentication, errors, OpenAPI snapshot |
| [Features](docs/features.md) | Live routes, workflows and reviewed screenshots |
| [Authentication](docs/authentication.md) | Sessions, permissions and recovery |
| [Content Safety](docs/azure-content-safety.md) | Azure moderation configuration |
| [Rewriting](docs/azure-openai-rewriting.md) | Deployment configuration and validation |
| [Human review](docs/human-moderation.md) | Decisions, escalation and analytics |
| [Safeguards](docs/phase-8-safeguards.md) | Language review, rules, shields and quotas |
| [Storage operations](docs/storage-operations.md) | Backup, restore, migration and rollback |
| [Azure preparation](docs/azure-deployment.md) | Single VM, managed disk, HTTPS, secrets and monitoring |
| [Testing](docs/testing.md) | Regression commands, disposable fixtures and bounded provider verification |
| [Container security](docs/container-security.md) | Runtime isolation, secret checks and unresolved image findings |
| [Phase 9 report](docs/phase-9-report.md) | Executed checks, deployment status and limitations |

## Security and limitations

Keep secrets in ignored backend configuration or mounted backend-only files.
Never use `NEXT_PUBLIC_` for keys. Production uses Secure HttpOnly cookies,
exact-origin mutation checks, trusted proxy addresses, private image
authorization and read-only application containers. Protect and encrypt off-host
backups: they contain sensitive content and account data.

Student quotas can throttle Azure requests. Validated model output remains
fallible. There is no automatic publishing, email recovery, MFA, horizontal
backend scaling or high-availability guarantee. SQLite and private uploads
require persistent local Linux storage and one writer.

Azure deployment is **prepared, not publicly deployed**. Native data and Docker
data remain separate. Never use `docker compose down -v` on retained storage.
Read the verification report for actual results and outstanding security risks.
