# Container security verification

Checked 2026-12-12. The application containers run as UID 10001, with read-only
roots, all capabilities dropped, no published ports and no-new-privileges. The
proxy publishes only loopback 80/443 locally, has a read-only root and only the
capability to bind its ports. Backend data and secret files are not mounted into
the frontend. Only the proxy's reserved IP is trusted for forwarding headers.

Actual checks confirmed Secure/HttpOnly/SameSite cookies, exact-origin mutation
rejection, owner/staff/admin authorization, and identical client identity despite
forged public forwarding headers. Production backend images contain no test
fixtures, database or pytest. Final filesystem exports, image configuration and
history were scanned for the actual configured container secret bytes; no match
was found. This byte scan is not a general secret detector or an attestation that
every build layer was inspected. Keep the explicit `.dockerignore` exclusions and
whitelisted backend COPY instructions.

## Dependency findings and fixes

Docker Scout 1.27.0 scanned the three local runtime images for high/critical
findings. The initial counts were backend 22, frontend 44, proxy 15. The initial
frontend and proxy scans each included a critical finding. Runtime OS updates
and removal of unused global npm/Yarn tooling reduced the final findings to:

| Image | High | Critical |
| --- | ---: | ---: |
| Backend | 17 | 0 |
| Frontend | 5 | 0 |
| Proxy | 5 | 0 |

Exact image IDs, package versions, CVE identifiers and scanner fix suggestions are
in [the findings artifact](phase-9-security-findings.json). The production npm
lockfile audit reported zero vulnerabilities. That does not cover the operating
system, globally installed tools or the Caddy binary.

The remaining scanner findings are **unresolved and not fully exploitability
triaged**. Some are marked unfixed for Debian bookworm; scanner package matches
can also require validation against vendor advisories. The proxy includes Go
dependencies for which Scout suggests newer versions. The checked official
`caddy:2-alpine` manifest was unchanged; rebuilding it with package upgrades cannot
replace libraries statically compiled into its binary. Alpine's configured 3.24
repository still offered musl 1.2.6-r3 and busybox 1.37.0-r32, below Scout's listed
fix versions. No cross-release package mixing or custom Caddy binary was introduced.

**Public release remains gated on patching or explicitly assessing these findings.**
Do not describe these images as vulnerability-free or internet deployment as
approved. Track refreshed supported base images and patched upstream Caddy,
rebuild, rescan and rerun the relevant runtime checks. Non-root operation and
private networking reduce exposure; they do not resolve the findings.

Base manifests are pinned, while security package upgrades resolve at build time.
Release image IDs record the actual verified output. Rebuild with refreshed package
indexes before a future release; a cached build alone does not fetch new patches.

## Monitoring and recovery boundaries

Application/proxy health checks and rotated structured stdout logs are configured.
Provider errors are sanitized. Future Azure alerts, encrypted off-host backup,
certificate checks and external availability monitoring are documented in the
deployment guide; no paid monitoring resources were provisioned. Image/data
backups contain private information even though they omit Azure/JWT key files.
Secure them independently of the Git checkout.
