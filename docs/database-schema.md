# Phase 3 database schema

SQLite lives at backend/data/safeguard.db. SQLAlchemy models and Alembic revision 20261210_0002 define eight business tables. Use Python sqlite3, native Windows execution and one backend worker.

## Entities

Every entity has a positive integer id and UTC created_at. Users, submissions and policies also have updated_at.

| Table                | Additional fields and relationships                                                                |
| -------------------- | -------------------------------------------------------------------------------------------------- |
| users                | Unique normalized username/email, password_hash, role, is_active                                   |
| submissions          | user_id Ã¢â€ â€™ users, content_type, original_text, image_path, status                                   |
| moderation_results   | submission_id Ã¢â€ â€™ submissions, four severities, provider, raw_result JSON                            |
| moderation_decisions | submission_id Ã¢â€ â€™ submissions, decision, reason, policy_version                                      |
| ai_rewrites          | submission_id Ã¢â€ â€™ submissions, original_text, rewritten_text, validation_result JSON, rewrite_status |
| review_actions       | submission_id Ã¢â€ â€™ submissions, moderator_id Ã¢â€ â€™ users, action, comments                                |
| audit_logs           | Nullable user_id Ã¢â€ â€™ users, action, entity_type, entity_id, metadata JSON                            |
| moderation_policies  | policy_name, policy_version, category, thresholds JSON, is_active                                  |

A submission retains multiple results, decisions, rewrites and review actions. Foreign keys restrict deletion of referenced rows, including loaded ORM relationships. Audit actors can be null for system events. Audit entity IDs are descriptive identifiers.

Indexes serve submission date/status/owner queries, artifact submission/date lookups and audit entity/date queries. Date indexes include ID as a stable ordering tie-breaker.

## Domain contracts

- Roles are admin, moderator, user.
- Content types are text, image.
- Submission statuses are pending, processing, approved, review, blocked, failed.
- Decisions are approved, review, blocked. Review actions are approve, reject.
- Rewrite statuses are pending_validation, validated, rejected, accepted, failed.
- Categories are hate, violence, self-harm, sexual.
- Severities are strict integers from 0 through 7. A category flag means the latest stored severity exceeds zero.
- Text requires nonblank original content of at most 5,000 Unicode code points and no image path. Original/rewrite text retains whitespace. Images require a normalized relative path and no original text.
- Identity inputs are trimmed, lowercased ASCII without whitespace. Emails validate local/domain structure. Database normalization checks and unique indexes enforce uniqueness. Internationalized identity rules can be revisited with authentication.
- Internal user services accept an already-produced opaque password hash. Password hashing is assigned to the authentication phase.
- Policy thresholds contain review and block values in 0Ã¢â‚¬â€œ7, with review Ã¢â€°Â¤ block. The policy_version/category pair is unique.
- Policy version identifiers group category records logically. Decisions retain the identifier. There is no per-category policy foreign key on a decision. Services preserve version content and prevent deletion after a decision uses the version.
- SQLite CHECK constraints enforce positive IDs, enums, content consistency, nonblank context and severity bounds. Pydantic also validates lengths, path safety, threshold structure and input types.

SQLite columns store naive UTC. The shared timestamp type requires aware input, normalizes it to UTC and restores UTC on retrieval. Public timestamps serialize with a UTC suffix. Python model defaults generate creation/update timestamps.

## Layers and internal writes

Repositories own SQL and flush without committing. Services validate internal inputs and own one explicit transaction per write operation.

Use a fresh Session with expire_on_commit=False for write service calls. Finish any earlier read transaction first. Exceptions roll back the entire operation. SQLAlchemy rollback expires ORM instances, so retain primitive IDs before retrying after failure.

Users/submissions have create, read, replacement-update and deletion operations. Policies have create/read, activation updates and deletion of unused versions. Evidence, decisions, rewrites, review actions and audit records have append/read behavior. A decision append updates submission status atomically. Rewrites retain their source text and never change approval. Review actors must be active admins/moderators.

Service writes are internal Python operations. Audit insertion is explicit. Workflow-specific audit emission, policy evaluation, review execution and public write APIs arrive with their respective features. The audit model maps its SQL metadata column to event_metadata in Python.

## Read API

| Route under /api/v1      | Response                                            |
| ------------------------ | --------------------------------------------------- |
| /health                  | Existing liveness contract                          |
| /ready                   | Existing database-connectivity contract             |
| /submissions             | Paginated summaries                                 |
| /submissions/{record_id} | Content, image availability and related artifacts   |
| /moderation/history      | Paginated decision events with submission summaries |
| /analytics/overview      | Aggregated overview                                 |
| /reviews                 | Paginated submissions currently in review           |
| /reviews/{record_id}     | Pending review detail using the submission ID       |

Lists return items, total, limit, offset. Limit defaults to 20 and ranges from 1Ã¢â‚¬â€œ100. Offset is nonnegative. IDs and offsets are bounded to signed 64-bit SQLite bind values. Lists sort newest first by creation time/ID, while review queues sort oldest first. Detail artifact arrays sort chronologically.

The shared query contract includes from_date, to_date, status, content_type, decision, limit and offset. Dates filter submission creation, including both endpoints in UTC. Reversed/invalid dates and invalid enums return 422. Decision filtering applies to history. Status/content type apply to submission-based reads. Pagination applies to lists. Review reads always require status review.

History has one row per decision event. Analytics counts submissions once and calculates category counts using the latest result ordered by result creation time/ID. Categories overlap. Unassessed means no stored result. Daily trends include dates with submissions in the filtered dataset. Empty data yields zero counts and an empty trend.

Responses exclude password hashes, filesystem paths, raw provider/validation payloads and audit metadata. Missing records return 404. Database operational failures return sanitized 503 responses, conflicts return 409, and unexpected failures retain sanitized 500 responses. Existing CORS contracts are preserved.

These APIs are intended for local development until authentication and authorization arrive. The frontend continues its labelled sample workflow.

## Windows migrations and recovery

Run from backend/ with the server stopped. Back up an existing configured SQLite database before upgrading. The following backup command uses sqlite3's backup API and prints its destination.

```powershell
.\.venv\Scripts\python.exe -c "import sqlite3; from pathlib import Path; from datetime import datetime, UTC; from sqlalchemy.engine import make_url; from app.core.config import Settings; p=Path(make_url(Settings().database_url).database); b=p.parent/'backups'/('safeguard-'+datetime.now(UTC).strftime('%Y%m%dT%H%M%S%fZ')+'.db'); b.parent.mkdir(parents=True, exist_ok=True); src=sqlite3.connect(p); dst=sqlite3.connect(b); src.backup(dst); assert dst.execute('PRAGMA integrity_check').fetchone()[0]=='ok'; dst.close(); src.close(); print(b)"
.\.venv\Scripts\python.exe -m alembic upgrade head
.\.venv\Scripts\python.exe -m alembic current
.\.venv\Scripts\python.exe -m alembic check
.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

For a fresh installation, run upgrade head directly. The migration creates empty tables. Startup creates the directory and opens connections. Readiness checks connectivity rather than migration currency.

Downgrading to the Phase 1 baseline drops the business tables and their data. Test downgrade/re-upgrade only on disposable databases. For data recovery, stop the backend and restore a verified backup before restarting.

Keep write transactions short and use one worker. The five-second busy timeout bounds contention. No automatic write retries occur. Portable integer, JSON, string, foreign-key and CHECK types keep future migration practical. SQLite connection behavior and timestamp adaptation remain centralized.

## Phase 4 extension

Revision 20261210_0003 adds nullable policy_snapshot JSON to moderation_decisions. Older records retain null. New real moderation decisions store their captured policy version and category thresholds. Phase 4 adds atomic moderation writes, explicit local operator setup and policy-publication CLI commands, documented in [the Azure runbook](azure-content-safety.md). Existing Phase 3 read APIs remain available.


## Phase 5 extension

Revision `20261211_0004` allows null candidate text for pending/refused/failed attempts and adds nullable `source_result_id` and per-submission UUID `request_key` evidence. Historical rows remain unchanged. A unique request key prevents duplicate paid work, while a partial unique index and serialized reservations prevent simultaneous pending attempts. Rewrite workflow status and human decisions are mutable; their audit events remain append-only.

The `validation_result` JSON records the original and candidate scores, policy snapshot, deployment/API/model metadata, validation flag, and safe outcome code. New original text analyses retain a fingerprint in private result metadata. Rewriting requires that fingerprint to match the current text. Generated scores do not enter the original's moderation result history. Public read DTOs withhold unvalidated or unverifiable candidate text, including historical alternatives.

See [the rewrite runbook](azure-openai-rewriting.md) for migration rollback protection, recovery, and public comparison contracts.

## Phase 6 session storage

Revision `20261211_0005` adds two tables without altering Users or historical business rows:

| Table | Fields and indexes |
| --- | --- |
| auth_sessions | UUID string primary key, user_id foreign key with RESTRICT, expires_at, created_at; user/expiry indexes |
| auth_attempts | Integer primary key, kind, SHA-256 identity_hash/client_hash, created_at; kind/identity/time, kind/client/time and expiry indexes |

The database now has ten application tables and Alembic's version table. Session IDs identify revocable JWTs; complete JWT strings and plaintext passphrases are not stored. Argon2id hashes occupy Users.password_hash. Auth attempts persist limits across process restarts; pruning removes expired sessions and attempts older than a day during credential requests. SQLite serializes credential reservations and account changes before protected writes. See [authentication architecture](authentication.md).

## Phase 7 review actions

Revision `20261211_0006` extends the ReviewAction CHECK constraint to approve, reject, escalate and request_review; it adds `ix_reviews_date(created_at, id)`. All historical rows and existing indexes/foreign keys remain intact. No workflow/status table is added. Current stages derive from the latest immutable action; a pending additional-review requester remains excluded after escalation.

The ten application tables remain unchanged in count. Migration downgrade refuses if new handoff actions exist, preserving evidence instead of dropping it. The local pre-migration backup is named in [Phase 7 verification](phase-7-verification.md). Backups remain private and outside Git.
