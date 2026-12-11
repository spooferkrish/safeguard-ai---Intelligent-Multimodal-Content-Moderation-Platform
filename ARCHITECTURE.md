# Architecture

For the current Phase 9 container topology and eleven-table ER diagram, see
[architecture and data model](docs/architecture.md). Native Windows execution
remains supported. The deployment package uses one FastAPI worker, persistent
SQLite/uploads, Next.js standalone and Caddy HTTPS. Azure deployment is preparation
only; historical phase descriptions below are retained as implementation history.

SafeGuard AI has two independently executable applications. Phases 1ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Å“3 establish native infrastructure, the sample workspace, and persistent business records. Phase 4 adds real Azure Content Safety. Phase 5 adds guarded Azure OpenAI rewriting and a separate live text workspace. Phase 6 adds revocable JWT sessions, Argon2id credentials, and role-scoped live workspaces.

## Request flow

```mermaid
flowchart LR
    Browser -->|Page and assets| Next["Next.js frontend"]
    Next -->|Same-origin sample JSON| Preview["Validated in-memory workspace"]
    Browser -->|Cross-origin health requests on /status| API["FastAPI /api/v1"]
    Browser -->|Validated live text and rewrite requests| API
    API -->|Intent assessment and generation| OpenAI["Azure OpenAI"]
    API -->|Original and candidate analysis| Safety["Azure Content Safety"]
    API -->|Request-scoped session| ORM["SQLAlchemy"]
    ORM --> DB[("SQLite file")]
    Alembic -->|Explicit migrations| DB
```

Next.js renders the public pages and workspace shell and serves locally bundled fonts and owned product screenshots. The Phase 2 workspace fetches static sample JSON from the same origin. At `/status`, a separate client component checks health and readiness directly from the browser, exercising backend CORS. It validates responses with Zod and retains no credentials. Requests use a five-second deadline and are cancelled when superseded or unmounted.

The check hook owns UI state. A failed readiness request with HTTP 503 indicates database unavailability; a network failure leaves the database unverified. Retries retain the previous result and timestamp while a new check is pending. No background polling occurs.

## Ownership

| Layer                                        | Responsibility                                                                             |
| -------------------------------------------- | ------------------------------------------------------------------------------------------ |
| Frontend `app`                               | App Router pages, route groups, metadata and global themes                                 |
| Frontend `components`                        | Feature screens, shared controls, accessible Radix dialogs and preview context             |
| Frontend `hooks`                             | Connection lifecycle, cancellable local image reading and sidebar preference               |
| Frontend `services`                          | HTTP requests, timeout handling, sanitized errors                                          |
| Frontend `lib` and `types`                   | Runtime schemas, inferred contracts, form validation, sample reducer and derived selectors |
| Backend `api/v1` and `schemas`               | HTTP routes and public response contracts                                                  |
| Backend `core`                               | Validated settings and structured logging                                                  |
| Backend `database`                           | Engine construction, session lifecycle, shared model metadata                              |
| Backend `models`, `repositories`, `services` | Business entities, database access and transactional operations                            |
| Backend `integrations`                       | Real Azure adapter and typed provider contract                                             |
| Backend `migrations`                         | Explicit schema version history                                                            |

The backend persists business entities and exposes Phase 3 workspace reads plus Phase 4 moderation writes. There are no frontend proxy API routes or background jobs. Phase 4 provider work is synchronous. The React preview provider owns browser-memory state; it is not an authentication provider.

## Phase 4 real moderation

FastAPI validates requests and invokes the moderation service. The provider contract has a real Azure REST adapter and separate injected test implementations. An application-lifespan HTTP client owns bounded network timeouts with redirects/retries disabled.

Before Azure work, the service checks credentials, the active local operator and a complete policy version. A short transaction creates processing state. Network work occurs outside the database transaction. A second transaction persists result, decision, exact threshold snapshot, final status and audit together. Failure handling rolls back partial outcomes, records failure, and leaves interrupted states available for explicit offline recovery.

Policy publication and activation are atomic CLI operations. Policy version content is immutable through these operations. In-flight requests retain their captured snapshot. The default four-level thresholds review at 4 and block at 6.

Image processing uses bounded raw requests, stream/file limits, actual PNG/JPEG decoding, dimension checks and metadata-free canonical encoding. UUID files live in an ignored private directory. Recorded submissions retain their files after provider errors. The frontend remains an independent sample workspace.

See [Azure API/configuration/recovery contracts](docs/azure-content-safety.md) and [verification](docs/phase-4-verification.md). Migration 20261210_0003 adds nullable decision snapshots without changing older decision meaning.

## Phase 3 persistence and reads

The model registry supplies complete metadata to Alembic. API routes call services, repositories own SQL, and internal write services own explicit short transactions. Read services construct explicit Pydantic DTOs. Phase 3 exposes database-backed submissions, decision history, latest-result analytics and pending review APIs. The frontend preview continues independently.

Users and submissions have mutable CRUD services. Policies support immutable version content and activation changes. Evidence, decisions, rewrites, review actions and audits have append/read operations. Appending a decision updates submission status atomically. Audit insertion is explicit, awaiting workflow integration.

Foreign keys restrict deletion of referenced rows. UTC-aware timestamps round-trip through a portable shared type. The eight entity tables, constraints, indexes, enums and API contracts are documented in [the database schema](docs/database-schema.md). Migration 20261210_0002 extends the baseline.

## Database invariants

- The default file is `backend/data/safeguard.db`; relative configured paths are resolved from the backend directory.
- Only persistent SQLite URLs are accepted. Foreign keys are enabled on every connection.
- Python 3.12 uses modern SQLite transaction control (`autocommit=False`). The foreign-key PRAGMA is applied outside a transaction.
- Request-scoped sessions close reliably, rolling back uncommitted work. Future writes must use explicit transaction boundaries.
- A five-second SQLite lock timeout bounds waiting; use one worker and short write transactions.
- Alembic and the application share settings and engine construction. Startup never calls `create_all` or runs migrations.
- The initial revision contains no business DDL; revision 20261210_0002 creates eight business tables. Alembic owns its version table. Readiness runs `SELECT 1` and does not assert migration currency.
- Business timestamp columns use UTC; indexes cover submission/status/owner dates, artifact history and audit entities.
- Database files and local environment files stay outside Git.

## API and operational boundaries

Liveness is independent of database connectivity. Readiness returns 503 on a database error without exposing SQL, filesystem paths, or exceptions. An outer CORS wrapper preserves allowed-origin headers on unexpected errors as well.

Logs are JSON with UTC timestamps. Access entries contain method, path, status, and duration, excluding request bodies, authorization headers, and query strings. Application failures log sanitized error types/codes without database parameters or private provider details. This is operational logging, not the future moderation audit trail.

Configuration lives in environment variables, with a backend-local `.env` convenience and a public frontend API URL. Azure endpoint/key configuration belongs exclusively on the backend. Missing credentials leave connectivity checks available and cause explicit moderation configuration errors.

The database and application use configurable URLs and normal filesystem paths; they can later run in containers without rewriting business behavior. Docker and other infrastructure are deliberately absent.

## Preview state and invariants

The workspace route-group layout mounts one `PreviewProvider`. It fetches `/preview/workspace.json` with cancellation, timeout and Zod validation. Its boundary renders loading/error/retry states; a failed fetch never becomes a silent fallback. The public landing demo has its own read-only sample context.

The fixture is the sole source of submissions, severities, sample users, policies, profile and activities. Typed reducer actions own review decisions, rewrite acceptance and settings edits. Selectors derive dashboard/history/analytics totals from the same rows, including filtered date windows. Category flags overlap; they are not exclusive shares.

- Reviewing changes only a pending selected sample and records an activity/note.
- Rewrite acceptance never changes approval or publishes text.
- Custom text never receives an unrelated fixture score.
- PNG/JPEG preparation validates size/type and decode, uses real FileReader progress and cancels stale reads on replacement/unmount.
- Profile/user edits update the same sample identity.
- Policy settings are temporary configuration examples, not a policy engine.
- Reset reloads validated fixtures and unmounts page-local editors. Refresh or leaving the workspace also discards business state.
- Business content and credentials are never written to browser storage. Only theme and sidebar preferences persist there.
- Public sample pages remain independent. Login and registration now use real backend authentication; `/live` has server-side session and role guards.

Forms reuse React Hook Form with Zod. Recharts renders trends with accessible underlying tables; category bars include visible counts. Radix owns dialog focus containment, Escape and inert background; the shared dialog handles initial and restored focus. next-themes owns appearance persistence.

These are preview contracts, not a production API schema. Future backend phases must define authoritative authentication, authorization, moderation validation, persistence and policy enforcement before accepting real submissions.

## Phase 2 UI decisions

The supplied video sets warm peach/sand, coral and frosted rounded surfaces. Light and dark themes use the same semantic tokens, locally bundled Geist and the established SafeGuard shield. The requested reference overrides general skill preferences against glass/warm palettes.

The workspace has a collapsible desktop sidebar, icon rail at tablet widths and dialog navigation on phones. Dense tables become labelled stacked rows on phones while preserving column headers for assistive technology. Status is expressed in words as well as color. Reduced motion disables entrance and scroll effects.

The landing page demonstrates the real sample selector and workflow stages, supplemented by screenshots captured from the implemented preview. No result is presented as live AI. Design evidence and intentional inspection warnings are recorded in [Phase 2 verification](docs/phase-2-verification.md).

## Historical Phase 1 UI decisions

The screen answers: **Can this browser reach SafeGuard AI's backend and database?** Its one action is retrying those checks.

The taste-skill direction was Achromatic ledger, seed `246230554`. A cool meter-like ground (`#f2f4f7`), locally bundled Geist, a shield/check mark, and small semantic status signals establish its identity. A sidebar from the dealt shell was omitted because the approved scope is one status page, without an application shell. There are no sample statistics, mock AI results, or stock photographs.

Keyboard focus, skip navigation, textual status labels, reduced-motion support, and a JavaScript-disabled explanation accompany responsive layouts at desktop, tablet, and phone widths.


## Phase 5 rewriting ownership

The live route layout owns navigation without a PreviewProvider. Its typed client validates live response evidence, cancels superseded requests, gives writes a longer bounded deadline, and retains uncertain rewrite request keys. The sample fixture store and five-second health checks remain independent.

The rewrite service owns eligibility, one guarded intent/refusal/generation call, independent safety reanalysis, attempt limits, and human decisions. The user-approved single-call design and 512-token output budget fit the limited Azure Student quota; the parser requires null candidate text on refusal and fails closed on inconsistent or truncated responses. The Azure adapter owns fixed prompts, strict JSON parsing, resource configuration, and sanitized transport errors. The repository acquires SQLite's writer lock before reservation reads; database uniqueness also protects request keys and pending attempts.

Each attempt retains original text, its source result, the exact policy snapshot, original/candidate scores, model/deployment metadata, and an outcome code. A committed pending attempt precedes network calls. Final candidate evidence/status/audit commit together; failures remain recoverable. Independent public-disclosure checks withhold unsafe, unfinished, or unverifiable candidate text on every read route. Accepted/rejected user choices update only rewrite state and append audit evidence.

There is no runtime AI fallback, automatic publication, rewrite job queue, or public authentication in Phase 5. See docs/azure-openai-rewriting.md for contracts, deployment limitations, and recovery.

## Phase 6 authentication and authorization

```mermaid
sequenceDiagram
    participant Browser
    participant Next as Next.js
    participant API as FastAPI
    participant DB as SQLite
    Browser->>API: Login with allowed Origin
    API->>DB: Reserve rate-limit attempt
    API->>API: Verify Argon2id password
    API->>DB: Store session ID and audit
    API-->>Browser: HttpOnly signed JWT cookie
    Browser->>Next: Request private page with cookie
    Next->>API: Forward cookie to /auth/me (no-store)
    API->>DB: Verify session, active user and current role
    API-->>Next: Public identity
    Next-->>Browser: Authorized live screen
    Browser->>API: Credentialed scoped read or mutation
    API->>DB: Scope owner/flagged access; atomic writes
```

`core/security.py` owns password verification and fixed JWT claims. `api/authentication.py` owns reusable CurrentUser/Staff/Admin dependencies. Auth repositories serialize SQLite credential/limit writes; services own session issuance, password-confirmed profiles and revocation. The HTTP adapter alone writes cookies. Role/status changes revoke sessions and mutating business services recheck authorization inside the transaction.

Existing Users remain the identity store. Migration 0005 adds only revocable sessions and attempt counters; no plaintext password or complete JWT is persisted. All private reads, including counts, are scoped in SQL. Image evidence stays behind the same authorization and filesystem-containment boundary. Every unsafe API request requires an allowed Origin; credentialed CORS uses exact origins. Authentication errors and private reads are not cacheable.

Review services conditionally update pending-review status, record the human decision/comment, and audit in one transaction. They preserve original Azure moderation results and decision snapshots. Administrator policy operations reuse the immutable version service. Administrator user changes deactivate accounts and protect self/last-admin access.

Next.js uses request-local cached server checks and per-page role guards. The client SessionProvider handles expired-session navigation and cross-tab logout. It contains public user fields only. HttpOnly cookies are forwarded by server rendering and sent by credentialed browser requests; JWTs never enter client storage. Sample state and live data remain separate. Detailed role rules, limits, setup, and recovery are in [the authentication runbook](docs/authentication.md).

## Phase 7 human review and aggregates

Review stages are projections of immutable ReviewAction history, not additional submission statuses. Standard review can request another reviewer or escalate; final decisions update the existing approved/blocked status. The latest action ID supplies optimistic concurrency. The write service acquires the SQLite writer lock before reading capabilities, rechecks the session/current role, and commits status, action and sanitized audit together. A requester cannot finalize their additional review; only administrators finalize escalation. Neither operation changes original AI evidence.

The review queue joins each submission with its submitter and latest original analysis/action. SQL computes stage, priority, filters and stable ordering before pagination. Source selection is shared with analytics. Missing analysis stays unknown. Staff audit reads authorize the flagged record and include only submission events plus linked rewrite IDs; unrelated login/account/policy events are excluded.

Administrator analytics aggregate original submissions and ReviewAction records. Date cohorts and missing-analysis counts are explicit. Category and risk metrics use exactly one latest original result per submission; rewrites never replace that evidence. UTC daily trends are bounded to 366 dates, including derived zero days. Reviewer metrics use action dates and retain deactivated/former staff history. The review-date index supports date-range aggregation.

Shared frontend charts now accept aggregate rows. Public sample callers derive their rows from fixtures; live callers validate actual API responses. The administrator dashboard is the existing live analytics route, with independent loading/error/retry panels and server-supplied review capabilities. A forbidden action does not expire a valid session; only authentication failure does.

Migration 20261211_0006 extends the action CHECK constraint and adds the review-date index. Existing tables, owner IDs, statuses and evidence are retained. Downgrade refuses while handoff records exist. See [the workflow runbook](docs/human-moderation.md) and [verification](docs/phase-7-verification.md).

## Phase 8 rules, safeguards, and evaluation

The existing evaluator owns category thresholds, immutable local phrase rules, and conservative text language/context routing. `PolicyRules` supplies one optional version-level list alongside the four existing category rows; every new moderation decision and rewrite captures its complete policy. Historical versions default to empty local rules without rewriting evidence. Matching positions identify captured rules without altering Azure scores.

Submissions retain language/context, a private indexed fingerprint, and an advisory duplicate flag. Matching uses normalized text or sanitized image bytes within the same owner/type and serialized creation transaction. There is no result cache or cross-owner duplicate identifier. ReviewAction feedback extends the existing atomic status/action/audit workflow and authorization/concurrency rules.

The Content Safety adapter owns strict Prompt Shields requests and Boolean parsing on the existing resource. An enabled shield precedes the single guarded OpenAI call; detection or failure withholds generation. Contract-2 evidence records shield state and checks candidate language/local rules through the shared disclosure guard. Historical contract-1 evidence retains its original interpretation. Acceptance still applies current policy.

API dependencies reserve durable moderation usage before image parsing/decoding and provider work. Rewrite reservations follow idempotency/eligibility checks. Both reuse existing attempt storage and SQLite serialization. Body deadlines, image pixel/concurrency limits, and browser headers extend existing trust boundaries without another service.

Offline evaluation separates provisional/reviewed labels, ambiguous cases, missing predictions, and provider failures. Category/language confusion metrics exclude final human-review routing. The CLI owns opt-in cloud evaluation, an eight-request smoke cap, pre-request reservations, and an exclusive checkpoint lock, with no retries or OpenAI evaluation calls. Reports are private and ignored by Git. See [the runbook](docs/phase-8-safeguards.md) and [verification](docs/phase-8-verification.md).
