# Human moderation and administrator dashboard

Phase 7 workflow and operational runbook. Native Windows and SQLite remain the deployment environment. The public sample workspace stays separate from private `/live` records.

## Review decisions

The queue contains submissions with status `review`. Original Azure results, decisions and captured policy thresholds remain immutable evidence. Human approval changes status to `approved`; rejection changes it to `blocked`. Finalized submissions cannot be reopened in this phase.

Review stages come from append-only ReviewAction records, ordered by ID. No new submission status or workflow table is needed:

| Stage | Allowed actions |
| --- | --- |
| Standard | Approve, reject, escalate, request additional review |
| Additional review | Approve/reject by another reviewer; escalate |
| Escalated | Approve/reject by an administrator |
| Finalized | Read evidence and history only |

The person requesting additional review cannot finalize the record, including after escalation. Escalation never clears that restriction. No administrator override is provided. Comments are required for reject, escalate and request_review, optional for approve, and visible to the submitter and authorized staff. Blank required comments are rejected; comments are bounded to 5,000 characters.

Every mutation includes the last observed `expected_review_action_id` (null before the first action). The service acquires the SQLite writer lock, rechecks current session/role, compares the action ID, and commits status/action/audit atomically. Stale or repeated actions return 409 and refresh the UI. Forbidden actions return 403. No write changes stored Azure evidence or rewrite acceptance.

## Queue and evidence

The queue includes submitter username/ID, original category scores, detected categories, submission date, current status, stage and priority. Escalation is urgent. Additional review, a recorded explicit sexual violence threat signal, or an original severity of at least 6 receives high priority. Other items receive normal priority. Missing analysis is shown as unavailable.

Filter by content type, category, submitter ID, stage, priority and UTC submission dates. Sort by priority, severity, oldest or newest, with ID tie breakers. The default is priority first, oldest within priority. Filtering/sorting precede bounded pagination in SQL.

Review details expose original text/private image, analysis, policy snapshot, validated rewrites and previous comments. Staff-only audit history contains only the submission and its linked rewrite events, never unrelated authentication or policy events. Unsafe candidate text and raw provider payloads remain withheld.

## Dashboard definitions

The administrator landing page is `/live/admin/analytics`. Its default range is the last 30 UTC calendar days, including today. Submission metrics use submission creation dates; moderator statistics and recent activity use action dates.

- Total: all filtered submissions, including processing/failed records.
- Approved: current status approved.
- Blocked / rejected: current status blocked, including automatic blocks and human rejections.
- Pending reviews: current status review, including additional review and escalations.
- High risk: latest original analysis has maximum severity at least 6; missing analysis is counted separately.
- Category flags: latest original category severity above zero. Categories overlap; rewrites never replace original evidence.
- Moderator totals: actual ReviewAction counts by action and reviewer, plus distinct submissions; include historical/deactivated staff activity.

Trends group submissions by UTC creation date and current status. They describe current outcomes of each date's submissions, not historical decision-time snapshots. Daily ranges are bounded to 366 days; zero days within a selected range are derived, not fabricated observations.

All four analytics endpoints are administrator-only. Existing overview fields and its unfiltered behavior remain compatible. Queries aggregate source records without multiplying submissions by result, rewrite or action history.

## Audit and operations

Retain existing event names and fill missing submission-creation and trusted CLI policy events. Audit actors are authenticated users or explicitly system actors. No audit edit/delete HTTP API is provided. Global audit browsing remains administrator-only and exposes sanitized fields.

Before local migration, stop the backend and take a verified SQLite backup. Extend the review-action constraint without deleting/reassigning business records. A downgrade containing new action values must refuse rather than discard evidence; restore the matching backup/code for rollback.

Verification must include the outstanding Phase 6 browser baseline, authenticated submission-to-decision flows, role/ownership boundaries, concurrent handoffs, exact analytics fixtures, migration preservation, and responsive keyboard-accessible screens. Azure smoke calls remain opt-in and consume the existing quota; this phase adds no provider dependency or credential.

## API contracts

Every path starts with `/api/v1`. Existing cookie, Origin and role rules apply.

| Method / path | Access and behavior |
| --- | --- |
| GET `/reviews` | Staff; Page of enriched rows with submitter, scores, detected_categories, stage and priority |
| GET `/reviews/{id}` | Staff; existing evidence plus submitter and workflow containing allowed_actions, restriction_reason and latest_review_action_id |
| POST `/reviews/{id}/decision` | Staff; action, comments, expected_review_action_id; returns refreshed detail |
| GET `/reviews/{id}/audit-logs` | Staff; authorized submission and linked rewrite events, paginated |
| GET `/analytics/overview` | Admin; existing totals/status/type/category/daily fields plus high_risk_count |
| GET `/analytics/trends` | Admin; from_date/to_date and daily items containing total/by_status |
| GET `/analytics/categories` | Admin; total_submissions, assessed_count, unassessed_count and category severity counts |
| GET `/analytics/moderators` | Admin; paginated moderators and latest ten recent_actions in the selected action-date range |
| GET `/admin/audit-logs` | Admin; sanitized paginated audit rows with actor usernames |

Queue query parameters: content_type, category, user_id, stage (standard/second_review/escalated), priority (normal/high/urgent), sort (priority/severity/oldest/newest), from_date, to_date, limit and offset. Limits are 1-100; default page size is 20. General analytics retain content_type/status/date filters. Trends default to the last thirty dates when omitted; an explicit range must be ordered and at most 366 inclusive days. Other analytics preserve unbounded dates when omitted; the dashboard sends its selected dates to every endpoint.

Global audit filters: actor_id, action_prefix (auth., submission., moderation., rewrite., review., policy., admin.), entity_type, entity_id and UTC dates, with limit/offset. Actor IDs are positive; textual identifiers are bounded. Raw metadata stays private.

For a fresh pending review, send:

```json
{"action":"request_review","comments":"Another reviewer should inspect the context.","expected_review_action_id":null}
```

For the next action, use the returned workflow.latest_review_action_id. After a handoff, a stale null ID is rejected rather than overwriting the new stage. Missing required comments produce 422; stale/finalized actions produce 409; unauthorized final decisions produce 403. If another eligible administrator is not available, a restricted escalation stays pending until one is appointed.

## Local rollout and verification

Use the existing authentication setup to create the first administrator interactively; no default password is installed. Stop the backend, take a verified SQLite backup and run `python -m alembic upgrade head` from the backend virtual environment. Restart the API and rebuild/restart the frontend on matching 127.0.0.1 hostnames. Startup never migrates automatically.

See [Phase 7 verification](phase-7-verification.md) for test commands, browser isolation and migration proof. Azure quota and guarded rewriting are unchanged. Email delivery, task assignment, external notifications and reopening are outside this phase.
