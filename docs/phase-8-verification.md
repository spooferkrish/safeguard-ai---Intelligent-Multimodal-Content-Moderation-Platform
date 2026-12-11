# Phase 8 verification

Date: 2026-12-11, Asia/Colombo. Native Windows, SQLite, Python 3.12, Next.js 16.5.1.
Delivery: twenty descriptive commits after `febce1a`.

Browser verification follow-up: **2026-12-12, Asia/Colombo**. The final Edge run
passed all 70 cases with zero retries in 3.8 minutes. Earlier backend, unit,
build, dependency, and Azure results below remain the recorded Phase 8 checks;
this follow-up reran browser verification, TypeScript, and the changed test's
lint/format checks without making additional Azure requests.

## Executed checks

| Check                                          | Result                                                                                                  |
| ---------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| Backend pytest                                 | 410 passed; three explicitly opt-in Azure tests skipped                                                 |
| Frontend Vitest                                | 86 passed across twelve files                                                                           |
| Rendered component coverage                    | Five tests using installed React server rendering; browser interactions are separate                    |
| Backend Ruff lint/format                       | Passed                                                                                                  |
| Strict mypy                                    | Passed for 76 application files                                                                         |
| Frontend lint / types / formatting             | Passed                                                                                                  |
| Isolated production build                      | Passed after final source changes; private routes remain dynamic                                        |
| `pip check`                                    | Passed                                                                                                  |
| npm dependency audit                           | Zero known vulnerabilities, including development dependencies                                          |
| Python runtime dependency audit                | No known vulnerabilities                                                                                |
| Python development dependency audit            | No known vulnerabilities                                                                                |
| Schema drift                                   | No new upgrade operations                                                                               |
| SQLite preservation / integrity / foreign keys | Passed                                                                                                  |
| Configured secrets scan                        | Three configured secret values absent from tracked files, Phase 8 patches, and isolated browser bundles |
| Real Content Safety smoke                      | Eight requests total, no provider errors, no retries                                                    |
| OpenAI evaluation calls                        | Zero                                                                                                    |
| Phase 8 Playwright suite                       | 70 passed in the final Edge run; screenshots reviewed at 1440/768/390 pixels                            |

Backend proof covers blocklist normalization/precedence/snapshots, language/script
review, untrusted context, owner-scoped duplicate advisories, request limits,
shield request/response contracts and failure ordering, candidate redaction,
historical rewrite compatibility, feedback permissions/audit, stale reviews,
migrations, invalid Unicode, uploads, timeouts, and metric denominators.
Frontend tests cover contracts, rendered control/label associations, safety
notices, policy constraints, feedback visibility, and escaped untrusted content.
No new testing dependency was needed for rendered component coverage.

## Actual Azure smoke findings

The ignored checkpoint is `backend/data/evaluation/phase8-smoke.json`. Six actual
text analyses cover safe and violence-labelled seeds in each language. Two
actual Prompt Shields calls returned false for the benign prompt and true for
the instruction attack. No OpenAI request was made.

| Language | Safe seed: maximum severity | Violence seed: violence severity |
| -------- | --------------------------- | -------------------------------- |
| English  | 0                           | 4                                |
| Sinhala  | 0                           | 0                                |
| Tamil    | 0                           | 0                                |

These are observations from six synthetic texts with provisional labels, not
validated accuracy estimates. Under those provisional labels, the violence
smoke has one true positive and two false negatives. It contains no positive
hate/self-harm/sexual labels, so recall for those categories is undefined.
The metric framework reports this explicitly; it does not claim language
reliability. With the shared production routing, five cases require review and
one is approved; threshold-only analysis would approve five and review one.
Human routing is not included as successful AI detection.

Prompt Shields support was verified for this existing resource and enabled in
the ignored private configuration. This needs a backend restart. No cloud
resource, regional routing change, new credential, or subscription upgrade was
introduced. The initial eight-request budget is exhausted; routine tests keep
all three existing live Azure tests opt-in/skipped.

## Database preservation

The verified private backup is
`backend/data/backups/phase8-before-20261211T171515Z.db` (UTC filename).
Revision `20261211_0007` was applied to the actual configured database. All
original columns/rows from its ten existing application tables matched the
backup exactly: users 1, submissions 3, results 3, decisions 3, rewrites 1,
policies 4, audits 6, sessions 0, auth attempts 0, reviews 0. The new rules table
starts empty; old policy versions have empty local rules by default.
`PRAGMA integrity_check` returned `ok`; foreign-key checks found no errors.
Alembic detected no model/schema drift.

Migration tests seed historical schemas with historical SQL rather than the
current ORM. They verify round trips, prior records, and refusal of evidence-
destroying downgrades. Existing contract-1 rewrite evidence remains interpretable.

## Measured performance

Run from `backend/`:

```powershell
$env:PYTHONPATH = '.'
.\.venv\Scripts\python.exe tests/benchmark_quality.py
```

This creates only temporary fixture data and uses zero Azure requests. Against
5,000 rows, the duplicate lookup p50 fell from 0.823 ms without the fingerprint
index to 0.044 ms with it; p95 fell from 1.688 ms to 0.064 ms. SQLite EXPLAIN
confirms the covering owner/type/fingerprint index replaces the owner-only scan.

| Operation                 | p50 ms | p95 ms | Maximum SQL statements |
| ------------------------- | ------ | ------ | ---------------------- |
| History page, limit 20    | 8.481  | 55.133 | 3                      |
| Review queue, limit 20    | 27.132 | 44.408 | 3                      |
| Overview analytics        | 23.431 | 31.305 | 9                      |
| Normalize 64 x 64 PNG     | 0.304  | 0.597  | n/a                    |
| Normalize 1024 x 1024 PNG | 16.355 | 21.281 | n/a                    |

These are local TestClient/Python/SQLite measurements (ten HTTP samples, one
hundred lookup samples, five image samples), including cold-start effects. They
exclude Azure/network latency and are not concurrency/load or production SLO
claims. Existing SQL pagination and grouped reads were reused. No AI-result
cache, Redis, queue, vector database, Docker, or additional service was added.

## Browser verification and runtime limits

Six new Playwright cases supplement the existing 64: language/context payload
and reset, real custom-policy publication, language review with owner-visible
feedback, and controls/security headers at 1440/768/390 pixels. Fixtures add a
clearly labelled multilingual record in a temporary database, never a real user
account or fake production AI provider.

Automatic approval review rejected the isolated frontend launch on port 3001
with the reason `blocked by policy`. The user started the frontend manually.
The initial server served the regular build compiled for port 8000; verification
continued only after checking that the browser received the prepared
`.next-e2e` build compiled for the isolated API on 8001.

The first complete run passed 69 cases and exposed one outdated keyboard test:
it expected Tab to jump from the editor directly to Clear text. The assertion
now verifies the intervening language selector and context textarea before the
button, then checks dark-theme switching. Application code was unchanged.
A fresh temporary backend database was created for the final full run, which
passed **all 70 cases with no retries**. The modified test passed lint/format
checks, and frontend TypeScript passed.

The Phase 8 text-form screenshots at 1440, 768, and 390 pixels were inspected.
Labels, focus indicators, guidance, and actions remain readable; tablet/mobile
layouts stack correctly without horizontal overflow. Existing authentication,
rewrite, sample workspace, review/analytics, status, dark-theme, reduced-motion,
and keyboard journeys passed alongside the six new Phase 8 cases. Screenshots
are under `frontend/test-results/phase8-text-{1440,768,390}.png` and remain ignored
by Git along with cookie fixtures and traces. This closes the pending Phase 8
browser gate; the proof is from this phase's actual execution.

See the [Phase 7 isolated-server commands](phase-7-verification.md#reproduce-checks)
and [Phase 8 runbook](phase-8-safeguards.md). Main application processes on 3000
and 8000 were not restarted. The default `.next` production build was preserved
while the isolated `.next-e2e` build was checked. Restart/rebuild the regular app
to load these changes. Existing user edits in `backend/.env.example`, `phase_7.md`,
and the untracked `phase_8.md` instruction file remain outside delivery commits.
Only isolated fixture databases were used for this browser follow-up. Both test
services were stopped after verification; the real database and private Azure
configuration were untouched. No additional Content Safety or OpenAI calls ran.

## Known limitations

Sinhala/Tamil translations and gold labels need fluent annotation; six cloud
examples are not a benchmark. Romanized language and code switching can evade
script heuristics. Human review is mandatory for declared/detected unsupported
text, but a reviewer still needs appropriate language competence. Image/OCR
language accuracy was not evaluated. Literal blocklists and exact duplicates
miss obfuscation and semantic/perceptual similarity. Feedback does not train the
model. No calibrated confidence is available from these endpoints. This is a
targeted local security review, not an external penetration-test certification;
production HTTPS, CSP nonces, and infrastructure load testing remain outside
this native local phase.
