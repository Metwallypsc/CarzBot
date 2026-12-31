#!/usr/bin/env bash
set -euo pipefail

# CarzBot 2.0 Permanent VPS Bootstrap & Backup Verification Script
# Run as root on the target Ubuntu 24.04 VPS after copying infra/oracle-vps/* and .env into /opt/carzbot-engine

ENGINE_DIR="/opt/carzbot-engine"
cd "$ENGINE_DIR"
if [[ "${1:-}" != "--new-host" ]] || [[ -n "$(docker compose ps -q 2>/dev/null || true)" ]]; then
  echo "Only run on a new, idle VPS with --new-host." >&2
  exit 1
fi

if [[ ! -f ".env" ]]; then
  echo "ERROR: $ENGINE_DIR/.env is missing. Copy production .env (chmod 600) before running." >&2
  exit 1
fi
chmod 600 "$ENGINE_DIR/.env"

echo "[1/6] Hardening OS firewall and disabling rpcbind..."
apt-get update -y
apt-get install -y --no-install-recommends ca-certificates curl gnupg ufw
systemctl disable --now rpcbind.socket rpcbind.service 2>/dev/null || true
systemctl mask rpcbind.socket rpcbind.service 2>/dev/null || true
ufw default deny incoming
ufw default allow outgoing
ufw allow 22/tcp
ufw allow 80/tcp
ufw allow 443/tcp
ufw --force enable

echo "[2/6] Installing Docker Engine & Compose plugin if needed..."
if ! command -v docker >/dev/null 2>&1; then
  curl -fsSL https://get.docker.com | sh
  systemctl enable --now docker
fi

echo "[3/6] Starting the new host without registering production jobs..."
test -s ops_auth.caddy || { echo "Missing private ops_auth.caddy" >&2; exit 1; }
docker compose config --quiet
docker compose build carzbot-bridge
docker compose up -d
for i in {1..60}; do
  if docker compose exec -T carzbot-worker curl -fsS http://prefect-server:4200/api/health >/dev/null 2>&1; then break; fi
  sleep 2
done

echo "[4/6] Checking that the new scheduler is empty..."
docker compose exec -T carzbot-worker python - <<'PY'
import httpx
r=httpx.post("http://prefect-server:4200/api/deployments/filter",json={})
r.raise_for_status()
if r.json():
    raise SystemExit("Expected a new scheduler. Stop here to avoid overlapping jobs.")
PY

echo "[5/6] Testing recovery from S3 on isolated PG18..."
bash "$ENGINE_DIR/restore-check.sh"

echo "[6/6] Building the search index from a gated, read-only snapshot..."
docker compose exec -T carzbot-worker python - <<'PY'
from prefect import flow
from ingest_carzbot_v2 import sync_typesense_live_index

@flow(name="read-only-host-warmup")
def warmup():
    sync_typesense_live_index()

warmup()
PY
echo "New host prepared. Verify endpoints, switch traffic, then transfer scheduling per README.md."
