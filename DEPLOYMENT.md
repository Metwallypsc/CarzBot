# Deployment and recovery

Production is on hold. Never deploy or merge without owner approval. Develop on a dedicated branch, review all remote worker drift and keep environment secrets out of Git. Use separate preview and production databases, auth origins, cookies, mail and index endpoints. Register the exact Google callback for each environment. Keep Caddy configuration, volumes and HTTPS intact.

Before a risky change, take a fresh PostgreSQL 18 custom dump, verify the stored checksum and restore into an isolated database with no production traffic. Compare counts and run the catalog gate read-only. The 1 January daily dump (1,360,550 bytes) passed SHA-256 readback and pg_restore with no errors into local PostgreSQL 18. It restored 6,674 groups, 24,189 fitments and two users. No production recovery was invoked.

On incident, freeze affected writes with operator approval. Repoint Vercel to the last approved build, restore the previous worker image and configuration, keep persistent volumes and verify index alias compatibility. For data loss, restore to a new isolated branch using pg_restore --no-owner --no-privileges, verify evidence and row counts, reconcile later writes and obtain approval before switching connection URLs. Never overwrite the only live copy. Validate HTTPS, /api/health, provider discovery, staff access, quota and the next scheduled run.
