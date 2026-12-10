# Phase 5 verification

Verified on native Windows 11, **2026-12-11 (Asia/Colombo)**. No dependencies, Docker, or database server were added.

## Executed checks

| Check | Result |
| --- | --- |
| Backend default suite | 252 passed, 3 cloud tests skipped by default (24.04 seconds) |
| Real Azure Content Safety text/image suite | 2 passed with temporary SQLite persistence |
| Real Azure OpenAI rewrite suite | 1 passed: one guarded model call, independent Content Safety reanalysis, persisted comparison |
| Frontend unit suite | 54 passed across 7 files |
| Production-mode Microsoft Edge suite | 47 passed in one complete run, including all 10 new live cases |
| Ruff lint and formatting | Passed |
| Strict mypy | Passed across 53 application files |
| Python dependency check | No broken requirements |
| Frontend lint, type checks, formatting, production build | Passed |
| Alembic schema drift | No new upgrade operations |
| Local SQLite integrity / foreign keys | Passed; revision 20261211_0004 |
| Credential scans | Configured keys absent from tracked files, Phase 5 patches, and browser JavaScript bundles |

The first full browser run had a sample-fixture loading timeout while other browser inspection ran. That route passed separately; the final complete 47-test run then passed without retries or test-timeout changes.

## Safety and persistence evidence

- Explicit HTTP doubles exercise Azure authentication, missing deployments, throttling, timeouts, redirects, refusals, malformed/truncated JSON, unexpected fields, and prompt/data separation. Runtime has no double-provider selection or fallback.
- Migrated SQLite integration tests cover eligibility boundaries, refusal, unsafe/no-improvement candidates, source fingerprints, stale evidence, policy changes, idempotency, concurrent reservation, three-attempt limits, and persisted human decisions.
- Failure-injection tests verify rollback and recoverable state. Offline CLI recovery records failure without making provider calls.
- Unsafe and unverified legacy text is withheld through both comparison and existing submission-detail APIs. Accepting never changes original text, original moderation results, or original status.
- Migration tests preserve a historical rewrite through upgrade/downgrade and refuse a rollback that would discard null-candidate attempts.
- A verified SQLite backup was made before migrating the local database. Backup: backend/data/backups/phase5-before-20261210T193250Z.db (UTC filename). Database files and credentials remain ignored.

## Live service evidence and limits

The actual UI submitted harmless text to the real backend and Azure Content Safety, displayed approved/all-zero scores, and disabled unnecessary rewriting. A fresh HTTP smoke after source-fingerprint hardening repeated that result with persisted submission ID 2. Health/readiness, live page HTTP responses, and all three rewrite OpenAPI paths were verified.

The user supplied the exact deployment **safeguard-gpt**. Azure verified its model as **gpt-4.1-mini-2025-04-14**, using API version **2024-10-21**. The legacy deployment-list endpoint had returned an empty list even though this exact deployment works; that listing was not authoritative for discovering the deployment name.

Azure reported **1 request/minute and 1,000 tokens/minute**. The user could not raise the quota and explicitly chose one guarded model call per rewrite. The runtime now returns either an intent refusal with no candidate or an allowed suggestion in one strict structured response. Independent Content Safety reanalysis, source binding, score-improvement checks, and human approval remain mandatory. The completion budget is 512 tokens; truncated output fails closed. No automatic paid retries or model fallbacks were introduced.

The real OpenAI integration test passed in **5.58 seconds**. A follow-up smoke through the running HTTP backend persisted submission **3**: original hate severity **2**, all other categories **0**; rewritten scores **0** in every category; validation passed. Its acceptance persisted, while the original text and original moderation status remained unchanged. The frontend live page responded with HTTP 200.

The initial personally insulting fixture was conservatively refused; that refusal was retained. The success fixture instead expresses an explicit service complaint with a missing-order/refund request. The adapter also rejects inconsistent refusal/candidate pairs, malformed text, and incomplete responses. Further requests can still receive 429 under the fixed student quota. See [deployment setup and limits](azure-openai-rewriting.md).

## Browser and visual review

Editor and comparison screens were reviewed at 1440, 768, and 390 pixels. Edge tests verify no horizontal overflow, dark theme, keyboard navigation, reduced motion, accept/reject/regenerate, reload persistence, deployment failures, and refusal to render unsafe responses. Browser test API doubles are isolated to the test runner.

The taste inspector passed at all three editor widths with explicit exceptions for the existing user-requested glass/shadow/warm-palette design: button-fx, heavy-shadow, palette-cream, and colour-sprawl. The supplied glass design takes precedence over generic skill styling rules. Screenshots were inspected; artifacts remain ignored under .taste-skill/phase5 and frontend/test-results. Ego-browser verified the real moderation path through its DOM; its screenshot capture timed out, so visual review used the inspector and Edge screenshots.

## Delivery boundaries

Phase 5 consists of exactly 20 descriptive commits after d54769b. No commit title uses progress fractions. Native backend and production frontend are independently running on 127.0.0.1:8000 and 127.0.0.1:3000.

Authentication/RBAC and public deployment remain outside this phase. The system is a local operator workspace. Model judgments and category scores cannot guarantee intent or meaning preservation; suggestions require human review and never publish automatically.
