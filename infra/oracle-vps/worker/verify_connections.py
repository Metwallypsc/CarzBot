"""
End-to-end cloud connectivity smoke test run inside Oracle VPS carzbot-worker.
Verifies: Redis + Typesense + Prefect API + AWS S3 Bronze/Media + AWS Bedrock Nova Lite + DuckDB.
Never prints secrets.
"""
import json
import os
import sys
from datetime import datetime, timezone

import boto3
import duckdb
import httpx
import redis


def main() -> int:
    results = {}

    # 1. DuckDB check
    ver = duckdb.sql("SELECT version()").fetchall()[0][0]
    results["duckdb"] = {"ok": True, "version": ver}

    # 2. Redis check
    rc = redis.Redis(
        host="redis",
        port=6379,
        password=os.environ["REDIS_PASSWORD"],
        decode_responses=True,
    )
    results["redis"] = {"ok": bool(rc.ping())}

    # 3. Typesense check
    ts = httpx.get(
        "http://typesense:8108/health",
        headers={"X-TYPESENSE-API-KEY": os.environ["TYPESENSE_API_KEY"]},
        timeout=5,
    )
    results["typesense"] = {"ok": ts.status_code == 200, "body": ts.json()}

    # 4. Prefect Server check
    pf = httpx.get("http://prefect-server:4200/api/health", timeout=5)
    results["prefect"] = {"ok": pf.status_code == 200, "body": pf.text.strip()}

    # 5. AWS S3 Bronze + Media check
    region = os.environ.get("AWS_REGION", "us-east-1")
    bronze_bucket = os.environ["S3_BRONZE_BUCKET"]
    media_bucket = os.environ["S3_MEDIA_BUCKET"]
    s3 = boto3.client("s3", region_name=region)

    heartbeat = {
        "source": "oracle-vps-carzbot-engine",
        "timestamp_utc": datetime.now(timezone.utc).isoformat(),
        "status": "connected",
        "duckdb_version": ver,
    }
    s3.put_object(
        Bucket=bronze_bucket,
        Key="manifests/oracle_vps_heartbeat.json",
        Body=json.dumps(heartbeat, indent=2).encode("utf-8"),
        ContentType="application/json",
    )
    media_head = s3.head_bucket(Bucket=media_bucket)
    results["aws_s3"] = {
        "ok": True,
        "bronze_bucket": bronze_bucket,
        "media_bucket": media_bucket,
        "media_status": media_head["ResponseMetadata"]["HTTPStatusCode"],
    }

    # 6. AWS Bedrock Nova Lite check
    bedrock = boto3.client("bedrock-runtime", region_name=region)
    model_id = os.environ.get("BEDROCK_MODEL_ID", "amazon.nova-lite-v1:0")
    resp = bedrock.converse(
        modelId=model_id,
        messages=[
            {
                "role": "user",
                "content": [
                    {
                        "text": (
                            "Return ONLY compact JSON with keys {part_category, vehicle_hint} for Egyptian slang: "
                            "'تيل فرامل امامي هيونداي النترا MD 2016'"
                        )
                    }
                ],
            }
        ],
        inferenceConfig={"maxTokens": 80, "temperature": 0.0},
    )
    text_out = resp["output"]["message"]["content"][0]["text"].strip()
    results["aws_bedrock"] = {
        "ok": True,
        "model_id": model_id,
        "sample_output": text_out,
        "tokens": resp.get("usage", {}),
    }

    # 7. Neon Postgres check (if configured)
    db_url = os.environ.get("DATABASE_URL", "")
    if db_url and "REPLACE" not in db_url and "staging-host" not in db_url:
        import psycopg
        with psycopg.connect(db_url, connect_timeout=5) as conn:
            row = conn.execute("SELECT current_database(), now()::text").fetchone()
            results["neon_postgres"] = {"ok": True, "database": row[0], "now": row[1]}
    else:
        results["neon_postgres"] = {"ok": False, "status": "pending_user_staging_url"}

    print(json.dumps(results, indent=2, ensure_ascii=False))
    core_ok = all(
        results[k]["ok"] for k in ("duckdb", "redis", "typesense", "prefect", "aws_s3", "aws_bedrock")
    )
    return 0 if core_ok else 1


if __name__ == "__main__":
    sys.exit(main())
