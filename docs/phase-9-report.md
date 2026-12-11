# Phase 9 implementation report

Date: **2026-12-12, Asia/Colombo**. Delivery is twenty descriptive commits after
`d6a38d4`. Azure work is deployment preparation only. Native Windows development,
the existing application layers, SQLite and all moderation/review safeguards are
preserved. No native database import or data overwrite was performed.

## 1. Implemented features

- Multi-stage frontend/backend Dockerfiles, explicit production/verification
  backend targets, small patched proxy image and appropriate build exclusions.
- Non-root application runtimes, standalone Next.js, private backend networking,
  HTTPS, readiness checks, shutdown handling and rotated logs.
- Backend-only mounted secret support and private initialization that preserves
  signing keys. Separate public browser and internal server API configuration.
- Persistent SQLite/private uploads, explicit migration startup gate and offline
  checksummed backup/restore into empty storage.
- Guarded disposable verification stacks, browser tests, persistence/recovery,
  live provider budget ledger and container security checks.
- Professional README, installation/API/feature guides, reviewed screenshots,
  architecture/ER diagrams and Azure operations preparation.

## 2. Architecture

Three services: Caddy terminates HTTPS and routes pages to Next.js and API/docs to
FastAPI. Only proxy 80/443 are published; local defaults bind loopback. Applications
run as UID 10001, with read-only roots, dropped capabilities and temporary writable
cache areas. Next.js forwards the session cookie to the private API during server
rendering. The public API URL remains compiled into the browser build.

One Uvicorn worker uses existing services/repositories/provider adapters. Only
the proxy's reserved address is trusted for forwarding headers. See
[architecture](architecture.md) and [installation](installation.md).

## 3. Database design

The eleven existing application tables retain users, revocable sessions, hashed
auth attempts, owned submissions, provider results, original policy decisions,
rewrites, human actions, versioned policies/rules and audit history. Original
evidence and policy snapshots survive human decisions. No Phase 9 business-schema
change was required; all seven Alembic revisions were applied to a fresh disposable
volume. Startup refuses an unmigrated schema rather than modifying it implicitly.

SQLite is `/app/data/safeguard.db`; normalized private images are under
`/app/data/uploads`. Both share a Linux named volume locally. Frontend/proxy do
not mount backend data. Retained volumes survive ordinary stop/down/rebuild;
`down -v` is destructive. Backup and restoration preserve matching image evidence.
See [storage operations](storage-operations.md).

## 4. Azure integrations

Actual container verification passed with **five Content Safety requests and one
OpenAI request**, within the approved six/one limits. The persistent ledger
reserved requests before sending; no paid retries occurred.

- Sinhala greeting analysis used real Content Safety and remained in human review;
  a reviewer then approved this known synthetic workflow input.
- A generated harmless PNG was uploaded, analyzed, retrieved privately and checked
  after a backend restart.
- A legitimate fixed complaint was analyzed and found eligible under unchanged
  policy. Prompt Shields passed, one guarded rewrite used deployment `safeguard-gpt`,
  and independent Content Safety validation passed.
- Persisted contract-2 evidence recorded shield and validation success. The model
  identifier returned was `gpt-4.1-mini-2025-04-14`. Acceptance preserved the original
  submission status and original evidence.

This is bounded integration proof, not a model accuracy benchmark. Sinhala/Tamil
still require human review. Private credentials/provider bodies are absent from
this report. Detailed private artifacts remain ignored in `.local/verification`.

## 5. Security measures

Secure HttpOnly SameSite cookies, database-backed roles/session revocation,
exact-origin mutation checks, private image authorization, strict request/provider
validation and independent rewrite validation remain enforced. Runtime checks
confirmed untrusted forwarding headers cannot change the client's limiter identity.
Configured secret bytes were absent from exported final images and image metadata;
frontend has no secret mounts or secret environment values. Production backend
has no development fixtures, database or pytest.

OS package upgrades and removal of unused global frontend package managers
eliminated initial critical scanner findings. **Twenty-seven high scanner findings
remain across the three runtime images (17 backend, 5 frontend, 5 proxy); none are
claimed resolved or fully exploitability triaged.** See the exact image IDs and
findings in [security verification](container-security.md). Public release is gated
on remediation or explicit assessment; these images are not vulnerability-free.

## 6. Test results

| Check | Actual result |
| --- | --- |
| Native backend regression | 417 passed, 3 opt-in provider tests skipped |
| Frontend Vitest | 87 passed across 12 files |
| Ruff lint/format, strict mypy | Passed; 78 application source files type checked |
| ESLint, TypeScript, Prettier | Passed |
| Frontend standalone and backend production builds | Built successfully in Docker |
| Compose build/up and all three health checks | Passed |
| Container browser suite | All 70 Edge cases passed again against final patched images; no retries |
| Production HTTPS, secure cookies, SSR and HTTP redirect | Passed, including patched runtime checks |
| Owner/staff/admin access, origin and proxy boundaries | Passed |
| Original decisions, human action, analytics and audit rows | Verified through production APIs and real SQLite |
| Database and private image persistence | Table/byte hashes unchanged after shutdown/start, force recreation and rebuild |
| Offline backup/restore | Restored table records and image hashes match; original database unchanged |
| Unmigrated startup refusal | Actual production image exited with Alembic head-check failure |
| Real Azure end-to-end smoke | Passed: five Safety calls, one guarded OpenAI call |
| Runtime secret/privilege/image checks | Passed |
| Production npm audit / Python package consistency | Zero npm vulnerabilities; pip check passed |
| Docker Scout high/critical scan | No critical findings; 27 unresolved high findings |
| Local/test/Azure-example Compose validation | Passed; Azure example validation creates no resource |

The ordinary three paid pytest probes stayed skipped to avoid duplicate spending;
the separate bounded container smoke supplies the actual live integration proof.
Browser fixtures use explicit test providers and temporary data; offline production
persistence fixtures use provider label `container_fixture`, not Azure claims.
Screenshots were inspected at desktop/mobile widths. Native/browser contract
parity was checked through the same existing test journeys and API services;
there was no separate paid native rerun. See [testing](testing.md).

The final patched-image browser run completed in 5.9 minutes. The disposable
browser and production verification stacks were stopped afterward; named volumes
and ignored private verification artifacts were retained for inspection. The
user's existing untracked `phase_9.md` was preserved outside the delivery commits.

## 7. Deployment status

**Local Docker verified. Azure prepared, not deployed.** No VM, disk, monitoring
resource, registry publication, DNS change or public certificate was provisioned.
The recommended future topology is one Linux VM, a persistent local-filesystem
managed data disk and one backend worker. The Azure override refuses to create a
missing bind directory, and systemd dependencies mount the disk before Docker
restores containers. HTTPS/domain, backend secret files, CORS, sanitized logging,
health checks, monitoring/alerts, backups and rollback are documented in
[Azure preparation](azure-deployment.md).

Local Caddy uses a test CA; no CA was installed into the host trust store. Explicit
test clients accepted it. Future public operation needs a real domain and trusted
certificate, and must first address the scanner findings.

## 8. Remaining issues

- Remaining image findings require vendor/advisory triage and patched upstream
  runtimes/Caddy. Runtime isolation mitigates exposure but does not fix them.
- SQLite has one writer/host and maintenance downtime. Neither high availability
  nor multi-host shared-file operation is supported.
- Student model quota remains limited. No extra paid requests or model evaluation
  were run after the authorized bounded smoke.
- Sinhala/Tamil reliability is unestablished; human review is mandatory. Model
  output remains fallible even after independent revalidation.
- External monitoring, encrypted off-host backup and actual Azure boot/disk/HTTPS
  operation require future deployment verification. Configuration is not proof of
  a working public cloud host.
- Email recovery, MFA, automatic publishing and distributed storage remain outside
  the implemented scope.

## 9. Future improvements

Prioritize image remediation, then separately authorize and verify the documented
single-VM deployment with restore/monitoring drills. Evaluate multilingual data
with reliable labels before changing review routing. If scale requires multiple
writers, plan PostgreSQL and private object storage together rather than sharing
SQLite over a network filesystem. Add account recovery/MFA as explicit later work.
