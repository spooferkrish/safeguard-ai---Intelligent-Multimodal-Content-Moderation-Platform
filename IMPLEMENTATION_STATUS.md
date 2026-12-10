# Implementation status

**Phase 5 is implemented and verified with real Azure OpenAI on native Windows, 2026-12-11.**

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

Historical evidence is retained in the Phase 1ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Å“3 verification records. The Phase 2 frontend remains the labelled sample workspace by the approved Phase 4 scope.

## Operational boundaries

Use moderation APIs locally until authentication and authorization are implemented. Live requests consume Azure quota. The frontend sample forms continue local preparation and sample scenarios. Phase 5 adds the dedicated live text/rewrite integration; other sample pages remain previews.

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
