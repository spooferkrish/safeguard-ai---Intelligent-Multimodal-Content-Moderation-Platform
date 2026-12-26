# Product walkthrough

The authenticated `/live` workspace uses the real backend and persistent records.
Public pages open the authenticated workspace without demonstration data. Ordinary
users own their submissions; moderator and administrator actions are enforced by
the API, including private evidence reads.

| Workflow | Route | Result |
| --- | --- | --- |
| Text moderation | `/live/moderation/text` | Captures text, language/context, scores and policy evidence |
| Image moderation | `/live/moderation/image` | Validates/uploads normalized private image; retains authorized evidence |
| History and evidence | `/live/history`, `/live/submissions/{id}` | Owner-scoped stored submissions and decision history |
| Rewriting | Evidence page's rewrite action | Eligibility, guarded generation, independent validation, explicit decision |
| Human review | `/live/reviews`, `/live/reviews/{id}` | Prioritized queue, comments, feedback, escalation and additional review |
| Profile | `/live/profile` | Password-confirmed identity edits with session revocation |
| Organization dashboard | `/live/admin/analytics` | SQLite totals, trends, category distribution and reviewer activity |
| Administration | `/live/admin/users`, `/live/admin/policies` | Role/status management and immutable policy versions |
| Organization history | `/live/admin/submissions`, `/live/admin/audit-logs` | Filtered organization records and operational audit history |
| Connectivity | `/status` | Readiness, retry, outage handling and JavaScript-disabled fallback |

## Moderation and review

Azure scores hate, violence, self-harm and sexual content; severity is not a
confidence percentage. Versioned thresholds and custom phrase rules produce an
approval, review or block decision. Sinhala, Tamil, mixed/uncertain language and
context-sensitive inputs require human review pending evaluation. Duplicate
signals are owner-scoped and do not disclose another account's content.

Staff can approve, reject, escalate or request another reviewer. Comments are
required for non-approval decisions. Escalations require administrator resolution;
the requester cannot finalize their own additional-review handoff. Concurrent
decisions fail with a conflict rather than overwrite another reviewer. The
original AI evidence remains visible after human resolution.

## Guarded rewriting

Only eligible legitimate intent is rewritten. Prompt Shields screens the source
when enabled; one guarded model call returns a refusal or candidate. Independent
Content Safety validation must approve the candidate before it is displayed as
validated. Acceptance records a choice without approving or publishing the source.
Refusals, failures, request keys and usage limits are persisted.

## Screenshots

Captured from the HTTPS container browser suite on 2026-12-12 and visually reviewed
at desktop/mobile sizes. These are synthetic fixture accounts and content using
the actual API/database UI. The browser fixture uses test providers and disables
Prompt Shields; this is labelled in the comparison screenshot. The separately
recorded live Azure container check enabled and passed shields. Screenshots do
not measure provider accuracy and contain no production accounts or API keys.

![Administrator dashboard with database aggregates](screenshots/admin-dashboard.png)

The administrator dashboard combines current outcomes with original category
evidence and reviewer activity. Counts reflect the synthetic database, not static
chart samples. Dates displayed in browser locale can differ from UTC filters.

![Rewrite comparison with validation evidence](screenshots/rewrite-comparison.png)

The comparison preserves original text/status while presenting candidate scores
and user decision controls. The visible limitations explain validation boundaries.

![Mobile text form with language and context](screenshots/mobile-text.png)

The 390px layout retains visible focus, language selection, context explanation
and clear submit controls. Browser checks also cover 768px and 1440px layouts,
keyboard dialogs, navigation, themes and loading/error states.
