# CarzBot 2.0 — Permanent VPS Migration Runbook (Pre-Jan 15, 2027 Cutover)

> **Why:** The Oracle Cloud 30-day free trial expires on **Jan 22, 2027**. Complete this zero-downtime migration to a permanent, predictable-billing host (**Hetzner Cloud CX22/CX32 ~\$5–\$8/mo** or **DigitalOcean 4 GiB ~\$24/mo**) **no later than Jan 15, 2027**.

## Minimum Target Host Specs
- **OS:** Ubuntu 24.04 LTS (x86_64 or ARM64 — `Dockerfile.worker` is multi-arch)
- **RAM:** >= 4 GB (8 GB recommended for Typesense + Prefect + Redis + Bridge)
- **Disk:** >= 40 GB SSD
- **Firewall (UFW):** Allow ONLY `22/tcp`, `80/tcp`, `443/tcp`; disable/mask `rpcbind` (port `111`).

## Zero-Downtime Cutover Steps
1. **Provision Permanent VPS** (Hetzner CX22/CX32 in Nuremberg/Helsinki or DigitalOcean Frankfurt/AMS) and attach your SSH key.
2. **Copy `infra/oracle-vps/`** to `/opt/carzbot-engine/` on the new host and place production `.env` (`chmod 600 /opt/carzbot-engine/.env`, `VPS_DOMAIN=engine.<YOUR_DOMAIN>` or `<NEW_IP>.sslip.io`, plus `BACKUP_ALERT_WEBHOOK_URL`).
3. **Run Bootstrap & Restore Check:**
   ```bash
   sudo bash /opt/carzbot-engine/migrate-to-permanent-vps.sh
   ```
   The script:
   - Installs Docker + Compose plugin, configures UFW (`22/80/443` only), disables & masks `rpcbind`
   - Builds `carzbot-worker:latest` (with PostgreSQL 18 client) and starts Caddy, Typesense, Redis, Prefect 3, `carzbot-bridge` (512M), and `carzbot-worker`
   - Registers the 3 active Prefect 3 deployments (`nightly-egypt-sync`, `daily-flywheel-and-backup`, `ai-enrichment-agent`)
   - Downloads the latest `carzbot_prod.dump` + `.sha256` from S3 Bronze and verifies SHA-256 + `pg_restore --list` integrity
   - Triggers an immediate `nightly-egypt-sync` so Typesense builds `carzbot_parts_live` on the new host BEFORE any traffic shifts.
4. **Verify Health & Auth on New Host:**
   - `curl -fsS https://<NEW_HOST>/internal/health` -> `{"ok":true}`
   - `curl -fsS -H "X-CarzBot-Key: <KEY>" https://<NEW_HOST>/internal/metrics` -> `200`
   - `curl -fsS -H "X-TYPESENSE-API-KEY: <KEY>" https://<NEW_HOST>/search-engine/collections/carzbot_parts_live` -> `num_documents > 3000`
5. **Switch Vercel Production Env Vars:**
   - Update `CARZBOT_BRIDGE_URL=https://<NEW_HOST>/internal`
   - Update `TYPESENSE_URL=https://<NEW_HOST>/search-engine`
   - Redeploy Vercel Production and run `python scripts/release-gate-audit.py`.
6. **Decommission Oracle Trial VM** after 48 hours of clean monitoring on the new host.
