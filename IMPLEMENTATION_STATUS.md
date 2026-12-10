# Implementation status

**Phase 4 complete and verified on native Windows, 2026-12-10.**

## Phase 4 delivery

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

## Executed verification

- 197 automated backend tests passed.
- Two opt-in real Azure tests passed with persisted text/image results.
- All nine existing Edge service-status browser tests passed against the migrated backend.
- Ruff lint/format, strict mypy and pip dependency checks passed.
- Alembic current reports 20261210_0003. Schema-drift and SQLite integrity/foreign-key checks passed.
- Required OpenAPI routes, live readiness and decision-history reads responded successfully.
- Tracked-file and Phase 4 history scans found no configured Azure key.

See [Phase 4 verification](docs/phase-4-verification.md) and [the Azure runbook](docs/azure-content-safety.md).

Historical evidence is retained in the Phase 1–3 verification records. The Phase 2 frontend remains the labelled sample workspace by the approved Phase 4 scope.

## Operational boundaries

Use moderation APIs locally until authentication and authorization are implemented. Live requests consume Azure quota. The frontend sample forms continue local preparation and sample scenarios. Frontend API integration and Azure OpenAI rewriting await their phases.

Private images associated with recorded submissions are retained after provider failures. Interrupted processing is recovered explicitly with the backend stopped. Abrupt crashes can leave orphan uploads for operator review. No Docker or PostgreSQL was introduced.
