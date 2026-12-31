# Permanent host migration

Target cutover before **15 January 2027**, ahead of the reported 22 January trial expiry. Keep Oracle online through verification and rollback. Do not start a second nightly writer.

## Provision and prepare

1. The owner orders a dedicated Ubuntu 24.04 host with a predictable bill, at least 8 GiB RAM and 40 GB SSD, and SSH public-key access. Verify its SSH fingerprint through the provider console. Confirm SSH uses port 22 before enabling UFW.
2. Set a fresh engine hostname and an ops hostname. Point A records for `engine.YOUR_DOMAIN` and `ops.engine.YOUR_DOMAIN` to the new address with TTL 300. Alternatively use the new dashed IPv4 address followed by `.sslip.io` for the engine and prefix it with `ops.` for Prefect. Keep the old hostnames pointed at Oracle.
3. From this project in PowerShell set `$target` to the new login and hostname. Copy the reviewed files. Transfer the existing private `.env` and `ops_auth.caddy` directly between trusted hosts using a secure channel. Do not add either to Git. Update `VPS_DOMAIN` privately on the new host and ensure `PREFECT_API_URL` resolves to the new local server. Retain the production Neon endpoint, S3 bucket and Redis and Typesense settings. Do not import old Prefect volumes.

```powershell
ssh $target 'sudo install -d -m 700 -o "$USER" /opt/carzbot-engine'
scp -r infra/oracle-vps/worker infra/oracle-vps/docker-compose.yml infra/oracle-vps/Caddyfile infra/oracle-vps/Dockerfile.worker infra/permanent-vps-migration/*.sh "${target}:/opt/carzbot-engine/"
```

## Verify before moving traffic

On the new host, after staging passes and a fresh verified backup is available, run the following. The bootstrap refuses an already running project. The restore test uses a disposable, network-isolated PostgreSQL 18 container and a RAM-backed data directory. It never restores into Neon.

```bash
cd /opt/carzbot-engine
chmod 600 .env ops_auth.caddy
sudo bash migrate-to-permanent-vps.sh --new-host
sudo docker compose ps
sudo ufw status
```

Compare the restored counts with the backup baseline. Confirm the independent catalog gate passes and the new Typesense alias matches the expected active document count. The bootstrap performs a read-only index build and leaves production schedules on Oracle. On any failure, keep routing unchanged. Set `ENGINE` to the new hostname and run these probes.

```bash
curl -fsS "https://$ENGINE/internal/health"
curl -sS -o /dev/null -w '%{http_code}\n' "https://$ENGINE/search-engine/collections"
curl -sS -o /dev/null -w '%{http_code}\n' "https://ops.$ENGINE/"
```

Expect only the health flag, then 401 and 401. Check authenticated metrics privately. Test Vercel preview with the new engine and verify safety, search, VIN, account and mobile flows. Record the previous deployment ID and environment versions.

## Switch and roll back

1. Set Vercel Production `CARZBOT_BRIDGE_URL=https://$ENGINE/internal` and `TYPESENSE_URL=https://$ENGINE/search-engine` with the hostname substituted. Deploy the approved build and run `python scripts/release-gate-audit.py`. Retain Oracle routing for immediate rollback.
2. Away from 01:00, 02:30 and 06:00 UTC, pause the three old deployments in Prefect, wait for running jobs to finish and confirm the new worker pool is healthy. On the new host run `sudo docker compose exec -T carzbot-worker python register_schedules.py`. Verify exactly three active schedules. Test alert delivery and the first backup.
3. If checks fail, pause the new deployments, drain them, resume Oracle schedules, restore the previous Vercel environment and roll back the deployment. Verify search and backup again. Never restore production data during a routing rollback.
4. After 48 hours of clean monitoring, ask the owner to retire the trial host and confirm billing. Keep the private backup and evidence.
