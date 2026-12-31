#!/usr/bin/env bash
# Rehearse recovery using a disposable, network-isolated PG18 cluster and RAM-backed storage.
set -euo pipefail
cd /opt/carzbot-engine
name="carzbot-restore-check-$$"
docker run --name "$name" --network none --rm --detach --memory 1g \
  --tmpfs /var/lib/postgresql:rw,size=640m --log-driver none \
  -e POSTGRES_HOST_AUTH_METHOD=trust postgres:18-alpine -c listen_addresses='' >/dev/null
trap 'docker rm -f "$name" >/dev/null 2>&1 || true' EXIT
for i in {1..60}; do
  if docker exec "$name" sh -c 'test "$(cat /proc/1/comm)" = postgres && pg_isready -U postgres' >/dev/null; then break; fi
  sleep 1
done
docker exec "$name" pg_isready -U postgres >/dev/null
docker compose exec -T carzbot-worker python - "${1:-}" <<'PY' | docker exec -i "$name" pg_restore -U postgres -d postgres --exit-on-error --no-owner --no-privileges 2>/dev/null
import boto3, hashlib, os, sys, tempfile, shutil, re
s3 = boto3.client("s3", region_name=os.environ.get("AWS_REGION","us-east-1"))
bucket = os.environ["S3_BRONZE_BUCKET"]
key = sys.argv[1]
if not key:
    pages = s3.get_paginator("list_objects_v2").paginate(Bucket=bucket, Prefix="backups/")
    backups = (o for page in pages for o in page.get("Contents", [])
               if re.fullmatch(r"backups/\d{4}-\d{2}-\d{2}/carzbot_prod.dump", o["Key"]))
    key = max(backups, key=lambda o:o["LastModified"])["Key"]
if not re.fullmatch(r"backups/(?:preflight/)?[0-9TZ-]+/carzbot_prod.dump",key):
    sys.exit("Invalid backup path")
expected = s3.get_object(Bucket=bucket,Key=key+".sha256")["Body"].read().decode().split()[0]
with tempfile.TemporaryFile() as f:
    s3.download_fileobj(bucket,key,f)
    f.seek(0)
    sha = hashlib.sha256()
    for block in iter(lambda:f.read(1048576),b""): sha.update(block)
    if not f.tell() or sha.hexdigest()!=expected:
        sys.exit("Invalid S3 checksum")
    print(key, f.tell(), sha.hexdigest(),file=sys.stderr)
    f.seek(0)
    shutil.copyfileobj(f,sys.stdout.buffer)
PY
docker exec "$name" psql -v ON_ERROR_STOP=1 -U postgres -d postgres -c \
  "SELECT (SELECT count(*) FROM carzbot_v2.part_groups) AS groups,
          (SELECT count(*) FROM carzbot_v2.vehicle_fitments) AS fitments,
          (SELECT count(*) FROM carzbot_v2.part_numbers) AS numbers,
          (SELECT count(*) FROM public.users) AS users"
