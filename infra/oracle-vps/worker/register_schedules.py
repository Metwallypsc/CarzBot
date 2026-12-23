"""Registers the daily 03:00 Cairo (01:00 UTC) Prefect 3 deployment on work pool 'carzbot-default'."""
from ingest_carzbot_v2 import carzbot_bronze_to_silver_sync

if __name__ == "__main__":
    dep_id = carzbot_bronze_to_silver_sync.from_source(
        source="/app",
        entrypoint="ingest_carzbot_v2.py:carzbot_bronze_to_silver_sync",
    ).deploy(
        name="nightly-egypt-sync",
        work_pool_name="carzbot-default",
        cron="0 1 * * *",  # 01:00 UTC = 03:00 AM Cairo time daily
        description="Nightly CarzBot 2.0 S3 Bronze -> Neon carzbot_v2 -> AWS Bedrock -> Typesense zero-downtime sync",
        tags=["carzbot", "egypt", "production"],
    )
    print("Registered Prefect 3 deployment:", dep_id)
