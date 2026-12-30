#!/usr/bin/env bash
set -euo pipefail

# CarzBot 2.0 Permanent VPS Bootstrap & Backup Verification Script
# Run as root on the target Ubuntu 24.04 VPS after copying infra/oracle-vps/* and .env into /opt/carzbot-engine

ENGINE_DIR="/opt/carzbot-engine"
cd "$ENGINE_DIR"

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
ufw --force reset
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

echo "[3/6] Building and starting CarzBot container stack..."
docker compose build carzbot-bridge
docker compose up -d
sleep 8

echo "[4/6] Registering the 3 active Prefect 3 deployments..."
docker exec carzbot-engine-carzbot-worker-1 python3 /app/register_schedules.py

echo "[5/6] Verifying latest S3 PG18 backup + SHA-256 + pg_restore TOC..."
docker exec carzbot-engine-carzbot-worker-1 python3 - <<'PY'
import boto3, hashlib, os, subprocess, tempfile
from pathlib import Path

s3 = boto3.client("s3", region_name=os.environ.get("AWS_REGION", "us-east-1"))
bucket = os.environ["S3_BRONZE_BUCKET"]
resp = s3.list_objects_v2(Bucket=bucket, Prefix="backups/")
dumps = sorted([o["Key"] for o in resp.get("Contents", []) if o["Key"].endswith("/carzbot_prod.dump")])
assert dumps, "No carzbot_prod.dump found in S3 Bronze!"
latest = dumps[-1]
sha_key = latest + ".sha256"
expected_sha = s3.get_object(Bucket=bucket, Key=sha_key)["Body"].read().decode().split()[0]

with tempfile.TemporaryDirectory() as td:
    local = Path(td) / "carzbot_prod.dump"
    s3.download_file(bucket, latest, str(local))
    actual_sha = hashlib.sha256(local.read_bytes()).hexdigest()
    assert actual_sha == expected_sha, f"SHA-256 mismatch: {actual_sha} != {expected_sha}"
    toc = subprocess.run(["pg_restore", "--list", str(local)], capture_output=True, text=True, check=True)
    obj_cnt = sum(1 for ln in toc.stdout.splitlines() if ln.strip() and not ln.lstrip().startswith(";"))
    assert obj_cnt >= 100, f"Unexpectedly small TOC: {obj_cnt}"
    print(f"BACKUP RESTORE VERIFIED: {latest} ({local.stat().st_size} bytes, {obj_cnt} TOC objects, sha256={actual_sha[:12]}...)")
PY

echo "[6/6] Running initial Typesense sync & 9-check quality gate..."
docker exec carzbot-engine-carzbot-worker-1 python3 /app/ingest_carzbot_v2.py

echo "DONE! Verify https://<NEW_HOST>/internal/health and update Vercel CARZBOT_BRIDGE_URL + TYPESENSE_URL."
