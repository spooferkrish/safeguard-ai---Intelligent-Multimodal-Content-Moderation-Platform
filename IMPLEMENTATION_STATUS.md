# Implementation status

**Phase 9 containerization and deployment preparation are implemented, 2026-12-12.**
Native Windows operation remains supported. See the [Phase 9 report](docs/phase-9-report.md)
for executed checks, the bounded Azure run, and unresolved image security findings.
Azure is prepared only; no public deployment or resources were created.

Historical Phase 7 verification is retained below and in
[its report](docs/phase-7-verification.md).

## Historical Phase 4 delivery

- [x] Real Azure Content Safety text/image integration with supported four-level scores
- [x] Validated private configuration and managed HTTP client lifecycle
- [x] Versioned configurable thresholds, atomic activation and captured decision snapshots
- [x] Explicit local operator setup before authentication
- [x] Live moderation POST APIs, moderation detail and compatible decision history
- [x] Bounded PNG/JPEG validation, metadata removal and private UUID storage
- [x] Atomic result/decision/status/audit persistence and sanitized provider errors
- [x] Explicit interrupted-request recovery
- [x] Migration 20261210_0003, verified backup and local setup
- [x] Resource setup, API, configuration, policy and recovery documentation

## Historical Phase 4 verification

- 197 automated backend tests passed.
- Two opt-in real Azure tests passed with persisted text/image results.
- All nine existing Edge service-status browser tests passed against the migrated backend.
- Ruff lint/format, strict mypy and pip dependency checks passed.
- Alembic current reports 20261210_0003. Schema-drift and SQLite integrity/foreign-key checks passed.
- Required OpenAPI routes, live readiness and decision-history reads responded successfully.
- Tracked-file and Phase 4 history scans found no configured Azure key.

See [Phase 4 verification](docs/phase-4-verification.md) and [the Azure runbook](docs/azure-content-safety.md).

Historical evidence is retained in the Phase 1ÃƒÆ’Ã†â€™Ãƒâ€ Ã¢â‚¬â„¢ÃƒÆ’Ã¢â‚¬Â ÃƒÂ¢Ã¢â€šÂ¬Ã¢â€žÂ¢ÃƒÆ’Ã†â€™ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â‚¬Å¾Ã‚Â¢ÃƒÆ’Ã†â€™Ãƒâ€ Ã¢â‚¬â„¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€¦Ã‚Â¡ÃƒÆ’Ã†â€™ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã†â€™Ãƒâ€ Ã¢â‚¬â„¢ÃƒÆ’Ã¢â‚¬Â ÃƒÂ¢Ã¢â€šÂ¬Ã¢â€žÂ¢ÃƒÆ’Ã†â€™ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã†â€™Ãƒâ€ Ã¢â‚¬â„¢ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€¦Ã‚Â¡ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã†â€™ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â¦ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â¡ÃƒÆ’Ã†â€™Ãƒâ€ Ã¢â‚¬â„¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€¦Ã‚Â¡ÃƒÆ’Ã†â€™ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã†â€™Ãƒâ€ Ã¢â‚¬â„¢ÃƒÆ’Ã¢â‚¬Â ÃƒÂ¢Ã¢â€šÂ¬Ã¢â€žÂ¢ÃƒÆ’Ã†â€™ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã†â€™Ãƒâ€ Ã¢â‚¬â„¢ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã¢â‚¬Â¦Ãƒâ€šÃ‚Â¡ÃƒÆ’Ã†â€™ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã†â€™Ãƒâ€ Ã¢â‚¬â„¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â¦ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã¢â‚¬Â¦ÃƒÂ¢Ã¢â€šÂ¬Ã…â€œ3 verification records. The Phase 2 frontend remains the labelled sample workspace by the approved Phase 4 scope.

## Operational boundaries

Use the application locally. Phase 6 protects all live business APIs with real sessions and roles. Live requests consume Azure quota. Public sample pages retain local preparation and sample scenarios; private `/live` pages load actual stored data.

Private images associated with recorded submissions are retained after provider failures. Interrupted processing is recovered explicitly with the backend stopped. Abrupt crashes can leave orphan uploads for operator review. No Docker or PostgreSQL was introduced.


## Phase 5 delivery

- [x] Strict Azure OpenAI adapter, intent refusal, and independent Content Safety validation
- [x] Recoverable attempts, idempotency, concurrency limits, source/policy evidence, and audits
- [x] Rewrite/comparison/decision APIs with unsafe-text redaction on every read path
- [x] Separate responsive live text and comparison screens; persisted accept/reject decisions
- [x] SQLite backup and migration 20261211_0004; no schema drift
- [x] Setup, policy, API, recovery, and limitation documentation
- [x] Real Azure OpenAI rewriting verified with safeguard-gpt / GPT-4.1-mini (2025-04-14)

Current verification is recorded in [Phase 5 verification](docs/phase-5-verification.md). The earlier sections retain Phase 4 evidence; their frontend-only boundaries describe that historical phase.


## Current Phase 5 verification

- Backend: 252 tests passed; three cloud tests are skipped by default.

- Frontend: 54 unit tests and all 47 production-mode Edge browser tests passed.
- Two opt-in real Azure Content Safety text/image tests passed. Real UI and HTTP moderation smoke checks passed.
- Ruff, formatting, strict mypy, dependency checks, frontend lint/types/build, SQLite integrity, and schema-drift checks passed.
- Configured credentials are absent from tracked files, Phase 5 patches, and browser bundles.
- One opt-in real Azure OpenAI integration test passed. The live HTTP workflow verified severity reduction, persistence, and acceptance without changing original content/status.
- Student quota is 1 request/minute and 1,000 tokens/minute. The user approved one guarded model call per rewrite; safety reanalysis and human approval remain mandatory.

## Phase 6 delivery

- [x] Registration, Argon2id hashing, login, fixed-expiry JWT cookies and database-backed logout revocation
- [x] Durable credential throttles, Origin validation, exact credentialed CORS and sanitized validation errors
- [x] Backend user/moderator/admin authorization, SQL-scoped counts/details and private image evidence
- [x] Atomic human review/comments/audit, administrator account controls and immutable policy publishing
- [x] Real account forms, protected role-aware navigation, profile confirmation and live role workspaces
- [x] Explicit first-admin/password-reset CLI and removal of runtime operator bypass
- [x] Verified local backup, migration 20261211_0005 and schema-drift check
- [x] Authentication architecture, setup, recovery and verification documentation

Phase 6 delivery-time verification: 315 backend tests and 69 frontend unit tests passed; three Azure tests remain opt-in. Backend lint, formatting, strict types, frontend lint/types and a production build passed. New browser cases are implemented but have not been run: automatic approval review rejected starting the isolated frontend test server. Historical Phase 5 browser results above do not verify Phase 6.

No real administrator was provisioned with a default password. The project owner must run the interactive bootstrap command with their chosen passphrase. Azure credentials and deployment configuration remain private and unchanged.

## Phase 7 delivery

- [x] Enriched SQL-filtered queue: owner, type, scores, detected categories, stage, priority and stable sorting
- [x] Approve/reject/escalate/additional-review workflow, required comments and optimistic action-ID checks
- [x] Administrator-only escalation resolution and different-reviewer enforcement, including after escalation
- [x] Original evidence, recorded policy thresholds, redacted rewrites, review history and scoped audits
- [x] Real administrator dashboard, bounded UTC trends, category severity distribution and moderator activity APIs
- [x] Shared data-driven charts, role landing/navigation, responsive review controls and global audit filters
- [x] Submission creation and trusted CLI policy/recovery audit coverage; no audit mutation API
- [x] Migration 20261211_0006, verified local backup, exact preservation of all ten existing application tables
- [x] Backend suite: 362 passed, three Azure calls opt-in/skipped; strict types/lint/format passed
- [x] Frontend unit suite: 79 passed; types/lint and optimized build passed

The Phase 6 browser baseline was completed before feature work: 54 full-run passes plus two passing focused fixes. All 64 Phase 7 Edge browser tests passed. Dashboard screenshots at 1440, 768 and 390 pixels were reviewed. The full evidence is in the phase-specific verification document. No paid Azure calls or new cloud resources were introduced.

Final runtime note: the backend is running on 8000 and the production frontend build passed. Automatic approval review rejected starting the main frontend on 3000 (`blocked by policy`); use the documented manual start command. All 64 isolated Edge tests passed before the test servers were stopped. Existing user edits in the environment example and phase instruction file were preserved.

## Phase 8 implementation and verification

- [x] Immutable phrase rules, policy history, and captured rule positions
- [x] Sinhala/Tamil/uncertain text routing and untrusted reviewer context
- [x] Strict Prompt Shields before the existing guarded rewrite call
- [x] Candidate rule/language checks and compatible historical disclosure
- [x] Owner-scoped exact duplicate advisories; every submission still analyzed
- [x] Structured feedback committed with review decisions and audit
- [x] Durable costly-operation limits, bounded image decoding, and security headers
- [x] Three-language provisional datasets, offline metrics, and resumable smoke CLI
- [x] Verified backup, migration 0007, original-row preservation and integrity checks
- [x] 410 backend and 86 frontend unit/rendered component tests; lint/types/build passed
- [x] npm/Python runtime/development audits: no known vulnerabilities; configured secrets absent from tracked files/history/bundles
- [x] Eight real Content Safety requests; zero provider errors or OpenAI evaluation calls
- [x] Local 5,000-record performance measurements and SQL-plan verification
- [x] All 70 Playwright Edge cases passed; Phase 8 screenshots inspected at 1440/768/390 pixels (2026-12-12)

Browser follow-up on 2026-12-12 closed the remaining quality gate. After the user manually started the correct isolated frontend build, the first complete run exposed one outdated keyboard assertion. It now covers the new language/context tab order; all 70 cases passed in the final fresh-database run with no retries. Frontend TypeScript and changed-test lint/format checks passed. Screenshots retain the existing glass design and fit desktop, tablet, and mobile. Both isolated test services were stopped afterward; no additional Azure calls or real-data changes occurred. The main app still needs restart/rebuild to load the delivered code and private shield setting.

Sinhala/Tamil violence smoke seeds returned zero severity, reinforcing mandatory human review. Dataset labels remain provisional; no language reliability or calibrated confidence is claimed. See [the verification report](docs/phase-8-verification.md) for exact proof, spending limits, performance, and remaining restrictions. No Docker, PostgreSQL, new cloud resource, automatic training, or publication was introduced.
