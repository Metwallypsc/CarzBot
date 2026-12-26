"""
Registers CarzBot 2.0 Prefect 3 deployments on work pool 'carzbot-default'.

Active scheduled agents (3 ONLY):
  1. nightly-egypt-sync         (01:00 UTC daily) — S3 Bronze -> Neon carzbot_v2 -> Quality Gate -> Typesense
  2. daily-flywheel-and-backup  (06:00 UTC daily) — Junk-filtered Demand Flywheel + Real Neon pg_dump -> S3
  3. ai-enrichment-agent        (02:30 UTC daily) — Hardened Arabic sweep + strict same-category non-safety linker

Paused / On-demand only (3 noisy/empty scrapers disabled from cron per forensic audit):
  4. inbox-ai-extractor         (paused=True, no cron — triggered ONLY on-demand via Admin /inbox-upload)
  5. weekly-public-harvester    (paused=True, no cron — disabled until output is wired to a verified consumer)
  6. egypt-web-harvester        (paused=True, no cron — disabled: ContactCars/NileMotors yielded 0 usable parts)
"""
import os
import httpx

from ingest_carzbot_v2 import carzbot_bronze_to_silver_sync
from flywheel_and_backup import carzbot_demand_flywheel_and_backup
from inbox_harvester import carzbot_s3_inbox_ai_extractor
from public_harvester import carzbot_public_egypt_harvester
from egypt_web_harvester import carzbot_egypt_web_harvester
from ai_enrichment_agent import carzbot_ai_enrichment_agent

PREFECT_API_URL = os.environ.get("PREFECT_API_URL", "http://prefect-server:4200/api").rstrip("/")


def enforce_paused_no_schedule(deployment_id: str, label: str) -> None:
    """Explicitly pauses deployment and clears any leftover cron schedules in Prefect 3 SQLite DB."""
    try:
        resp = httpx.patch(
            f"{PREFECT_API_URL}/deployments/{deployment_id}",
            json={"paused": True, "schedules": []},
            timeout=10,
        )
        resp.raise_for_status()
        print(f"  [PAUSED] {label} ({deployment_id}) — schedules cleared, on-demand only")
    except Exception as exc:
        print(f"  [WARN] Could not PATCH pause state for {label}: {exc}")


if __name__ == "__main__":
    # === ACTIVE SCHEDULED AGENTS (3) ===
    dep1 = carzbot_bronze_to_silver_sync.from_source(
        source="/app",
        entrypoint="ingest_carzbot_v2.py:carzbot_bronze_to_silver_sync",
    ).deploy(
        name="nightly-egypt-sync",
        work_pool_name="carzbot-default",
        cron="0 1 * * *",  # 01:00 UTC = 03:00 AM Cairo daily
        paused=False,
        description="Agent 1 (ACTIVE): Nightly S3 Bronze -> Neon carzbot_v2 -> Quality Gate -> Typesense sync",
        tags=["carzbot", "egypt", "medallion", "active"],
    )

    dep2 = carzbot_demand_flywheel_and_backup.from_source(
        source="/app",
        entrypoint="flywheel_and_backup.py:carzbot_demand_flywheel_and_backup",
    ).deploy(
        name="daily-flywheel-and-backup",
        work_pool_name="carzbot-default",
        cron="0 6 * * *",  # 06:00 UTC = 08:00 AM Cairo daily
        paused=False,
        description="Agent 2 (ACTIVE): Junk-filtered Demand Flywheel + verified Neon pg_dump -> S3 Bronze",
        tags=["carzbot", "flywheel", "backup", "active"],
    )

    dep6 = carzbot_ai_enrichment_agent.from_source(
        source="/app",
        entrypoint="ai_enrichment_agent.py:carzbot_ai_enrichment_agent",
    ).deploy(
        name="ai-enrichment-agent",
        work_pool_name="carzbot-default",
        cron="30 2 * * *",  # Daily 02:30 UTC = 04:30 AM Cairo
        paused=False,
        description="Agent 6 (ACTIVE): Hardened Bedrock Arabic sweep + strict same-category non-safety linker",
        tags=["carzbot", "ai", "enrichment", "active"],
    )

    # === PAUSED / ON-DEMAND ONLY DEPLOYMENTS (3) ===
    dep3 = carzbot_s3_inbox_ai_extractor.from_source(
        source="/app",
        entrypoint="inbox_harvester.py:carzbot_s3_inbox_ai_extractor",
    ).deploy(
        name="inbox-ai-extractor",
        work_pool_name="carzbot-default",
        paused=True,
        description="Agent 3 (ON-DEMAND ONLY): Triggered manually via Admin /inbox-upload (6h polling disabled)",
        tags=["carzbot", "inbox", "bedrock", "on-demand"],
    )
    enforce_paused_no_schedule(str(dep3), "inbox-ai-extractor")

    dep4 = carzbot_public_egypt_harvester.from_source(
        source="/app",
        entrypoint="public_harvester.py:carzbot_public_egypt_harvester",
    ).deploy(
        name="weekly-public-harvester",
        work_pool_name="carzbot-default",
        paused=True,
        description="Agent 4 (PAUSED): Disabled per audit until vPIC/OpenEV S3 output has an active consumer",
        tags=["carzbot", "external", "paused"],
    )
    enforce_paused_no_schedule(str(dep4), "weekly-public-harvester")

    dep5 = carzbot_egypt_web_harvester.from_source(
        source="/app",
        entrypoint="egypt_web_harvester.py:carzbot_egypt_web_harvester",
    ).deploy(
        name="egypt-web-harvester",
        work_pool_name="carzbot-default",
        paused=True,
        description="Agent 5 (PAUSED): Disabled per audit (ContactCars/NileMotors yielded 0 verified parts)",
        tags=["carzbot", "egypt-web", "paused"],
    )
    enforce_paused_no_schedule(str(dep5), "egypt-web-harvester")

    print("Registered 3 ACTIVE + 3 PAUSED Prefect 3 deployments:", dep1, dep2, dep6, dep3, dep4, dep5)
