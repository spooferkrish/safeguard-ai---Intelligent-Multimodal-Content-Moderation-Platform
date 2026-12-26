# API reference

The authoritative request/response schemas are served by FastAPI at `/openapi.json`,
with interactive documentation at `/docs` and `/redoc`. A release snapshot is
committed as [openapi.json](openapi.json). Native API base:
`http://127.0.0.1:8000/api/v1`; default container base:
`https://localhost/api/v1`.

## Authentication and authorization

Register or log in to receive the HttpOnly `safeguard_session` cookie. Send cookies
with subsequent requests (`credentials: "include"` in browser fetch). Production
cookies require HTTPS. Unsafe requests must include an `Origin` exactly matching
the configured frontend origin; this also applies to scripts and interactive API
clients. Never pass Azure keys to the browser. Public registration cannot grant
staff roles. See [authentication](authentication.md) for the full permission matrix.

| Method | Path relative to `/api/v1` | Access / behavior |
| --- | --- | --- |
| GET | `/health`, `/ready` | Public liveness and database connectivity; no paid provider probe |
| POST | `/auth/register`, `/auth/login` | Public mutation, validated credentials and origin; sets cookie |
| GET | `/auth/providers` | Public Google availability |
| GET | `/auth/google/start`, `/auth/google/callback` | Google authorization redirect and browser-bound callback |
| POST | `/auth/google/link` | Signed in; current_password confirmation before Google linking |
| POST | `/auth/google/profile` | Google-only account; pending username change confirmed with Google |
| POST | `/auth/logout` | Revokes current session |
| GET, PATCH | `/auth/me` | Current account; profile mutation requires current password and revokes sessions |
| POST | `/moderation/text` | Signed in; text, optional language/context; creates owned record |
| POST | `/moderation/image` | Signed in; multipart `file`; validates, normalizes, stores private image |
| GET | `/submissions`, `/moderation/history` | Owner-scoped pagination and filtering |
| GET | `/submissions/{id}`, `/moderation/{id}` | Authorized evidence and decisions |
| GET | `/submissions/{id}/image` | Authorized private bytes; no static upload URL |
| POST | `/moderation/rewrite` | Owner; submission ID and UUID request key; guarded generation and revalidation |
| GET | `/moderation/{id}/rewrite` | Owner; eligibility, limits and latest validated evidence |
| POST | `/moderation/{id}/rewrite/{rewrite_id}/decision` | Owner; accept/reject; source status is preserved |
| GET | `/reviews`, `/reviews/{id}` | Staff; scoped flagged queue and evidence |
| POST | `/reviews/{id}/decision` | Staff; approve/reject/escalate/request_review with optimistic concurrency |
| GET | `/reviews/{id}/audit-logs` | Authorized per-submission audit timeline |
| GET | `/admin/users`, `/admin/submissions`, `/admin/audit-logs` | Admin; organization records |
| PATCH | `/admin/users/{id}` | Admin; role/status changes with last-admin protections |
| GET, POST | `/admin/policies` | Admin; list/publish complete immutable policy version |
| POST | `/admin/policies/{version}/activate` | Admin; activate stored version |
| GET | `/analytics/overview`, `/analytics/trends`, `/analytics/categories`, `/analytics/moderators` | Admin; database aggregates, documented filters |

## Example workflow

Using an authenticated browser at the default container origin:

```javascript
const response = await fetch("https://localhost/api/v1/moderation/text", {
  method: "POST",
  credentials: "include",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ text: "Please investigate my missing order.", language: "en" }),
});
if (!response.ok) throw new Error(`Moderation failed: ${response.status}`);
const submission = await response.json();
```

Browser Origin is supplied by the browser itself. Text analysis creates a record
with original content, four severity scores, provider identity, policy snapshot,
status and decision reason. Eligible rewriting is a separate explicit action and
can incur a model request. An ordinary safe source may be ineligible. Generate a
single UUID request key for the user's action and preserve it for recovery;
automatic retries with fresh keys can spend quota and are inappropriate.

Review mutations include `expected_review_action_id` from the latest evidence
(null for the first action), optional structured `feedback`, and comments where
required. A stale decision returns 409: reload before deciding again.

## Responses and operational limits

Lists expose `items`, `total`, `limit`, and `offset`; endpoint-specific filters
and bounds are defined in OpenAPI. Private reads are not cacheable. Typical
failure statuses are 401 (missing/expired session), 403 (role/origin), 404
(missing or inaccessible record), 409 (concurrency/state conflict), 413 (body
limit), 422 (validation), 429 (usage/rate limit), and 503 (unavailable dependency).
Do not retry provider failures automatically. Public errors omit provider keys
and raw provider bodies. A failed provider analysis never becomes an approval.

Sinhala and Tamil require human review pending evaluation. A normalized private
image is retained with its database row; unsupported images are rejected before
provider calls. Rewrites can be refused, blocked by Prompt Shields, rejected by
independent validation, or throttled by the student quota. Audit and history
retain those outcomes. No API publishes content externally.
