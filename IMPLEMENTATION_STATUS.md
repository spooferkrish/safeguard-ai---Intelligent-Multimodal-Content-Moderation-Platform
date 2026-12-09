# Implementation status

**Phase 3 complete and verified on native Windows, 2026-12-10.**

Phase 1 connectivity and Phase 2 frontend preview remain available.

## Phase 3 delivery

- [x] Eight persistent SQLAlchemy entities with constraints, relationships and query indexes
- [x] Central UTC timestamp handling, normalized identities and typed internal validation
- [x] Transaction-neutral repositories and service-owned CRUD/append operations
- [x] Read APIs for submissions, decision history, analytics and pending reviews
- [x] Stable pagination, UTC date filters, sanitized errors and explicit response redaction
- [x] Alembic revision 20261210_0002, fresh/baseline upgrades and temporary downgrade round trips
- [x] Local database backup, migration and schema-drift verification
- [x] CRUD, relationships, rollback, concurrency and restart-persistence verification
- [x] Updated schema, migration, architecture and Windows run documentation

## Executed verification

- 109 backend tests passed.
- Nine existing Edge service-status browser tests passed against the migrated backend.
- Ruff lint/format, strict mypy and pip check passed.
- Alembic current reports 20261210_0002. Alembic check reports no schema drift.
- Live endpoints return expected empty data, zero analytics and missing-record responses.

See [Phase 3 verification](docs/phase-3-verification.md) and [database contracts and runbook](docs/database-schema.md).

Historical Phase 2 verification passed 40 frontend unit tests and 37 browser tests. Its details remain in [Phase 2 verification](docs/phase-2-verification.md). Phase 1 evidence remains in [its verification record](docs/phase-1-verification.md).

## Operational boundaries

The local database starts empty. The frontend continues the labelled sample workflow. Only appearance/sidebar preferences persist in browser storage.

Real authentication/RBAC, Azure moderation/rewriting, uploads, public workflow writes, workflow-specific audit emission and frontend database integration await their phases. The APIs are for local development until access control is implemented. Docker, PostgreSQL and public deployment are deferred.
