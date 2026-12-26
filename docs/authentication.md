# Authentication and role access

The `/live` workspace supports password accounts and Google OpenID Connect. Provider credentials and session signing configuration stay in ignored backend configuration or backend-only secret files.

## First administrator

Stop the backend before migration and copy the SQLite database with SQLite's backup API. Keep its private image directory with any recovery backup. From `backend/`:

```powershell
.\.venv\Scripts\python.exe -m alembic upgrade head
.\.venv\Scripts\python.exe -m app.cli init-auth
.\.venv\Scripts\python.exe -m app.cli bootstrap-admin --username your-admin --email you@example.com
.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --no-proxy-headers
```

The command prompts twice for your chosen passphrase without echoing it or putting it in shell history. Use 15â€“128 Unicode characters. There is no default administrator password. Bootstrap refuses when an active administrator already exists. It also creates the complete default policy if absent. Ordinary registration always creates a `user`; an administrator grants staff roles in `/live/admin/users`.

`init-auth` generates a private signing key if none exists. It does not replace configured keys or print their values. Use a random secret of at least 32 bytes. Rotating `JWT_SECRET` invalidates every existing JWT; restart the backend afterward. Never place the key in a `NEXT_PUBLIC_` variable.

For native development, the default browser API URL follows the page hostname: `http://localhost:3000` calls `http://localhost:8000/api/v1`, and `http://127.0.0.1:3000` calls `http://127.0.0.1:8000/api/v1`. This keeps the host-only session cookie available to both applications. Explicit `NEXT_PUBLIC_API_BASE_URL` settings take precedence and must use a compatible hostname. Server-side requests use `INTERNAL_API_BASE_URL` when configured. Rebuild the frontend after changing its environment configuration.

## Credential and session flow

1. Registration validates normalized ASCII username/email and an untrimmed passphrase. Blank, NUL-containing, short and overlong passphrases are rejected. Argon2id hashes are stored in the existing Users table. Passwords never appear in responses or validation errors.
2. Login checks the hash, active account and durable attempt limits. Missing, disabled and incorrect accounts receive the same credential error. Unknown accounts still execute a password verification against a dummy hash.
3. The backend signs an HS256 JWT with issuer, audience, user ID, random session ID, issuance and expiration. The token expires after 30 minutes and is delivered only in the host-only `safeguard_session` cookie: HttpOnly, SameSite=Lax, path `/`, Secure when `APP_ENV=production`.
4. Every protected API request verifies the JWT and reads its unexpired session and active user from SQLite. Permissions use the current database role, never a role supplied by the browser or a stale JWT claim.
5. Logout deletes the current session and clears the cookie. Replaying a copied JWT fails. Profile changes, password resets and administrator role/status changes revoke all sessions for that account.

There are no refresh tokens. Expiration requires sign-in again. The frontend uses credentialed requests and forwards the HttpOnly cookie to `/auth/me` during server rendering. It never stores JWTs in JavaScript, localStorage or sessionStorage. Authentication responses and private API reads use `Cache-Control: no-store`.

`CurrentUser`, `Staff` and `Admin` dependencies protect API operations. Mutating services recheck active sessions and roles inside their write transaction. The frontend guards improve navigation; backend checks enforce the security boundary.

## Permissions

| Operation | User | Moderator | Admin |
| --- | --- | --- | --- |
| Submit text/image, read own history | Yes | Yes | Yes |
| Read another account's approved, unflagged content | No | No | Yes |
| Read content ever flagged for review/block | Own only | Yes | Yes |
| Request/accept/reject eligible rewrite | Owner only | Owner only | Owner only |
| Review pending flagged submissions and add comments | No | Yes | Yes |
| Manage users, policies, organization analytics, audit logs | No | No | Yes |

List filters and counts are scoped in SQL. Cross-owner private records return 404. Authenticated role violations return 403. Unauthorized or expired sessions return 401. Private image evidence uses an authenticated endpoint with path containment checks; no public static upload directory is mounted.

Human decisions conditionally change only a submission still awaiting review and insert the ReviewAction and audit together. A concurrent or repeated decision returns 409. Original Azure results and policy decisions remain unchanged. Comments are visible to the owner and authorized staff. Accepting a rewrite still does not approve the original submission.

Administrators deactivate accounts rather than deleting evidence. Self-demotion/deactivation and removing the last active administrator are protected. User APIs expose identity and role, never password hashes. Audit views omit raw metadata and content.

## API reference

All paths below start with `/api/v1`.

| Method | Path | Purpose |
| --- | --- | --- |
| POST | `/auth/register` | username, email, password; creates user and cookie |
| POST | `/auth/login` | email, password; creates cookie |
| POST | `/auth/logout` | Revokes current session; 204 |
| GET | `/auth/me` | Current public identity |
| PATCH | `/auth/me` | username, email, current_password; revokes all sessions |
| GET | `/submissions`, `/moderation/history` | Own paginated records |
| GET | `/submissions/{id}`, `/submissions/{id}/image` | Authorized evidence |
| GET | `/reviews`, `/reviews/{id}` | Staff queue and flagged evidence |
| POST | `/reviews/{id}/decision` | approve/reject/escalate/request_review, expected_review_action_id; comments required except approval |
| GET/PATCH | `/admin/users`, `/admin/users/{id}` | Account list / role and active status |
| GET | `/admin/submissions`, `/admin/audit-logs`, `/analytics/overview` | Administrator organization views |
| GET/POST | `/admin/policies` | List or publish complete immutable version |
| POST | `/admin/policies/{version}/activate` | Activate complete stored version |

Existing `/moderation/text`, `/moderation/image` and rewrite APIs now require the cookie and bind new submissions to its owner. Body `user_id`/`role` injection is rejected. Interactive contracts are in `/docs`.

## Origin checks and throttling

Unsafe API requests require an explicit Origin matching `CORS_ORIGINS`, including CLI/HTTP clients. CORS allows credentials with exact origins. To use a cookie file with curl, first sign in with `-c cookies.txt`, then send it with `-b cookies.txt`; include `-H "Origin: http://127.0.0.1:3000"` on each mutation. Treat that cookie file as a password and delete it afterward.

SQLite limits login to five attempts per normalized identity and thirty per client IP in fifteen minutes; registration permits five per IP. Limits persist across restarts and reserve attempts before expensive hashing. Over-limit responses are 429 with Retry-After. A process-local semaphore also bounds concurrent Argon2 work. Old attempts and expired sessions are pruned during credential flows. Attempt identities/IPs are hashed, not anonymized against guessing; protect database backups.

Run with `--no-proxy-headers` on the native loopback deployment so an arbitrary forwarded header cannot bypass IP limits. A future reverse proxy requires an explicit trusted-proxy configuration. The current application remains a local development deployment; production requires HTTPS for Secure cookies and an appropriate same-site frontend/API topology.

## Profile and recovery

`/live/profile` edits username/email only after verifying the current passphrase. Saving revokes all sessions and requires sign-in with the updated email. Roles cannot be edited through this endpoint. Logout synchronizes open tabs when BroadcastChannel is available; backend revocation is authoritative even without browser messaging.

Email recovery and MFA are outside this phase. The recovery page states this and directs users to their administrator. A trusted operator with local database access can run:

```powershell
cd backend
.\.venv\Scripts\python.exe -m app.cli reset-password --username account-name
```

This prompts for a new validated passphrase, hashes it and revokes the account's sessions. It does not reactivate a disabled account. Historical `local-moderation` is reserved and cannot sign in with its non-password placeholder; runtime operator bypass has been removed. Existing submissions retain their original owner, decisions and evidence. Administrators can inspect them; they are not silently assigned to a newly registered account.

## Database and rollback

Revision `20261211_0005` adds `auth_sessions` and `auth_attempts`, retaining all existing business records. Sessions store IDs and expiry, not JWT strings. Apply migrations explicitly; startup does not migrate.

Keep the pre-migration backup and matching private uploads. To restore it, stop both applications, restore the database from the verified backup using SQLite backup or a stopped-file copy, and restore matching code/configuration. Restoring a pre-Phase-6 database alone leaves new code without required tables. Downgrading to Phase 5 also removes its authorization boundary, so never expose that rollback publicly. Do not overwrite the database while any backend process is using it.

## Verification

See [Phase 6 verification](phase-6-verification.md) for executed checks, browser-test isolation, and remaining verification limits. The Azure deployment and its student quota are unchanged: one guarded model call per rewrite followed by independent Content Safety validation.

## Phase 7 workflow authorization

The administrator landing route is now `/live/admin/analytics`. All four analytics endpoints remain administrator-only. Review queue/detail and submission-scoped audits are staff-only. Escalated submissions require administrator finalization; requesting additional review prevents that same person from finalizing it, including after escalation. Backend checks are authoritative. Required comments and stale-action checks are documented in [human moderation](human-moderation.md).

A 403 action denial leaves the session intact. A 401 expiry/revocation ends the private client view. Role/status administration still revokes all affected account sessions. No new credentials or authentication mechanism are introduced.


## Google sign-in and linking

`Continue with Google` is available on sign-in and registration when configured.
A verified new Google account receives the User role and a generated username.
A Google identity is keyed by its subject, so later Google email changes do not
create a second account or change ownership of submissions.

When an email already belongs to a password account, sign in with that password,
open Your profile, and explicitly link Google. Confirm the current password and
select the Google account with the same email. Linking revokes existing sessions
and issues a replacement session. Google-only accounts can change their username
after fresh Google confirmation. Their stored app email is read-only and is not
automatically overwritten when the Google account email changes. Profile changes
revoke all sessions. Operators can use the existing password-reset command for
recovery. Self-service unlinking and password creation are not provided.

Configure a Google Web application OAuth client with the exact authorized URI
`http://127.0.0.1:8000/api/v1/auth/google/callback` for native development. Use
`http://127.0.0.1:3000` consistently in the browser. Backend `.env` settings are
`GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI`, and
`FRONTEND_ORIGIN`. All four must be present to enable Google. Blank settings
disable the provider. Partial settings fail validation. HTTPS is required in
production, and the callback must share the frontend hostname and scheme.
Register each environment's exact callback in Google Console. A
`redirect_uri_mismatch` error must be fixed in that console setting.

For containers, rerun `init-containers` to create the empty private
`.local/secrets/GOOGLE_CLIENT_SECRET` file, preserving existing secrets. Set its
contents privately and add the other three settings to `.local/compose.env`.
Use the deployed HTTPS origin for `FRONTEND_ORIGIN` and
`https://YOUR_HOST/api/v1/auth/google/callback` for `GOOGLE_REDIRECT_URI`.
Native credentials are never automatically copied into container configuration.
Google credentials and authorized redirect URIs must be prepared separately for
each environment.

The backend uses Authlib authorization-code exchange with PKCE and validates
Google-signed ID tokens against fixed Google JWKS endpoints. State, browser
binding, nonce, verified email, issuer, audience, expiry, and reauthentication
freshness are checked before account changes. Browser-bound flow records expire
after ten minutes and are consumed atomically once, including provider errors.
Google access/ID tokens are discarded after verification. Application access uses
the existing HttpOnly cookie and database session. Authentication query strings
and tokens are omitted from server logs.

Revision `20261226_0008` makes password hashes optional and adds
`google_identities` and `oauth_flows`. SQLite migrations rebuild the user table
inside a transaction and check foreign-key integrity before committing. Back up
the database first. Downgrade refuses when Google-only users exist. Restore the
verified pre-migration database and matching application to roll back in that case.
