
# MASTER PROJECT INSTRUCTION ÃƒÆ’Ã†â€™Ãƒâ€ Ã¢â‚¬â„¢ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€¦Ã‚Â¡ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã¢â‚¬Â¦ÃƒÂ¢Ã¢â€šÂ¬Ã…â€œ SAFEGUARD AI

Act as a senior software architect, full-stack engineer, AI engineer, cybersecurity engineer, and technical project manager.

I am building a professional portfolio project called **SafeGuard AI ÃƒÆ’Ã†â€™Ãƒâ€ Ã¢â‚¬â„¢ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€¦Ã‚Â¡ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã¢â‚¬Â¦ÃƒÂ¢Ã¢â€šÂ¬Ã…â€œ Intelligent Multimodal Content Moderation Platform**.

Your responsibility is to help me develop this application step by step using clean architecture, production-quality coding practices, and real AI integrations.

## 1. Project objective

Build a web-based AI content moderation platform that allows users to submit text and images for moderation.

The platform should detect potentially harmful content across four categories:

- Hate
- Violence
- Self-harm
- Sexual

It should classify content based on severity and determine whether content should be approved, sent for human review, or blocked.

The system should also support AI-assisted rewriting for eligible text submissions while preserving legitimate user intent.

## 2. Technology stack

Frontend:
- Next.js
- TypeScript
- Tailwind CSS
- shadcn/ui
- Recharts
- React Hook Form
- Zod

Backend:
- Python
- FastAPI
- Pydantic
- SQLAlchemy 2.0

Database:
- SQLite
- Alembic migrations
- Python sqlite3 driver

AI:
- Azure AI Content Safety
- Azure OpenAI

Authentication:
- JWT
- Role-Based Access Control (RBAC)
- Secure password hashing

Testing:
- Pytest
- Vitest
- Playwright

Version control:
- Git
- GitHub

Development environment:
- Windows 11
- VS Code
- Python virtual environment
- Node.js and npm

## 3. Critical development decision

Initially, develop everything natively on Windows.

DO NOT use:
- Docker
- Docker Compose
- PostgreSQL
- Kubernetes
- Unnecessary infrastructure containers

Docker will only be introduced in the final containerization phase when explicitly requested.

The application must remain containerization-ready.

## 4. Database architecture

Use SQLite with SQLAlchemy 2.0 and Alembic.

Database file:
backend/data/safeguard.db

Requirements:
- Enable SQLite foreign key constraints.
- Use proper SQLAlchemy session management.
- Implement database migrations using Alembic.
- Use UTC timestamps.
- Add appropriate indexes.
- Separate database operations from business logic.
- Use transaction handling and account for SQLite concurrent-write limitations.
- Ensure persistent database storage.
- Avoid database-specific logic where possible so future PostgreSQL migration remains straightforward.

Do not create a separate database server.

## 5. Core functionalities

1. Text moderation.
2. Image moderation.
3. Severity-based classification.
4. AI-powered safe text rewriting.
5. Revalidation of rewritten content.
6. Human moderation queue.
7. Moderator approval and rejection.
8. User authentication and authorization.
9. Submission history.
10. Analytics dashboard.
11. Audit logs.
12. Configurable moderation policies.

## 6. Architecture rules

Use a clean, modular architecture.

Frontend and backend must be independently executable.

Separate:
- API routes
- Business logic
- AI integrations
- Database models
- Data access
- Validation schemas
- Authentication
- Configuration
- Logging

Never place all application logic inside a single file.

## 7. AI integration rules

Use actual Azure AI services.

Never pretend a mock response is a real Azure AI result.

If Azure credentials are unavailable:
- Implement clearly identified development mocks only where needed.
- Keep mock and real providers separate.
- Clearly label mock results in the interface.
- Never silently fall back to mock AI in production.

Never expose Azure credentials to the frontend.

## 8. Safety rules

- Treat user submissions as untrusted input.
- Do not rewrite harmful intent into more persuasive or less detectable harmful content.
- Preserve legitimate meaning when rewriting.
- Re-analyze every generated rewrite using Content Safety.
- A safe rewrite is a suggestion, not automatic authorization to publish.
- Require human review when policy or risk requires it.
- Record moderation decisions and audit actions.

## 9. AI coding workflow

Before implementing each phase:

1. Inspect the existing repository.
2. Understand the existing architecture.
3. Identify dependencies and potential conflicts.
4. Prepare a short implementation plan.
5. Implement only the requested phase.
6. Run relevant tests.
7. Run linting and type checking.
8. Fix errors before reporting completion.

After every phase, update:

- PROJECT_CONTEXT.md
- IMPLEMENTATION_STATUS.md
- ARCHITECTURE.md
- README.md when relevant

Never delete working code without a clear reason.

Never claim that something works without executing and verifying it.

Do not move to another phase until the current phase is verified.

## 10. Final objective

Build a professional, secure, responsive, production-oriented AI moderation platform that demonstrates strong full-stack engineering, AI integration, database design, and responsible AI development.

First inspect the repository and prepare the project implementation plan. Do not start implementing all features immediately.i have 1- phase to build i will update it one by one

## Historical implementation - Phase 1

Phase 1 is implemented and verified on native Windows 11 (2026-12-09).

- Frontend: Next.js 16 App Router, React 19, TypeScript, Tailwind 4, minimal shadcn/ui, Zod, ESLint, and Prettier.
- Backend: FastAPI, Pydantic 2, SQLAlchemy 2.0, Alembic, environment settings, and structured UTC logging.
- Persistent SQLite remains at backend/data/safeguard.db, with foreign keys and explicit transactions; only the Alembic baseline exists.
- Public endpoints: GET /api/v1/health and GET /api/v1/ready; Swagger at /docs and schema at /openapi.json.
- The frontend checks actual backend/database availability with cancellation, a five-second timeout, manual retry, and accessible failure states. No AI mocks are used.
- Both applications run independently; no Docker or external database server is required.
- Verification: 33 backend tests, 18 frontend unit tests, and 9 Edge browser tests passed, alongside lint, format, type, and production-build checks.
- See README.md for Windows commands, ARCHITECTURE.md for ownership and invariants, IMPLEMENTATION_STATUS.md for completion, and docs/phase-1-verification.md for evidence and limits.

Moderation, authentication, Azure providers, business entities, and other future-phase functionality are not implemented. The original master instructions above continue to govern subsequent phases.


## Historical implementation - Phase 2

Phase 2 frontend UI/UX is implemented and verified on native Windows 11 (**2026-12-10, Asia/Colombo**). The original master instructions above still govern subsequent phases.

- All 15 page types from backend/phase_2.md exist. Root is now the landing page; the real Phase 1 connectivity checker is preserved at /status.
- The supplied ui style.mp4 informs warm peach/coral glass surfaces, responsive navigation, light/dark themes and reduced-motion-aware interactions.
- The frontend preview works without the backend. A same-origin JSON fixture is runtime-validated with Zod and loaded through a cancellable request boundary with real loading/error/retry states.
- One in-memory workspace owns sample submissions, users, profile, policy and activities. Derived selectors reconcile dashboard, queue, history, results and analytics; reset/refresh restores fixtures.
- Custom text and PNG/JPEG preparation remain local. Read progress is real file reading; no AI results or uploads are fabricated.
- Rewrite acceptance is distinct from content approval. Sample review decisions and user/profile/policy changes are explicitly temporary.
- Auth forms validate and explain preview behavior; they do not create accounts, sessions, emails or authorization. Only theme/sidebar preferences persist in browser storage.
- Added React Hook Form/Zod resolver, Recharts, next-themes, Lucide and Radix Dialog; versions are locked.
- Backend API, SQLite location, migrations and dependency requirements remain unchanged. No Docker or PostgreSQL.
- Verification: 33 backend tests, 40 frontend unit tests and 37 production-mode Edge browser tests passed, with lint, format, type, dependency and build checks.
- README.md contains Windows run commands and the route map; ARCHITECTURE.md describes ownership/invariants; IMPLEMENTATION_STATUS.md and docs/phase-2-verification.md record completion and limits.

Real authentication/RBAC, Azure moderation and rewriting, uploads, business persistence, policy enforcement, moderation audit records and deployment await their requested phases. The sample workspace must not be treated as a live moderation service.


## Historical implementation - Phase 3

Phase 3 is implemented and verified on native Windows, 2026-12-10 (Asia/Colombo). The original master instructions continue to govern subsequent phases.

- Eight business entities now persist in SQLite through SQLAlchemy models, constraints, relationships and indexes.
- Alembic revision 20261210_0002 extends the Phase 1 baseline. Startup still opens connections without altering the schema.
- Internal typed writes use repositories and service-owned transactions. Results, decisions, rewrites, reviews and audit records are appended. Decision/status changes are atomic.
- UTC timestamp adaptation is centralized. Identity normalization and input validation are enforced alongside database constraints.
- Database-backed read endpoints provide submissions/detail, moderation history, analytics and pending reviews/detail. Health/readiness contracts are preserved.
- Stable pagination, inclusive UTC date filters, explicit DTO redaction and sanitized database failures are implemented.
- The database starts empty. The Phase 2 frontend remains a sample workspace by the approved Phase 3 scope.
- A verified local SQLite backup was created before migration. Tests use temporary databases.
- Verification passed 109 backend tests, 9 frontend service-status browser tests, Ruff lint/format, strict mypy, pip check, Alembic check and live HTTP checks.
- docs/database-schema.md documents the schema, API contracts, internal services and Windows backup/migration steps. docs/phase-3-verification.md records evidence.

Authentication/RBAC, real Azure calls, uploads, workflow write APIs and frontend database integration await their respective phases. The read APIs are intended for local development until access control is implemented. No Docker or PostgreSQL was introduced.


## Historical implementation - Phase 4

Phase 4 is implemented on native Windows, 2026-12-10 (Asia/Colombo). The original master instructions continue to govern subsequent phases.

- Real Azure AI Content Safety REST API 2024-09-01 analyzes text and PNG/JPEG images across Hate, Violence, SelfHarm and Sexual.
- Explicit FourSeverityLevels requests and strict 0/2/4/6 response validation are implemented. Runtime has no mock-provider selection or fallback.
- POST moderation text/image endpoints and GET moderation detail are available. Existing decision history remains compatible.
- Explicit local operator setup owns submissions before authentication. Versioned policies default to review=4/block=6 across four categories and are administered through CLI commands.
- Processing state commits before provider work. Results, decision, snapshot, final status and audit commit atomically afterward. Failures retain safe status/audit codes and support explicit recovery.
- Migration 20261210_0003 adds nullable historical policy snapshots.
- Images have bounded request/byte/dimension validation, actual format decoding, metadata removal and private UUID storage under backend/data/uploads.
- Actual Azure values are in ignored backend/.env. The tracked example has empty credential entries. The key is absent from tracked files and Phase 4 history.
- The local database was backed up, migrated and integrity-checked. Operator/default policy setup is complete.
- Verification passed 197 automated backend tests, two separately enabled real Azure tests and nine existing Edge service-status browser tests. Ruff, mypy, pip checks, schema-drift and live API checks passed.
- docs/azure-content-safety.md provides resource/configuration setup, requests, policies, limits and recovery. docs/phase-4-verification.md records proof and limitations.
- The frontend remains the labelled sample workspace by the approved backend-only scope.

Authentication/RBAC, frontend API integration and Azure OpenAI rewriting await their phases. Backend moderation APIs are intended for local development until access control is implemented. No Docker or PostgreSQL was introduced.


## Current implementation - Phase 5

Phase 5 adds the Azure OpenAI safe rewriting engine and dedicated live text workspace on native Windows, 2026-12-11 (Asia/Colombo). Original master instructions continue to govern future phases.

- Real Azure OpenAI deployment-based Chat Completions uses one strict structured intent/refusal/rewrite response with no runtime fallback. The user approved this adaptation for a locked student quota of 1 request/minute and 1,000 tokens/minute; completions are capped at 512 tokens and truncation fails closed.
- Conservative eligibility excludes blocked/high-severity, sexual/self-harm, already-safe, ambiguous, harmful-intent, and unsupported historical cases.
- Every candidate is reanalyzed by Azure Content Safety; approval, no severity increase, and at least one reduction are required before disclosure.
- Durable attempts support idempotency, three-attempt limits, one concurrent attempt, sanitized failure persistence, offline recovery, and audit events.
- Rewrite comparison and accept/reject APIs persist human choices without publishing or changing the original moderation decision.
- A migration preserves existing records and supports null-candidate failures plus source references and uniqueness constraints.
- Separate /live routes reuse the user's existing warm glass design, themes, transitions, and responsive controls. Sample routes retain their isolated fixture state.
- Private OpenAI credentials remain in ignored backend/.env. The exact deployment safeguard-gpt is verified as gpt-4.1-mini-2025-04-14 using API version 2024-10-21. One real Azure rewrite test and a running-backend HTTP rewrite/acceptance smoke passed; hate severity fell from 2 to 0 without changing the original content or moderation status.
- Verification: 252 backend tests, 54 frontend unit tests, all 47 production Edge browser tests, and two separately enabled real Content Safety tests passed. Lint, formatting, strict typing, build, dependency, schema-drift, integrity, and credential checks passed. One additional OpenAI live test passed and remains opt-in for subsequent runs. Evidence is in docs/phase-5-verification.md; setup and limitations are in docs/azure-openai-rewriting.md.

Authentication/RBAC, public deployment, image rewriting, and conversion of other sample screens remain outside Phase 5. No Docker or PostgreSQL was introduced.

## Current implementation - Phase 6

Phase 6 implements authentication and role-based access on native Windows, 2026-12-11 (Asia/Colombo). This section supersedes earlier phase-specific statements that authentication is pending. The master instructions remain in force.

- Real registration always creates a user. Argon2id hashes and thirty-minute HS256 JWTs use the existing Users model, an HttpOnly host cookie, and SQLite session revocation. No JWT is exposed to JavaScript storage.
- The first administrator is created through an interactive local CLI, with no default password. Administrators assign roles/deactivate accounts; self and last active administrator protections apply. Current database roles govern authorization.
- Every live business API is authenticated. Users see own submissions; moderators inspect historically flagged content and review pending records; administrators manage users/policies and view organization submissions, analytics and sanitized audits. Counts and detail reads are SQL-scoped. Only owners mutate rewrites.
- Human review updates status, comments and audit atomically while preserving Azure decisions. Profile edits require the current password and revoke all sessions. Logout revokes the current session; roles, status and local password resets revoke all account sessions.
- Allowed Origin is mandatory on unsafe API requests. Credentialed CORS is exact. Login/registration throttles persist in SQLite. Run native Uvicorn with --no-proxy-headers and use 127.0.0.1 for both frontend/API.
- The labelled public sample workspace remains. Private /live pages now include text/image moderation, history, evidence, reviews, profile and administrator pages; server-side guards and role-aware navigation use actual backend identities.
- Migration 20261211_0005 adds auth_sessions/auth_attempts without reassigning historical content. A verified local backup precedes the migration. Runtime MODERATION_OPERATOR_USER_ID bypass is removed.
- Automated proof: 315 backend tests, 69 frontend unit tests, lint/types, backend formatting/dependencies and production build. Phase 6 browser cases are added; execution was prevented by automatic review rejecting the isolated frontend server launch. Do not present older browser results as Phase 6 proof.
- No new paid Azure calls are required for this authentication change. Existing safeguard-gpt configuration, one guarded call per rewrite, independent Content Safety validation and student quota remain unchanged.

Setup and recovery: docs/authentication.md. Verification and operational limits: docs/phase-6-verification.md. Email recovery, MFA, refresh tokens and public hosting are outside this phase. No Docker or PostgreSQL was introduced.

## Current implementation - Phase 7

Phase 7 extends the authenticated live workspace with complete human moderation and administrator analytics on native Windows, 2026-12-11 (Asia/Colombo). This section supersedes earlier phase-specific limits.

- ReviewAction now permits approve, reject, escalate and request_review. Derived review stages preserve existing submission statuses; approve/reject finalize approved/blocked, while handoffs remain pending. Comments are required except for approval.
- Escalations require an administrator to finalize. Additional review requires a different reviewer, even after escalation. No self-review override or reopening is available. The last observed action ID prevents stale writes; actions/status/audit commit atomically after session/role rechecks.
- Staff queues expose owner identity, latest original scores/categories, stage and priority. Filtering and priority/severity/date sorting occur in SQL before pagination. Detail shows original evidence, captured policy thresholds, only validated rewrite text, human history and submission-scoped audits.
- Administrators land on /live/admin/analytics. Overview, trends, categories and moderators endpoints aggregate real SQLite rows. Latest original evidence prevents duplication; category flags overlap; missing analysis is explicit. Dashboard defaults to thirty UTC dates. Submission statistics use creation dates; moderator statistics use action dates and retain former staff.
- Audit coverage includes submission creation and trusted local policy actions. Global audit filters remain administrator-only; scoped submission and linked-rewrite audits are staff-only. No audit mutation API exists; raw metadata/provider payloads remain withheld.
- Shared charts accept aggregate rows; public sample pages keep separate fixture-derived data and explicit labels. Warm glass styling, themes, reduced motion and keyboard navigation are retained. Mobile menu focus and cookie fixture ignore rules were corrected during baseline verification.
- Local migration 20261211_0006 preserves all ten application tables and adds handoff values/review-date indexing. A verified private backup precedes migration. Authentication credentials, owner assignments and original AI decisions are unchanged.
- Verification: 362 backend tests, 79 frontend unit tests, strict types/lint/format, production build, schema-drift and SQLite integrity/preservation checks passed. All 64 Edge browser tests passed, with reviewed screenshots at 1440/768/390 pixels; proof is recorded in docs/phase-7-verification.md. Three Azure smoke tests remain opt-in; no paid calls were performed for Phase 7.

The existing JWT signing secret and Azure configuration remain private. The real local database still needs its first administrator created through the interactive CLI; no default password/test staff accounts were added. No Docker, PostgreSQL, extra service, assignment system or automatic publication was introduced. See docs/human-moderation.md for API and transition rules.

## Current implementation - Phase 9

Phase 9 adds optional Linux containers while preserving native Windows operation.
Delivery is twenty descriptive commits after `d6a38d4`. One FastAPI worker owns
SQLite and private uploads on persistent local Linux storage. Next.js standalone
uses a public build-time browser API URL and a separate server-only internal URL.
Caddy supplies same-origin HTTPS. Backend-only file secrets preserve JWT signing
across recreation; migrations remain explicit and startup rejects an old schema.

Production persistence, private images, session continuity, RBAC/origin/proxy
boundaries and offline backup/restore were exercised on disposable labelled
volumes. The bounded live run passed with five Content Safety requests and one
guarded OpenAI request, including shields and independent revalidation. Native
data was not imported or overwritten. Portfolio/API/architecture/install and Azure
operations documentation are included. See `docs/phase-9-report.md` for final
verification and `docs/container-security.md` for unresolved scanner findings.

Azure preparation uses one Linux VM and a persistent managed disk, never ephemeral
or network-shared SQLite. No cloud resources, public deployment, registry image
publication, PostgreSQL, additional database service, or native data migration was
performed. Future public release requires addressing the recorded image findings.

## Historical implementation - Phase 8

Phase 8 extends the existing native Windows/SQLite workspace on 2026-12-11 (Asia/Colombo). Original master instructions remain in force. Delivery consists of twenty descriptive commits after `febce1a`.

- Policies publish bounded immutable local phrase rules alongside thresholds. New decisions capture complete rules and matching positions without changing Azure scores or historical evidence.
- Text language/context routes Sinhala, Tamil, mixed/uncertain content and context-bearing submissions to human review unless already blocked. Latin transliteration cannot reliably be detected; users must declare the original language. These submissions cannot receive automatic rewriting.
- Prompt Shields uses the existing Content Safety resource before the single guarded OpenAI call. Strict Boolean parsing and failure withholding preserve independent candidate validation. New disclosure checks language/captured rules; historical contract-1 evidence remains compatible.
- Exact duplicate fingerprints are private and owner/type scoped. Matches never expose another user's content or replace analysis. Structured feedback extends review actions/audits and existing authorization/concurrency checks; it does not train a model or publish policies.
- Durable moderation/rewrite limits reuse attempt storage. Uploads have body deadlines, total pixel bounds and bounded decoder waits. Browser responses add security headers while preserving origin/session protections.
- Evaluation has 24 synthetic provisional English/Sinhala/Tamil cases, category/language confusion metrics, separate failures/abstentions, and model-versus-pipeline decisions. A locked resumable CLI caps initial cloud smoke at eight Content Safety requests and no OpenAI evaluation calls.
- Eight real Content Safety requests succeeded: six analyses and two shield probes. Sinhala/Tamil violence seeds returned zero severity; reliability is not established. Prompt Shields distinguished benign/attack inputs and was enabled in private configuration; a backend restart is needed.
- The real database was backed up and migrated to `20261211_0007`. All original rows across ten existing application tables were preserved exactly; integrity, foreign keys and schema drift checks passed. Downgrade refuses to discard Phase 8 evidence.
- Verification passed 410 backend and 86 frontend unit/rendered component tests, lint/format/strict types, an isolated optimized build, dependency audits and configured-secret scans. Local 5,000-record benchmarks verify indexed duplicate lookups and bounded page queries.
- Browser verification completed on 2026-12-12 after the user manually started the correct isolated frontend build. All 70 Edge cases passed in the final fresh-database run with no retries. The keyboard test now covers language/context controls before Clear text; application code was unchanged. Screenshots at 1440/768/390 pixels were reviewed, frontend TypeScript and changed-test lint/format checks passed, and no additional Azure calls ran. Both isolated test services were stopped afterward; real data/private configuration were untouched. The main app still needs restart/rebuild.

Runbook: docs/phase-8-safeguards.md. Evidence and limits: docs/phase-8-verification.md. No new service, cloud resource, translation model, automatic training, public deployment, Docker or PostgreSQL was introduced. Existing user edits in the environment example and phase instruction files remain outside delivery commits.
