"""
Agent 7: CarzBot 2.0 Daily Demand & Feedback Flywheel + Daily S3 Config Backup (Prefect 3 Flow).
Schedule: Daily 06:00 UTC (08:00 AM Cairo).
1. Queries Neon `search_events` (status='no_results') and `search_result_feedback` (vote='suspected_mismatch')
   and populates `carzbot_v2.demand_backlog` so /admin/review surfaces exact unmet Egyptian driver demand.
2. Snapshots Oracle VPS worker code + pipeline health manifest into AWS S3 Bronze (`backups/YYYY-MM-DD/`).
"""
import json
import os
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import boto3
import psycopg
from prefect import flow, get_run_logger, task
from prefect.runtime import flow_run

from agent_telemetry import finish_agent_run, start_agent_run


@task(name="sync-demand-backlog")
def sync_demand_backlog() -> dict[str, int]:
    logger = get_run_logger()
    db_url = os.environ["DATABASE_URL"]
    no_res_count = 0
    mismatch_count = 0

    with psycopg.connect(db_url) as conn:
        # 1. Top 30 unmet searches (last 30 days)
        no_rows = conn.execute(
            """
            SELECT trim(query) AS q, count(*)::int AS cnt, max(created_at) AS last_seen
            FROM public.search_events
            WHERE status = 'no_results'
              AND length(trim(query)) >= 3
              AND created_at >= now() - interval '30 days'
            GROUP BY trim(query)
            ORDER BY cnt DESC, last_seen DESC
            LIMIT 30
            """
        ).fetchall()

        for q, cnt, last_seen in no_rows:
            conn.execute(
                """
                INSERT INTO carzbot_v2.demand_backlog (kind, query_or_part, hit_count, last_seen_at, status)
                VALUES ('no_results', %s, %s, %s, 'open')
                ON CONFLICT (kind, query_or_part) DO UPDATE SET
                  hit_count = GREATEST(carzbot_v2.demand_backlog.hit_count, EXCLUDED.hit_count),
                  last_seen_at = EXCLUDED.last_seen_at
                """,
                (q[:200], int(cnt), last_seen),
            )
            no_res_count += 1

        # 2. Suspected mismatch feedback flags
        fb_rows = conn.execute(
            """
            SELECT result_id, count(*)::int AS cnt, max(updated_at) AS last_seen
            FROM public.search_result_feedback
            WHERE vote = 'suspected_mismatch'
            GROUP BY result_id
            ORDER BY cnt DESC, last_seen DESC
            LIMIT 30
            """
        ).fetchall()

        for rid, cnt, last_seen in fb_rows:
            conn.execute(
                """
                INSERT INTO carzbot_v2.demand_backlog (kind, query_or_part, hit_count, last_seen_at, status, notes)
                VALUES ('suspected_mismatch', %s, %s, %s, 'open', 'Auto-flagged from user mismatch feedback')
                ON CONFLICT (kind, query_or_part) DO UPDATE SET
                  hit_count = EXCLUDED.hit_count,
                  last_seen_at = EXCLUDED.last_seen_at
                """,
                (str(rid)[:200], int(cnt), last_seen),
            )
            mismatch_count += 1

        conn.commit()

    logger.info("Synced demand backlog: no_results=%d, mismatches=%d", no_res_count, mismatch_count)
    return {"no_results_synced": no_res_count, "mismatches_synced": mismatch_count}


@task(name="backup-oracle-configs-to-s3")
def backup_oracle_configs_to_s3(demand_stats: dict[str, int]) -> dict[str, Any]:
    logger = get_run_logger()
    bucket = os.environ["S3_BRONZE_BUCKET"]
    s3 = boto3.client("s3", region_name=os.environ.get("AWS_REGION", "us-east-1"))
    day = datetime.now(timezone.utc).strftime("%Y-%m-%d")

    uploaded = []
    app_dir = Path("/app")
    for p in sorted(app_dir.rglob("*")):
        if p.is_file() and p.suffix in {".py", ".sql"} and "__pycache__" not in p.parts:
            rel = p.relative_to(app_dir).as_posix()
            key = f"backups/{day}/worker/{rel}"
            s3.put_object(Bucket=bucket, Key=key, Body=p.read_bytes(), ContentType="text/plain; charset=utf-8")
            uploaded.append(key)

    # Save live DB counts snapshot
    with psycopg.connect(os.environ["DATABASE_URL"]) as conn:
        counts = conn.execute(
            """
            SELECT
              (SELECT count(*)::int FROM carzbot_v2.egypt_vehicles) AS vehicles,
              (SELECT count(*)::int FROM carzbot_v2.part_groups) AS part_groups,
              (SELECT count(*)::int FROM carzbot_v2.part_numbers) AS part_numbers,
              (SELECT count(*)::int FROM carzbot_v2.vehicle_fitments) AS fitments,
              (SELECT count(*)::int FROM carzbot_v2.llm_extractions WHERE status = 'pending') AS pending_extractions,
              (SELECT count(*)::int FROM carzbot_v2.demand_backlog WHERE status = 'open') AS open_demand
            """
        ).fetchone()

    manifest = {
        "backup_utc": datetime.now(timezone.utc).isoformat(),
        "files_backed_up": len(uploaded),
        "demand_flywheel": demand_stats,
        "v2_counts": {
            "vehicles": counts[0],
            "part_groups": counts[1],
            "part_numbers": counts[2],
            "fitments": counts[3],
            "pending_extractions": counts[4],
            "open_demand": counts[5],
        },
    }
    manifest_key = f"backups/{day}/daily_digest.json"
    s3.put_object(
        Bucket=bucket,
        Key=manifest_key,
        Body=json.dumps(manifest, indent=2, ensure_ascii=False).encode("utf-8"),
        ContentType="application/json",
    )
    logger.info("Backed up %d worker files + daily digest -> s3://%s/%s", len(uploaded), bucket, manifest_key)
    return manifest


@flow(name="carzbot-demand-flywheel-and-backup")
def carzbot_demand_flywheel_and_backup(trigger_kind: str = "scheduled") -> dict[str, Any]:
    fid = str(getattr(flow_run, "id", "") or "")
    run_id, t0 = start_agent_run("daily-flywheel-and-backup", "neon_search_telemetry", trigger_kind, fid)
    try:
        demand = sync_demand_backlog()
        digest = backup_oracle_configs_to_s3(demand)
        total_synced = demand["no_results_synced"] + demand["mismatches_synced"]
        finish_agent_run(
            run_id,
            t0,
            status="succeeded",
            records_read=total_synced,
            records_written=digest["files_backed_up"],
            summary=digest,
            source_updates=[("neon_search_telemetry", "succeeded", total_synced)],
        )
        print("=== FLYWHEEL & BACKUP DIGEST ===")
        print(json.dumps(digest, indent=2, ensure_ascii=False))
        return digest
    except Exception as exc:
        finish_agent_run(
            run_id,
            t0,
            status="failed",
            error_message=str(exc),
            source_updates=[("neon_search_telemetry", "failed", 0)],
        )
        raise


if __name__ == "__main__":
    carzbot_demand_flywheel_and_backup(trigger_kind="manual")
