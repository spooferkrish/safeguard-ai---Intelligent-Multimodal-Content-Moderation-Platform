# Azure deployment preparation

Status: **prepared, not deployed**. Phase 9 does not create Azure resources,
change DNS, publish images, or consume VM/storage credits. The existing AI
resources are used only by the separately budgeted local verification.

## Hosting decision

| Option | Decision |
| --- | --- |
| Single Linux VM + managed disk | Recommended for this SQLite release; run Compose with one backend worker. |
| App Service / Container Apps | Not selected for the current database layout. Validate storage/locking and persistence before considering them. |
| Multiple backend instances / high availability | Requires a future database and upload-storage architecture; PostgreSQL is a future migration, not part of this release. |

Use a supported Linux VM with Docker Engine and the Compose plugin. Size it from
measured runtime memory and subscription quota; do not assume student credits
make a SKU free. Build images locally instead of building Next.js on a small VM.

Store SQLite and uploads on an attached **persistent managed data disk**, formatted
with a local Linux filesystem such as ext4 and mounted at `/srv/safeguard` using
its UUID. Do not use a temporary disk, ephemeral OS storage, SMB/NFS share, or a
disk attached read/write to multiple hosts. The application currently uses its
existing SQLite journal configuration; this phase does not switch it to WAL.

References: [Azure managed disks](https://learn.microsoft.com/en-us/azure/virtual-machines/managed-disks-overview),
[attach a Linux data disk](https://learn.microsoft.com/en-us/azure/virtual-machines/linux/add-disk),
[SQLite filesystem locking risks](https://www.sqlite.org/howtocorrupt.html).

## Prepare the future host

1. Create a VM, persistent data disk, and network security rules when deployment
   is separately authorized. Restrict SSH to the operator's IP; expose only TCP
   80/443 publicly. Never open the application ports 3000/8000 or Docker's API.
2. Mount the disk at `/srv/safeguard` and create `/srv/safeguard/data`, owned by
   UID/GID 10001. Preserve the mount across reboot and verify it with `mountpoint`.
3. Put the checkout in `/opt/safeguard`; keep configuration outside the checkout
   in `/etc/safeguard`. Copy `deploy/azure.env.example` to
   `/etc/safeguard/deploy.env` and replace its example domain/endpoints.
4. Supply `JWT_SECRET`, `AZURE_CONTENT_SAFETY_KEY`, and `AZURE_OPENAI_API_KEY` as
   individual files in `/etc/safeguard/secrets`. Give backend UID 10001 read
   access and deny other users. Prefer retrieving them using a VM managed
   identity and Key Vault; no Key Vault SDK is needed in the application.
   Compose file secrets are read-only file mounts, not an encrypted secret vault.
   See [Docker Compose secret mounts](https://docs.docker.com/compose/how-tos/use-secrets/).
5. Set `PUBLIC_ORIGIN=https://your-real-domain`, matching `APP_HOST`. CORS is
   derived from that exact origin. `APP_ENV=production` and Secure cookies are
   already enforced by Compose. The verified deployment remains `safeguard-gpt`;
   retain the configured API version and student quota rather than guessing a model.

## Release procedure

- Build the frontend with the **future public origin**. `NEXT_PUBLIC_` values are
  compiled into its browser bundle; changing a runtime variable does not change
  them. The separate `INTERNAL_API_BASE_URL` remains server-only.
- Run the release tests/scans, record image IDs/digests, and transport approved
  images through an authenticated registry or `docker save`/`docker load` over
  SSH. No image upload or registry publication happens automatically in Phase 9.
- Stop the old backend before backup/migration. Back up its database, uploads,
  secrets, configuration, and image identifiers separately and verify recovery.
- With the Azure environment file and both Compose files, run the same backend
  image as a one-off migration command, then start the release:

```sh
docker compose --env-file /etc/safeguard/deploy.env \
  -f docker-compose.yml -f docker-compose.azure.yml \
  run --rm --no-deps backend python -m alembic upgrade head
docker compose --env-file /etc/safeguard/deploy.env \
  -f docker-compose.yml -f docker-compose.azure.yml \
  up -d --no-build --wait --wait-timeout 120
```

Bootstrap the first administrator interactively using the existing CLI after
migration. Never seed demonstration accounts in the deployment volume.

Point DNS at the VM only when ready. Caddy obtains and renews public certificates
for the real domain; its certificate/config volumes must survive recreation.
Do not use local test certificate exceptions or local CA certificates publicly.

## Boot and shutdown ordering

Install `deploy/docker-data.conf` as a Docker systemd drop-in and
`deploy/safeguard.service` as the application unit. Review paths first, reload
systemd, and enable the application service. The disk must mount **before Docker
restores containers**; the application unit also checks the mount point.
The Azure bind mount refuses to create a missing host data directory.

The backend checks Alembic heads before serving and uses one Uvicorn worker.
Migrations are explicit, never an automatic side effect of normal startup.
Compose dependency health checks gate startup; restart policies handle process
exit but do **not** automatically repair an unhealthy running container.

## Monitoring and operating limits

Docker rotates JSON logs at 10 MB with three files per service. The backend's
structured logs omit request bodies, cookies, authorization headers and query
strings. Proxy access logging is off; do not enable raw header/body logging.

Prepare Azure Monitor/Log Analytics collection for sanitized container logs and
VM disk metrics. Configure alerts for three consecutive readiness failures,
unexpected 5xx errors, repeated process restarts, disk free space below 20%, and
backups older than 24 hours. Track provider throttling without automatic paid
retries. Review monitoring costs before enabling these Azure resources.

This release has maintenance downtime and a single host/database failure domain.
Use encrypted off-host backups and practice restoration. Scaling the frontend
alone does not remove SQLite's single-backend constraint. See
[storage operations](storage-operations.md) for backup, rollback, and recovery.
