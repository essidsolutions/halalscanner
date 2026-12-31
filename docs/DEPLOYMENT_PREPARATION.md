# Contabo deployment preparation

This draft is local-only and does not deploy or publish.

- Use Caddy as the HTTPS edge proxy.
- Keep PostgreSQL on a private Docker network; do not publish port 5432.
- Inject `DATABASE_URL` and `APP_ADMIN_TOKEN` from an external secret file.
- Run migrations before switching API traffic.
- Retain the previous API image and database snapshot for rollback.
- Ingest separately from request workers.
- Required placeholders: DNS zone, TLS issuer, VPS size, backup destination, encryption key.
- Live DNS, TLS, firewall and server checks remain pending owner approval.
