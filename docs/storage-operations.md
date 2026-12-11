# Storage, backup, and recovery

The backend owns `/app/data/safeguard.db` and `/app/data/uploads`. Local Compose
uses a Linux named volume, not the native Windows database or an NTFS bind mount.
The Azure preparation override uses a local-filesystem managed-disk directory.
UID/GID 10001 needs write permission. Frontend and proxy cannot mount backend data.

Normal `docker compose stop`, restart, image rebuild, and `down` retain named
volumes. **`down -v` deletes named data/certificate volumes**; it is not a normal
shutdown or upgrade command. Never run two backend instances against one database.

## Initial setup and migrations

Initialize private configuration using the native backend CLI, then build images.
Run the backend's Alembic command as a one-off service **before** `up`. Docker
creates a fresh named volume from the image's owned data directory. Verify UID
10001 can write it. If an externally provisioned volume has different ownership,
correct ownership once while the backend is stopped; do not run the application
as root or apply permissive world-writable modes.

Startup runs `alembic current --check-heads` and refuses an absent/outdated schema.
It does not upgrade or reset the database. Bootstrap is an interactive first-use
operation; the generated JWT file remains unchanged across initialization/restart.

## Consistent private backup

Stop backend writes first, including native development if importing its data.
The archive uses SQLite's backup API, validates the database, captures private
images, verifies referenced image availability, and records SHA-256 checksums.
It never includes JWT/Azure secret files and refuses to overwrite an archive.

For local Compose, from the repository root:

```powershell
docker compose --env-file .local/compose.env stop backend
docker compose --env-file .local/compose.env run --rm --no-deps backend python -m app.cli backup-storage /app/data/backups/pre-upgrade.tar.gz
docker compose --env-file .local/compose.env up -d --wait
```

For Azure, include the Azure environment file and override as in the deployment
guide. Copy verified backups to encrypted off-host storage; a backup only on the
same disk is not disaster recovery. Protect archives as private user content.

## Restore and rollback

`restore-storage ARCHIVE EMPTY_DIRECTORY` validates archive paths, regular-file
membership, checksums, SQLite integrity and foreign keys before copying anything.
It refuses a nonempty destination. Keep the old volume/directory and image version
until recovery is proven. Never extract an untrusted archive over live data.

Restore into a new empty data directory/volume while the backend is stopped.
Verify row counts, ownership, migration revision, image hashes, and readiness.
Point the backend at that recovered storage and a matching application image.
For Azure, switch `AZURE_DATA_DIRECTORY` to the verified recovered directory on
the managed disk; retain the previous directory instead of overwriting it.

Restoring older authentication state can restore old sessions. Revoke restored
sessions or rotate the JWT secret and require sign-in after recovery. Ordinary
restarts must not regenerate that secret. Keep keys in a separate protected
secret store; database backups are not a secret-management replacement.

## Native-data import

Import is opt-in. Stop the native backend, create and verify its database/upload
archive using the native CLI, and restore to a **new** container data volume.
Do not bind the active native database into Docker or run both backends against
it. Check Alembic revision and integrity before switching. Phase 9 verification
uses disposable synthetic volumes and never performs this import automatically.
