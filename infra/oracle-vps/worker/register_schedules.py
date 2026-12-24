"""Registers ALL 4 CarzBot 2.0 scheduled Prefect 3 deployments on work pool 'carzbot-default'."""
from ingest_carzbot_v2 import carzbot_bronze_to_silver_sync
from flywheel_and_backup import carzbot_demand_flywheel_and_backup
from inbox_harvester import carzbot_s3_inbox_ai_extractor
from public_harvester import carzbot_public_egypt_harvester
from egypt_web_harvester import carzbot_egypt_web_harvester
from ai_enrichment_agent import carzbot_ai_enrichment_agent

if __name__ == "__main__":
    dep1 = carzbot_bronze_to_silver_sync.from_source(
        source="/app",
        entrypoint="ingest_carzbot_v2.py:carzbot_bronze_to_silver_sync",
    ).deploy(
        name="nightly-egypt-sync",
        work_pool_name="carzbot-default",
        cron="0 1 * * *",  # 01:00 UTC = 03:00 AM Cairo daily
        description="Agent 1: Nightly S3 Bronze -> Neon carzbot_v2 -> Quality Gate -> Typesense zero-downtime sync",
        tags=["carzbot", "egypt", "medallion"],
    )

    dep2 = carzbot_demand_flywheel_and_backup.from_source(
        source="/app",
        entrypoint="flywheel_and_backup.py:carzbot_demand_flywheel_and_backup",
    ).deploy(
        name="daily-flywheel-and-backup",
        work_pool_name="carzbot-default",
        cron="0 6 * * *",  # 06:00 UTC = 08:00 AM Cairo daily
        description="Agent 2: Daily unmet-search Demand Flywheel + S3 worker/config backup",
        tags=["carzbot", "flywheel", "backup"],
    )

    dep3 = carzbot_s3_inbox_ai_extractor.from_source(
        source="/app",
        entrypoint="inbox_harvester.py:carzbot_s3_inbox_ai_extractor",
    ).deploy(
        name="inbox-ai-extractor",
        work_pool_name="carzbot-default",
        cron="0 */6 * * *",  # Every 6 hours
        description="Agent 3: Autonomous S3 Bronze Inbox watcher -> PII scrub -> Bedrock Nova Lite -> llm_extractions",
        tags=["carzbot", "inbox", "bedrock"],
    )

    dep4 = carzbot_public_egypt_harvester.from_source(
        source="/app",
        entrypoint="public_harvester.py:carzbot_public_egypt_harvester",
    ).deploy(
        name="weekly-public-harvester",
        work_pool_name="carzbot-default",
        cron="0 2 * * 0",  # Sunday 02:00 UTC = 04:00 AM Cairo weekly
        description="Agent 4: Weekly NHTSA vPIC + OpenEV Egypt EV specs public harvester -> S3 Bronze + carzbot_v2",
        tags=["carzbot", "external", "ev"],
    )

    dep5 = carzbot_egypt_web_harvester.from_source(
        source="/app",
        entrypoint="egypt_web_harvester.py:carzbot_egypt_web_harvester",
    ).deploy(
        name="egypt-web-harvester",
        work_pool_name="carzbot-default",
        cron="0 3 */2 * *",  # Every 2 days 03:00 UTC = 05:00 AM Cairo
        description="Agent 5: Compliant ContactCars Egypt sitemap + NileMotors 18-brand forums + 4 Egypt RSS feeds",
        tags=["carzbot", "egypt-web", "nilemotors", "contactcars"],
    )

    dep6 = carzbot_ai_enrichment_agent.from_source(
        source="/app",
        entrypoint="ai_enrichment_agent.py:carzbot_ai_enrichment_agent",
    ).deploy(
        name="ai-enrichment-agent",
        work_pool_name="carzbot-default",
        cron="30 2 * * *",  # Daily 02:30 UTC = 04:30 AM Cairo
        description="Agent 6: Autonomous Bedrock Arabic sweep + Cross-Brand Equivalence Linker + Demand Backlog Auto-Resolver",
        tags=["carzbot", "ai", "enrichment", "graph"],
    )
    print("Registered ALL 6 Prefect 3 deployments:", dep1, dep2, dep3, dep4, dep5, dep6)
