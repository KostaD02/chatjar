# Chatjar backups

Backups are saved to the `backups` folder next to `docker-compose.yml`. Copy them to another machine too, since they are gone when this disk is.
They include encrypted messages and images, names and password hashes, so treat them like the database itself.
Messages and images in a backup can only be read with the `ENCRYPTION_KEY` it was made with, so keep a copy of the key somewhere else.

Make one right now:

```
docker compose run --rm backup now
```

Restore one, or leave out the name to see what you have:

```
docker compose stop server
docker compose run --rm backup restore chatjar-2026-12-17T08-41-57Z.archive.gz
docker compose start server
```

The current state is saved first as `before-restore-…`, these files are never deleted on their own.
Webhook events that were waiting when the backup was made aren't sent again.

When backups stop working, `docker compose ps` shows the `backup` service as unhealthy and its log has the reason.
