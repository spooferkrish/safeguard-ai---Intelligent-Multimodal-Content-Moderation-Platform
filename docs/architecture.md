# Architecture and data model

SafeGuard AI keeps presentation, HTTP authorization, application services, provider
adapters, and SQLAlchemy persistence separate. Native Windows development still
runs Next.js and FastAPI independently. Containers package the same applications.

```mermaid
flowchart LR
  Browser[Browser] -->|HTTPS, secure session cookie| Caddy[Caddy reverse proxy]
  Caddy -->|pages| Next[Next.js standalone]
  Caddy -->|/api/v1 and API docs| API[FastAPI: one worker]
  Next -->|server-only internal URL, forwarded cookie| API
  API --> Services[Authorization and moderation services]
  Services --> SQLite[(SQLite: /app/data/safeguard.db)]
  Services --> Uploads[Private uploads: /app/data/uploads]
  Services -->|text, images, shields, revalidation| Safety[Azure AI Content Safety]
  Services -->|one guarded request per rewrite| OpenAI[Azure OpenAI deployment]
  Secrets[Read-only mounted secret files] --> API
```

Only the proxy publishes host ports. Backend and frontend run as UID 10001 with
read-only roots and dropped capabilities. The backend trusts forwarding headers
only from the proxy's reserved address. Browser API configuration is public and
compiled into the frontend; the internal server URL and secret files never belong
in browser bundles. Caddy terminates TLS; production cookies remain Secure.

The API commits provider evidence and the policy snapshot before exposing a
decision. Human actions append records rather than replace original evidence.
Rewrites preserve the original submission, pass eligibility and Prompt Shields,
use one guarded model call, and require independent Content Safety validation.
Acceptance records a user decision; it does not publish or approve the source.

## Database ER diagram

The diagram shows the original eleven application tables. Google authentication adds
`google_identities` (unique subject per user) and short-lived `oauth_flows`. Alembic maintains a separate revision
table. Diagram edges represent actual foreign keys, not JSON references.

```mermaid
erDiagram
  users ||--o{ auth_sessions : authenticates
  users ||--o{ submissions : owns
  users ||--o{ review_actions : performs
  users |o--o{ audit_logs : attributed_to
  submissions ||--o{ moderation_results : analyzes
  submissions ||--o{ moderation_decisions : decides
  submissions ||--o{ ai_rewrites : rewrites
  submissions ||--o{ review_actions : reviews
  moderation_results |o--o{ ai_rewrites : source_evidence
  users {
    int id PK
    string username UK
    string email UK
    string password_hash
    string role
    boolean is_active
  }
  auth_sessions {
    string id PK
    int user_id FK
    datetime expires_at
  }
  auth_attempts {
    int id PK
    string kind
    string identity_hash
    string client_hash
    datetime created_at
  }
  submissions {
    int id PK
    int user_id FK
    string content_type
    string original_text
    string image_path
    string status
    string language
    string context
    string fingerprint
    boolean duplicate_detected
  }
  moderation_results {
    int id PK
    int submission_id FK
    int hate_severity
    int violence_severity
    int self_harm_severity
    int sexual_severity
    string provider
    json raw_result
  }
  moderation_decisions {
    int id PK
    int submission_id FK
    string decision
    string reason
    string policy_version
    json policy_snapshot
  }
  ai_rewrites {
    int id PK
    int submission_id FK
    int source_result_id FK
    string request_key
    string original_text
    string rewritten_text
    string rewrite_status
    json validation_result
  }
  review_actions {
    int id PK
    int submission_id FK
    int moderator_id FK
    string action
    string comments
    json feedback
  }
  audit_logs {
    int id PK
    int user_id FK
    string action
    string entity_type
    string entity_id
    json metadata
  }
  moderation_policies {
    int id PK
    string policy_version
    string category
    json thresholds
    boolean is_active
  }
  policy_rules {
    string version PK
    json blocklist
  }
```

Policy categories are unique within a version. `policy_rules.version` is a logical
version association; it is not a foreign key to the category rows. Decisions retain
their own immutable snapshots. Auth attempts store keyed identity/client hashes
rather than raw addresses. UTC timestamps and database constraints are shared
across the existing models. Restrictive foreign keys protect retained evidence;
there is no cascading content deletion endpoint.

SQLite and uploads share a persistent Linux volume. One backend process owns
writes; there is no separate database container. The Azure preparation uses one VM
and an ext4 managed data disk. Horizontal writers require a future database and
private object-storage migration. See [storage operations](storage-operations.md)
and [Azure deployment preparation](azure-deployment.md).
