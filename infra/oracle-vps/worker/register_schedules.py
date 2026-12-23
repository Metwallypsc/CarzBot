"""Registers all CarzBot 2.0 scheduled Prefect 3 deployments on work pool 'carzbot-default'."""
from ingest_carzbot_v2 import carzbot_bronze_to_silver_sync
from flywheel_and_backup import carzbot_demand_flywheel_and_backup

if __name__ == "__main__":
    dep1 = carzbot_bronze_to_silver_sync.from_source(
        source="/app",
        entrypoint="ingest_carzbot_v2.py:carzbot_bronze_to_silver_sync",
    ).deploy(
        name="nightly-egypt-sync",
        work_pool_name="carzbot-default",
        cron="0 1 * * *",  # 01:00 UTC = 03:00 AM Cairo daily
        description="Nightly CarzBot 2.0 S3 Bronze -> Neon carzbot_v2 -> Quality Gate -> Typesense zero-downtime sync",
        tags=["carzbot", "egypt", "medallion"],
    )

    dep2 = carzbot_demand_flywheel_and_backup.from_source(
        source="/app",
        entrypoint="flywheel_and_backup.py:carzbot_demand_flywheel_and_backup",
    ).deploy(
        name="daily-flywheel-and-backup",
        work_pool_name="carzbot-default",
        cron="0 6 * * *",  # 06:00 UTC = 08:00 AM Cairo daily
        description="Daily CarzBot 2.0 unmet-search Demand Flywheel + S3 worker/config backup",
        tags=["carzbot", "flywheel", "backup"],
    )
    print("Registered Prefect 3 deployments:", dep1, dep2)
