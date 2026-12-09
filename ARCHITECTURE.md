# Architecture

SafeGuard AI has two independently executable applications. Phase 1 establishes boundaries and connectivity without moderation, authentication, or AI-provider behavior.

## Request flow

```mermaid
flowchart LR
    Browser -->|Page and assets| Next["Next.js frontend"]
    Browser -->|Cross-origin health requests| API["FastAPI /api/v1"]
    API -->|Request-scoped session| ORM["SQLAlchemy"]
    ORM --> DB[("SQLite file")]
    Alembic -->|Explicit migrations| DB
```

Next.js renders the page and serves locally bundled fonts. A client component checks health and readiness directly from the browser, exercising backend CORS. It validates responses with Zod and retains no credentials. Requests use a five-second deadline and are cancelled when superseded or unmounted.

The check hook owns UI state. A failed readiness request with HTTP 503 indicates database unavailability; a network failure leaves the database unverified. Retries retain the previous result and timestamp while a new check is pending. No background polling occurs.

## Ownership

| Layer                                                        | Responsibility                                                |
| ------------------------------------------------------------ | ------------------------------------------------------------- |
| Frontend `app`                                               | App Router page, document layout, metadata, global theme      |
| Frontend `components`                                        | Status rendering and the shared shadcn-derived button         |
| Frontend `hooks`                                             | Connection-check lifecycle and cancellation                   |
| Frontend `services`                                          | HTTP requests, timeout handling, sanitized errors             |
| Frontend `lib` and `types`                                   | Configuration, runtime schemas, inferred contracts            |
| Backend `api/v1` and `schemas`                               | HTTP routes and public response contracts                     |
| Backend `core`                                               | Validated settings and structured logging                     |
| Backend `database`                                           | Engine construction, session lifecycle, shared model metadata |
| Backend `models`, `repositories`, `services`, `integrations` | Reserved packages; implementations arrive with their features |
| Backend `migrations`                                         | Explicit schema version history                               |

There are no frontend proxy routes, provider interfaces, background jobs, or business entities in this phase.

## Database invariants

- The default file is `backend/data/safeguard.db`; relative configured paths are resolved from the backend directory.
- Only persistent SQLite URLs are accepted. Foreign keys are enabled on every connection.
- Python 3.12 uses modern SQLite transaction control (`autocommit=False`). The foreign-key PRAGMA is applied outside a transaction.
- Request-scoped sessions close reliably, rolling back uncommitted work. Future writes must use explicit transaction boundaries.
- A five-second SQLite lock timeout bounds waiting; use one worker and short write transactions.
- Alembic and the application share settings and engine construction. Startup never calls `create_all` or runs migrations.
- The initial revision contains no business DDL; Alembic owns its version table. Readiness runs `SELECT 1` and does not assert migration currency.
- No timestamp columns or indexes exist yet. Future business models must use UTC timestamps and indexes chosen for their queries.
- Database files and local environment files stay outside Git.

## API and operational boundaries

Liveness is independent of database connectivity. Readiness returns 503 on a database error without exposing SQL, filesystem paths, or exceptions. An outer CORS wrapper preserves allowed-origin headers on unexpected errors as well.

Logs are JSON with UTC timestamps. Access entries contain method, path, status, and duration, excluding request bodies, authorization headers, and query strings. Python tracebacks are internal diagnostics and are never included in public responses. This is operational logging, not the future moderation audit trail.

Configuration lives in environment variables, with a backend-local `.env` convenience and a public frontend API URL. No Azure configuration is required before a real integration exists. Future Azure credentials belong exclusively on the backend.

The database and application use configurable URLs and normal filesystem paths; they can later run in containers without rewriting business behavior. Docker and other infrastructure are deliberately absent.

## UI decisions

The screen answers: **Can this browser reach SafeGuard AI's backend and database?** Its one action is retrying those checks.

The taste-skill direction was Achromatic ledger, seed `246230554`. A cool meter-like ground (`#f2f4f7`), locally bundled Geist, a shield/check mark, and small semantic status signals establish its identity. A sidebar from the dealt shell was omitted because the approved scope is one status page, without an application shell. There are no sample statistics, mock AI results, or stock photographs.

Keyboard focus, skip navigation, textual status labels, reduced-motion support, and a JavaScript-disabled explanation accompany responsive layouts at desktop, tablet, and phone widths.
