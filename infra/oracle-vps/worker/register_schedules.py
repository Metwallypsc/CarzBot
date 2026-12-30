"""
Registers CarzBot 2.0 Prefect 3 deployments on work pool 'carzbot-default'.

Active scheduled agents (3 ONLY):
  1. nightly-egypt-sync         (01:00 UTC daily) — S3 Bronze -> Neon carzbot_v2 -> Hard 9-Check Quality Gate -> Typesense
  2. daily-flywheel-and-backup  (06:00 UTC daily) — Junk-filtered Demand Flywheel + Real Neon PG18 pg_dump + .sha256 -> S3
  3. ai-enrichment-agent        (02:30 UTC daily) — Bedrock Arabic sweep + strict verified-coverage demand resolver

Decommissioned & permanently deleted from Prefect 3:
  - inbox-ai-extractor
  - weekly-public-harvester
  - egypt-web-harvester
"""
import os
import httpx

from ingest_carzbot_v2 import carzbot_bronze_to_silver_sync
from flywheel_and_backup import carzbot_demand_flywheel_and_backup
from ai_enrichment_agent import carzbot_ai_enrichment_agent

PREFECT_API_URL = os.environ.get("PREFECT_API_URL", "http://prefect-server:4200/api").rstrip("/")

DECOMMISSIONED_DEPLOYMENTS = [
    "carzbot-s3-inbox-ai-extractor/inbox-ai-extractor",
    "carzbot-public-egypt-harvester/weekly-public-harvester",
    "carzbot-egypt-web-harvester/egypt-web-harvester",
]


def delete_decommissioned_deployments() -> None:
    for dep_path in DECOMMISSIONED_DEPLOYMENTS:
        try:
            resp = httpx.get(f"{PREFECT_API_URL}/deployments/name/{dep_path}", timeout=10)
            if resp.status_code == 404:
                print(f"  [CLEAN] Already removed: {dep_path}")
                continue
            resp.raise_for_status()
            dep_id = resp.json()["id"]
            del_resp = httpx.delete(f"{PREFECT_API_URL}/deployments/{dep_id}", timeout=10)
            del_resp.raise_for_status()
            print(f"  [DELETED] Decommissioned Prefect deployment: {dep_path} ({dep_id})")
        except Exception as exc:
            print(f"  [WARN] Could not remove {dep_path}: {exc}")


if __name__ == "__main__":
    delete_decommissioned_deployments()

    dep1 = carzbot_bronze_to_silver_sync.from_source(
        source="/app",
        entrypoint="ingest_carzbot_v2.py:carzbot_bronze_to_silver_sync",
    ).deploy(
        name="nightly-egypt-sync",
        work_pool_name="carzbot-default",
        cron="0 1 * * *",  # 01:00 UTC = 03:00 AM Cairo daily
        paused=False,
        description="Agent 1 (ACTIVE): Nightly S3 Bronze -> Neon carzbot_v2 -> Hard 9-Check Safety Gate -> Typesense sync",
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
        description="Agent 2 (ACTIVE): Junk-filtered Demand Flywheel + verified Neon PG18 pg_dump + .sha256 -> S3 Bronze",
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
        description="Agent 6 (ACTIVE): Hardened Bedrock Arabic sweep + strict verified-coverage demand resolver",
        tags=["carzbot", "ai", "enrichment", "active"],
    )

    print("Registered 3 ACTIVE Prefect 3 deployments (3 dead agents permanently removed):", dep1, dep2, dep6)
