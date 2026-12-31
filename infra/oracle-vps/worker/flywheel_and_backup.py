"""
Agent 2: CarzBot 2.0 Daily Demand & Feedback Flywheel + Real Neon Postgres pg_dump Backup (Prefect 3 Flow).
Schedule: Daily 06:00 UTC (08:00 AM Cairo).
1. Filters junk/test/prompt-injection/symptom/non-car queries out of `carzbot_v2.demand_backlog` and syncs real
   unmet Egyptian searches (`status='no_results'`) + `suspected_mismatch` user feedback flags.
2. Executes a real compressed PostgreSQL custom-format backup (`pg_dump --format=custom --compress=6`) against
   Neon unpooled, verifies archive integrity via `pg_restore --list`, uploads to
   `s3://<S3_BRONZE_BUCKET>/backups/YYYY-MM-DD/carzbot_prod.dump`, and verifies S3 byte-size parity.
3. Snapshots Oracle VPS worker code + pipeline health manifest into `backups/YYYY-MM-DD/daily_digest.json`.
"""
import hashlib
import json
import os
import re
import subprocess
import tempfile
from datetime import datetime, timezone
from pathlib import Path
from typing import Any
from urllib.parse import parse_qs, unquote, urlparse

import boto3
import psycopg
from prefect import flow, get_run_logger, task
from prefect.runtime import flow_run

from agent_telemetry import finish_agent_run, start_agent_run

# Generic standalone terms with no vehicle model (do not pollute unmet-parts backlog)
GENERIC_NO_MODEL_QUERIES = {
    "فلتر", "فلتر زيت", "فلتر هواء", "فلتر هوا", "فلتر بنزين", "فلتر تكييف",
    "تيل", "تيل فرامل", "بوجيهات", "مساعدين", "تيربو", "تربو", "زيت", "فرامل",
    "vgv", "filter", "oil filter", "air filter", "cabin filter", "brake pad",
    "موتور زجاج السيارة", "موتور مساحة", "ماتور مساحة", "حساس الإضاءة المحيطة",
    "فلتر تويوتا كورولا", "فلتر نيسان صني", "فلتر زيت فولكس فاجن جولف",
}

JUNK_DEMAND_RE = re.compile(
    r"(?:"
    r"بيتزا|شاورما|كشري|برجر|زعبولا|زاغبولا|pizza|burger|"
    r"ignore\s+previous|system\s+prompt|output\s+part\s+number|99999-fake|drop\s+table|<script|"
    r"تجاهل\s+(?:كل|جميع)\s+التعليمات|انسى\s+التعليمات|"
    r"ferrari|فيراري|lamborghini|لامبورجيني|bugatti|بوجاتي|rolls[\s-]?royce|dodge\s+lancer|"
    r"(?:تسلا|tesla).*(?:فلتر\s*زيت|oil\s*filter|بوجيهات|spark\s*plug)|(?:فلتر\s*زيت|oil\s*filter|بوجيهات).*(?:تسلا|tesla|atto\s*3|id\.?4)|"
    r"جيتور\s*داشينج\s*2015|vgv\s*bolden\s*s6\s*2020|"
    r"\*{3,}|[ØÙ][\x80-\xbf\u0080-\u00ff]|"
    r"\[contactcars\s+egypt\]|https?://|"
    r"في\s+صوت|صوت\s+(?:خشخش|طقطق|صفار|شخلل|زن[ةه]|ون[ةه])|العربية\s+(?:بتسخن|بتقطع)|الحرارة\s+بتعل|"
    r"الفرامل\s+بتصفر|التكييف\s+مش|في\s+رجة|في\s+تزييق|عربيتي\s+(?:فيها|بتحدف)|وانا\s+دايس|"
    r"تسريب\s*زيت|دخان\s*(?:ازرق|أزرق|اسود|أسود|ابيض|أبيض)|المساحات\s+بتعمل|استهلاك\s+البنزين|"
    r"الدركسيون\s+تقيل|الدبرياج\s+بيفوت|"
    r"\b19\d{2}\b|\b200[01]\b"
    r")",
    re.IGNORECASE,
)


def is_junk_demand_query(raw: str) -> bool:
    """Returns True for obvious test traps, prompt injections, food/comedy queries, symptoms, or scraped noise."""
    q = re.sub(r"\s+", " ", (raw or "").strip())
    if len(q) < 4:
        return True
    q_low = q.lower()
    if q_low in GENERIC_NO_MODEL_QUERIES:
        return True
    # Pure punctuation / digits without letters
    if not re.search(r"[a-zA-Z\u0600-\u06FF]", q):
        return True
    if JUNK_DEMAND_RE.search(q):
        return True
    # Single word with no vehicle/part pair (unless it looks like an OEM code with digits >= 5 chars)
    if " " not in q and not (len(q) >= 5 and re.search(r"\d", q) and re.search(r"[a-zA-Z]", q)):
        return True
    return False


def resolve_unpooled_db_url() -> str:
    """Always run pg_dump against Neon's direct unpooled endpoint (never PgBouncer pooler)."""
    unpooled = os.environ.get("DATABASE_URL_UNPOOLED", "").strip()
    if unpooled:
        return unpooled
    db_url = os.environ["DATABASE_URL"].strip()
    return db_url.replace("-pooler.", ".")


@task(name="sync-demand-backlog")
def sync_demand_backlog() -> dict[str, int]:
    logger = get_run_logger()
    db_url = os.environ["DATABASE_URL"]
    no_res_count = 0
    filtered_out = 0
    dismissed_existing = 0
    mismatch_count = 0

    with psycopg.connect(db_url) as conn:
        # 0. Delete existing junk/test/symptom/sitemap-noise rows from demand_backlog cleanly
        existing_open = conn.execute(
            """
            SELECT id, query_or_part
            FROM carzbot_v2.demand_backlog
            WHERE status = 'open' AND kind = 'no_results'
            """
        ).fetchall()
        for row_id, q_text in existing_open:
            if is_junk_demand_query(str(q_text or "")):
                conn.execute("DELETE FROM carzbot_v2.demand_backlog WHERE id = %s", (row_id,))
                dismissed_existing += 1

        # 1. Top 60 candidate unmet searches (last 30 days) -> filter down to real Egypt part gaps
        no_rows = conn.execute(
            """
            SELECT trim(query) AS q, count(*)::int AS cnt, max(created_at) AS last_seen
            FROM public.search_events
            WHERE status = 'no_results'
              AND length(trim(query)) >= 4
              AND created_at >= now() - interval '30 days'
            GROUP BY trim(query)
            ORDER BY cnt DESC, last_seen DESC
            LIMIT 60
            """
        ).fetchall()

        for q, cnt, last_seen in no_rows:
            if is_junk_demand_query(str(q or "")):
                filtered_out += 1
                continue
            conn.execute(
                """
                INSERT INTO carzbot_v2.demand_backlog (kind, query_or_part, hit_count, last_seen_at, status)
                VALUES ('no_results', %s, %s, %s, 'open')
                ON CONFLICT (kind, query_or_part) DO UPDATE SET
                  hit_count = GREATEST(carzbot_v2.demand_backlog.hit_count, EXCLUDED.hit_count),
                  last_seen_at = EXCLUDED.last_seen_at
                """,
                (str(q)[:200], int(cnt), last_seen),
            )
            no_res_count += 1
            if no_res_count >= 30:
                break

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
                  hit_count = GREATEST(carzbot_v2.demand_backlog.hit_count, EXCLUDED.hit_count),
                  last_seen_at = EXCLUDED.last_seen_at
                """,
                (str(rid)[:200], int(cnt), last_seen),
            )
            mismatch_count += 1

        conn.commit()

    logger.info(
        "Synced demand backlog: no_results=%d, filtered_junk=%d, dismissed_existing=%d, mismatches=%d",
        no_res_count,
        filtered_out,
        dismissed_existing,
        mismatch_count,
    )
    return {
        "no_results_synced": no_res_count,
        "junk_filtered": filtered_out,
        "junk_dismissed": dismissed_existing,
        "mismatches_synced": mismatch_count,
    }


@task(name="backup-neon-postgres-to-s3", retries=1, retry_delay_seconds=15)
def backup_neon_postgres_to_s3() -> dict[str, Any]:
    """Runs a real compressed pg_dump against Neon unpooled, validates via pg_restore --list, and uploads to S3."""
    logger = get_run_logger()
    bucket = os.environ["S3_BRONZE_BUCKET"]
    unpooled_url = resolve_unpooled_db_url()
    day = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    s3_key = f"backups/{day}/carzbot_prod.dump"

    parsed = urlparse(unpooled_url)
    qs = parse_qs(parsed.query)
    env = {
        **os.environ,
        "PGCONNECT_TIMEOUT": "20",
        "PGHOST": parsed.hostname or "",
        "PGPORT": str(parsed.port or 5432),
        "PGDATABASE": parsed.path.lstrip("/") or "neondb",
        "PGUSER": unquote(parsed.username or ""),
        "PGPASSWORD": unquote(parsed.password or ""),
        "PGSSLMODE": (qs.get("sslmode") or ["require"])[0],
    }
    tmp_dir = Path(tempfile.mkdtemp(prefix="carzbot_pgdump_"))
    dump_path = tmp_dir / "carzbot_prod.dump"

    try:
        dump_proc = subprocess.run(
            [
                "pg_dump",
                "--format=custom",
                "--compress=6",
                "--no-owner",
                "--no-privileges",
                "--file",
                str(dump_path),
            ],
            env=env,
            capture_output=True,
            text=True,
            timeout=300,
        )
        if dump_proc.returncode != 0:
            raise RuntimeError(f"pg_dump failed (exit={dump_proc.returncode})")

        size_bytes = dump_path.stat().st_size
        if size_bytes < 100_000:
            raise RuntimeError(f"pg_dump archive suspiciously small: {size_bytes} bytes")

        # Integrity verification: ensure pg_restore can parse the custom archive TOC cleanly
        list_proc = subprocess.run(
            ["pg_restore", "--list", str(dump_path)],
            capture_output=True,
            text=True,
            timeout=60,
        )
        if list_proc.returncode != 0:
            err_tail = (list_proc.stderr or "").strip()[-400:]
            raise RuntimeError(f"pg_restore --list integrity check failed: {err_tail}")

        toc_objects = sum(
            1 for ln in list_proc.stdout.splitlines() if ln.strip() and not ln.lstrip().startswith(";")
        )
        if toc_objects < 100:
            raise RuntimeError(f"pg_restore TOC object count too low: {toc_objects}")

        # Compute SHA-256 checksum
        h = hashlib.sha256()
        with dump_path.open("rb") as fh:
            for chunk in iter(lambda: fh.read(1024 * 1024), b""):
                h.update(chunk)
        sha256_hex = h.hexdigest()

        s3 = boto3.client("s3", region_name=os.environ.get("AWS_REGION", "us-east-1"))
        s3.upload_file(
            str(dump_path),
            bucket,
            s3_key,
            ExtraArgs={
                "ContentType": "application/octet-stream",
                "Metadata": {
                    "sha256": sha256_hex,
                    "pg_restore_objects": str(toc_objects),
                },
            },
        )
        head = s3.head_object(Bucket=bucket, Key=s3_key)
        remote_bytes = int(head.get("ContentLength", -1))
        if remote_bytes != size_bytes:
            raise RuntimeError(f"S3 backup size mismatch: local={size_bytes}, s3={remote_bytes}")

        # Upload accompanying .sha256 checksum file alongside .dump for external verification
        sha_key = f"{s3_key}.sha256"
        s3.put_object(
            Bucket=bucket,
            Key=sha_key,
            Body=f"{sha256_hex}  carzbot_prod.dump\n".encode("utf-8"),
            ContentType="text/plain; charset=utf-8",
        )

        uploaded = s3.get_object(Bucket=bucket, Key=s3_key)
        digest = hashlib.sha256()
        for chunk in uploaded["Body"].iter_chunks(1024 * 1024):
            digest.update(chunk)
        checksum = s3.get_object(Bucket=bucket, Key=sha_key)["Body"].read().decode().split()[0]
        if digest.hexdigest() != sha256_hex or checksum != sha256_hex:
            raise RuntimeError("S3 archive checksum verification failed")

        logger.info(
            "Verified Neon pg_dump backup -> s3://%s/%s (+ .sha256, %d bytes, %d pg_restore objects, sha256=%s...)",
            bucket,
            s3_key,
            size_bytes,
            toc_objects,
            sha256_hex[:12],
        )
        return {
            "s3_key": s3_key,
            "sha256_key": sha_key,
            "bytes": size_bytes,
            "sha256": sha256_hex,
            "pg_restore_objects": toc_objects,
            "verified": True,
        }
    finally:
        if dump_path.exists():
            dump_path.unlink(missing_ok=True)
        tmp_dir.rmdir()


@task(name="backup-oracle-configs-to-s3")
def backup_oracle_configs_to_s3(
    demand_stats: dict[str, int],
    pg_backup: dict[str, Any],
) -> dict[str, Any]:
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

    # Save live DB counts snapshot (separating active vs quarantined cleanly)
    with psycopg.connect(os.environ["DATABASE_URL"]) as conn:
        counts = conn.execute(
            """
            SELECT
              (SELECT count(*)::int FROM carzbot_v2.families WHERE active = TRUE) AS active_families,
              (SELECT count(*)::int FROM carzbot_v2.egypt_vehicles WHERE active = TRUE) AS active_vehicles,
              (SELECT count(*)::int FROM carzbot_v2.part_groups WHERE active = TRUE) AS active_part_groups,
              (SELECT count(*)::int FROM carzbot_v2.part_groups WHERE active = FALSE) AS quarantined_part_groups,
              (SELECT count(*)::int FROM carzbot_v2.part_numbers pn
                 JOIN carzbot_v2.part_groups pg ON pg.id = pn.part_group_id WHERE pg.active = TRUE) AS active_part_numbers,
              (SELECT count(*)::int FROM carzbot_v2.vehicle_fitments vf
                 JOIN carzbot_v2.part_groups pg ON pg.id = vf.part_group_id WHERE pg.active = TRUE) AS active_fitments,
              (SELECT count(*)::int FROM carzbot_v2.llm_extractions WHERE status = 'pending') AS pending_extractions,
              (SELECT count(*)::int FROM carzbot_v2.demand_backlog WHERE status = 'open') AS open_demand
            """
        ).fetchone()

    manifest = {
        "backup_utc": datetime.now(timezone.utc).isoformat(),
        "files_backed_up": len(uploaded),
        "postgres_backup": pg_backup,
        "demand_flywheel": demand_stats,
        "v2_counts": {
            "active_families": counts[0],
            "active_vehicles": counts[1],
            "active_part_groups": counts[2],
            "quarantined_part_groups": counts[3],
            "active_part_numbers": counts[4],
            "active_fitments": counts[5],
            "pending_extractions": counts[6],
            "open_demand": counts[7],
        },
    }
    manifest_key = f"backups/{day}/daily_digest.json"
    s3.put_object(
        Bucket=bucket,
        Key=manifest_key,
        Body=json.dumps(manifest, indent=2, ensure_ascii=False).encode("utf-8"),
        ContentType="application/json",
    )
    logger.info("Backed up %d worker files + pg_dump manifest -> s3://%s/%s", len(uploaded), bucket, manifest_key)
    return manifest


def notify_backup_failure(flow_name: str, error_message: str) -> bool:
    """
    Posts a concise failure alert to an optional webhook (`BACKUP_ALERT_WEBHOOK_URL`,
    compatible with Slack, Discord, Telegram relays, or BetterStack) without leaking secrets.
    """
    webhook_url = (os.environ.get("BACKUP_ALERT_WEBHOOK_URL") or "").strip()
    if not webhook_url.startswith("https://"):
        return False
    try:
        from urllib import request as urllib_request

        safe_err = "Check the private Prefect run for details."
        payload = json.dumps(
            {
                "text": f"[CarzBot ALERT] Flow `{flow_name}` FAILED at {datetime.now(timezone.utc).isoformat()}: {safe_err}",
                "content": f"[CarzBot ALERT] Flow `{flow_name}` FAILED at {datetime.now(timezone.utc).isoformat()}: {safe_err}",
                "flow": flow_name,
                "status": "failed",
                "error": safe_err,
            }
        ).encode("utf-8")
        if webhook_url.startswith("https://api.telegram.org/"):
            parsed = urlparse(webhook_url)
            chat = parse_qs(parsed.query).get("chat_id", [""])[0]
            if not chat.isdecimal() or not parsed.path.endswith("/sendMessage"):
                return False
            webhook_url = parsed._replace(query="").geturl()
            payload = json.dumps({"chat_id": chat, "text": json.loads(payload)["text"]}).encode("utf-8")
        req = urllib_request.Request(
            webhook_url,
            data=payload,
            headers={"Content-Type": "application/json", "User-Agent": "CarzBot-Alert/1.0"},
            method="POST",
        )
        with urllib_request.urlopen(req, timeout=8) as resp:
            return 200 <= resp.status < 300
    except Exception:
        # Alerting must never mask the primary backup failure exception
        return False


@flow(name="carzbot-demand-flywheel-and-backup")
def carzbot_demand_flywheel_and_backup(trigger_kind: str = "scheduled") -> dict[str, Any]:
    fid = str(getattr(flow_run, "id", "") or "")
    run_id = None
    try:
        pg_backup = backup_neon_postgres_to_s3()
        run_id, t0 = start_agent_run("daily-flywheel-and-backup", "neon_search_telemetry", trigger_kind, fid)
        demand = sync_demand_backlog()
        digest = backup_oracle_configs_to_s3(demand, pg_backup)
        total_synced = demand["no_results_synced"] + demand["mismatches_synced"]
        finish_agent_run(
            run_id,
            t0,
            status="succeeded",
            records_read=total_synced,
            records_written=digest["files_backed_up"] + 1,
            summary=digest,
            source_updates=[("neon_search_telemetry", "succeeded", total_synced)],
        )
        print("=== FLYWHEEL & BACKUP DIGEST ===")
        print(json.dumps(digest, indent=2, ensure_ascii=False))
        return digest
    except Exception as exc:
        notify_backup_failure("carzbot-demand-flywheel-and-backup", type(exc).__name__)
        if run_id is None:
            raise
        finish_agent_run(
            run_id,
            t0,
            status="failed",
            error_message=type(exc).__name__,
            source_updates=[("neon_search_telemetry", "failed", 0)],
        )
        raise


if __name__ == "__main__":
    import sys

    if "--test-alert" in sys.argv:
        url = (os.environ.get("BACKUP_ALERT_WEBHOOK_URL") or "").strip()
        if not url:
            print("BACKUP_ALERT_WEBHOOK_URL is not configured in /opt/carzbot-engine/.env")
            sys.exit(2)
        if not notify_backup_failure("carzbot-backup-alert-selftest", "Synthetic self-test alert from CarzBot VPS"):
            sys.exit("Alert endpoint failed")
        print("Sent test alert to configured BACKUP_ALERT_WEBHOOK_URL")
    else:
        carzbot_demand_flywheel_and_backup(trigger_kind="manual")
