# Phase 1 verification

Verified on native Windows 11 on 2026-12-09.

## Executed proof

| Check                                        | Result                                                |
| -------------------------------------------- | ----------------------------------------------------- |
| Pytest                                       | 33 passed                                             |
| Vitest                                       | 18 passed                                             |
| Playwright in installed Microsoft Edge       | 9 passed                                              |
| Backend Ruff lint and formatting             | Passed                                                |
| Backend mypy                                 | Passed                                                |
| Python dependency consistency                | Passed                                                |
| Frontend ESLint                              | Passed                                                |
| TypeScript and Next.js route type generation | Passed                                                |
| Frontend Prettier check                      | Passed                                                |
| Next.js production build                     | Passed; homepage statically rendered                  |
| npm lockfile install dry run                 | Passed; upstream peer warnings remain                 |
| Live health and readiness                    | HTTP 200 with the specified JSON contracts            |
| Swagger                                      | Rendered successfully in ego-browser                  |
| UI production-source lint                    | Zero failures or warnings                             |
| Rendered UI inspection                       | Zero failures or warnings at 1440px, 768px, and 390px |

Backend tests use temporary SQLite files and verify migration upgrade/downgrade/upgrade, idempotent upgrade, per-connection foreign keys and lock timeout, committed-data persistence, request cleanup, and rollback of writes and DDL. Invalid environment configuration, CORS, sanitized failures, structured logs, and Swagger/OpenAPI are covered.

Frontend tests verify valid responses, schema mismatch, invalid JSON, unsafe configuration URLs, HTTP and network failures, timeout handling, and parent cancellation.

Browser tests use the real local API and database for connectivity. Browser-only interception supplies outages, pending requests, and database 503 responses. Tests verify recovery, disabled retries while pending, keyboard navigation, responsive overflow, and the no-JavaScript explanation. These simulated responses are test fixtures, never application AI results.

The final npm dependency audit reported zero vulnerabilities. Vitest fixes its test API URL explicitly so developer environment settings cannot change the fixtures. Repository line endings are normalized to LF through .gitattributes.

## Visual review

Reviewed every fold and full-page contact sheet emitted by the inspector for desktop, tablet, and phone widths.

- The largest content block answers whether the backend and database respond; Retry checks is available beside that answer.
- Both service results share one divided panel and consistent edges. The phone stacks the services and makes the primary action full width.
- Colour is limited to small status signals; a local Geist font and SafeGuard shield identify the product.
- Availability and freshness are derived from actual requests. There are no invented counts, charts, or sample product data.
- Textual status labels accompany colour; keyboard navigation and focus passed browser tests.
- No layout corrections were required after reviewing the screenshots. The deliberately limited status screen is not a moderation dashboard.

The initial source-style lint included unit-test example domains and flagged them as placeholder product data. The final audit targets production source; example domains remain appropriate test fixtures.

Ignored screenshots and the machine-readable report are in `.taste-skill/inspect/`. Test traces and screenshots are local verification artifacts, not required runtime files.

## Limits

- Browser automation covers Edge/Chromium only; Firefox and WebKit were not tested.
- The npm clean-install check was a dry run. Dependencies were installed and exercised locally; a separate fresh-machine installation was not performed.
- Some Next.js ESLint plugin peer ranges omit ESLint 10 even though the preset accepts it. npm reports warnings; installation resolution, lint, type checks, and builds pass.
- Readiness verifies SQLite connectivity, not migration currency. Only the baseline migration exists.
- Azure calls, moderation behavior, user accounts, public deployment, and load testing are outside Phase 1.
