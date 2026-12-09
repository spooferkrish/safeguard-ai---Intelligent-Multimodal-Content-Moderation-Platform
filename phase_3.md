# PHASE 3 – BACKEND FOUNDATION AND SQLITE DATABASE

Implement the backend using FastAPI, SQLAlchemy 2.0, Alembic, and SQLite.

## 1. Database configuration

Database:
backend/data/safeguard.db

Use:
- SQLite
- SQLAlchemy 2.0
- Alembic
- Python sqlite3

Do not use PostgreSQL or Docker.

Ensure the data directory is created automatically if missing.

Configure:
- SQLite foreign keys.
- Connection management.
- Session lifecycle.
- Transaction handling.
- UTC timestamps.
- Appropriate indexes.
- Database constraints.

Account for SQLite's limited concurrent-write capacity.

## 2. Database models

Create the following entities:

### Users
- id
- username
- email
- password_hash
- role
- is_active
- created_at
- updated_at

### Submissions
- id
- user_id
- content_type
- original_text
- image_path
- status
- created_at
- updated_at

### ModerationResults
- id
- submission_id
- hate_severity
- violence_severity
- self_harm_severity
- sexual_severity
- provider
- raw_result
- created_at

### ModerationDecisions
- id
- submission_id
- decision
- reason
- policy_version
- created_at

### AIRewrites
- id
- submission_id
- original_text
- rewritten_text
- validation_result
- rewrite_status
- created_at

### ReviewActions
- id
- submission_id
- moderator_id
- action
- comments
- created_at

### AuditLogs
- id
- user_id
- action
- entity_type
- entity_id
- metadata
- created_at

### ModerationPolicies
- id
- policy_name
- category
- thresholds
- is_active
- created_at
- updated_at

Review and improve the schema where necessary.

## 3. Database architecture

Implement:
- SQLAlchemy models.
- Pydantic schemas.
- Repository layer.
- Service layer.
- Database session dependency.
- Alembic migrations.

Never put SQL queries directly inside API route handlers.

## 4. API endpoints

Prepare:
- GET /api/v1/health
- GET /api/v1/submissions
- GET /api/v1/submissions/{id}
- GET /api/v1/moderation/history
- GET /api/v1/analytics/overview
- GET /api/v1/reviews
- GET /api/v1/reviews/{id}

Implement appropriate pagination, validation, and error handling.

## 5. SQLite migration readiness

Keep database-specific functionality isolated.

Avoid unnecessary SQLite-specific SQL.

Design SQLAlchemy models so migration to PostgreSQL in the future is practical.

## 6. Verification

- Create database successfully.
- Run Alembic migrations.
- Test CRUD operations.
- Test relationships and foreign keys.
- Test transaction rollback.
- Verify persistence after backend restart.
- Test invalid data handling.

Do not proceed until the database works correctly.

Document the database schema and migration instructions.