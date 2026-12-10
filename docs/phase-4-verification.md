# Phase 4 verification

Verified on native Windows, 2026-12-10, Asia/Colombo.

## Executed checks

- 197 automated backend tests passed. The two live tests are skipped in the ordinary run by default.
- Both opt-in real Azure tests passed, covering one harmless text request and one neutral PNG request.
- Live tests persisted results, decisions, snapshots and audit data through the normal API and verified saved results after application shutdown.
- Ruff lint/format, strict mypy and pip dependency checks passed.
- A verified local SQLite backup preceded migration from 20261210_0002 to 20261210_0003.
- Alembic check reported no new operations. SQLite integrity and foreign-key checks passed.
- Explicit CLI setup configured the local operator and default four-category policy in the development database.
- Live HTTP checks verified readiness, moderation history and the required OpenAPI routes.
- All nine existing Edge service-status browser tests passed against the migrated backend.
- A scan of tracked files and Phase 4 commit history found no configured Azure key.

## Covered behavior

Tests cover provider request shape, supported severity scales, malformed/duplicate/missing category responses, credential failures, rate limits, timeout/network errors, policy boundaries and precedence, publication/activation, incomplete policy rejection and in-flight policy changes.

Image tests cover real decoding, format spoofing, corrupt/truncated content, dimensions, animation, decompression errors, encoded-size limits, metadata removal, palette preservation, UUID filenames and private storage.

API tests verify atomic results/decisions/status/audits, rollback after injected persistence failure, recorded provider failures, file cleanup/retention, storage failures, duplicate uploads, body limits including chunked transfers, origin restrictions, POST CORS and interrupted-request recovery. Safe logging preserves operational context while omitting sensitive values.

## Limits

Live tests use harmless samples, so they confirm connectivity, response contracts and persistence rather than measure classifier accuracy. Exact live scores are not asserted beyond supported scale membership.

The frontend remains the sample workspace by the approved scope. Authentication/RBAC, frontend integration and Azure OpenAI rewriting await their respective phases. Moderation APIs are intended for local development. Uploads belonging to recorded submissions are retained, including failed requests. Abrupt crashes can leave unrecorded files requiring operator review.

The [Azure runbook](azure-content-safety.md) contains setup, configuration, limits, API and recovery instructions.
