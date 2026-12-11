# Phase 8 implementation boundaries

Extend the existing FastAPI/SQLite and Next.js workspace; preserve historical
evidence, ownership, role checks, review concurrency, and immutable policy versions.
No new service, translation provider, automatic publication, or training pipeline.

Implementation sequence (each item is a descriptive commit):

- Record scope and verification boundaries.
- Define bounded versioned blocklist rules.
- Migrate policy settings, submission evidence, and feedback safely.
- Persist policy rules through existing administrator APIs.
- Apply conservative language and context handling.
- Detect owner-scoped exact duplicates.
- Integrate Azure Prompt Shields.
- Enforce rewrite rule and language safeguards.
- Capture structured moderator feedback.
- Bound costly API usage.
- Harden image processing and browser responses.
- Implement evaluation metrics.
- Add multilingual datasets and a bounded evaluation CLI.
- Extend moderation and policy forms.
- Display review signals and collect feedback.
- Add rendered frontend component coverage.
- Verify security, migration, and API invariants.
- Extend complete browser journeys and measure performance.
- Resolve quality and dependency findings.
- Publish verification evidence and operating limitations.

Sinhala, Tamil, mixed, and uncertain text require human review unless already
blocked. Declared language and script checks are conservative routing signals,
not a language identification model. Context never overrides a safety block.
No fabricated confidence percentages. Historical decisions are not reclassified.

Evaluation is offline first. At most eight Content Safety requests in the initial
live smoke test (six text and two shield requests); no automatic retries and no
OpenAI evaluation calls. This smoke test cannot establish language accuracy.
Sinhala/Tamil labels remain provisional until reviewed by fluent annotators.

Required proof: backend/API/database/provider tests, frontend unit/component tests,
Playwright journeys, lint/format/types, production build, dependency/security
checks, Alembic drift and SQLite preservation/integrity checks. Report only checks
actually executed. Existing uncommitted user files are outside these commits.
