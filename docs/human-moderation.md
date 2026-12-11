# Human moderation and administrator dashboard

Phase 7 implementation contract. Native Windows and SQLite remain the deployment environment. The public sample workspace stays separate from private `/live` records.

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

The queue includes submitter username/ID, original category scores, detected categories, submission date, current status, stage and priority. Priority is urgent for escalation, high for additional review or maximum original severity at least 6, otherwise normal. Missing analysis is shown as unavailable rather than safe.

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
