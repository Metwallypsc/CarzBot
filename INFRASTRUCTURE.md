# Runtime inventory

Vercel serves the web application and Auth.js. The production alias pointed to master 54edeb5. Production variable names cover Neon, Google, mail, media, Typesense and the bridge. No equivalent preview configuration was observed. GitHub now has 13 remote heads including master e1cbbe2 and the published development branch. The earlier review base is 842d3c4. Development uses dev/launch-readiness-20270101. Recent PRs targeted master.

Oracle Ubuntu 24.04.5 runs Docker Compose in /opt/carzbot-engine. Caddy fronts Typesense 27.1, the internal Redis 7 bridge and protected Prefect 3. Six containers were up with no error pattern matches over 24 hours, no failed systemd units and no user/root cron entries. Four CPUs, load 0.15, 1.5 of 15 GiB RAM used, 9 of 145 GiB disk used. Six persistent volumes cover proxy configuration and data, cache, scheduler, Redis and index. Observed TLS expiration dates were 23 March for Oracle and 31 March for the Vercel alias. Check automatic renewal.

Three unpaused Prefect schedules completed on Jan 1 at 01:00, 02:30 and 06:00 UTC. Daily sync ingests S3 bronze into Neon and refreshes the Typesense alias. Existing enrichment is unchanged. Final job handles demand and backup. Actual worker hashes differ from review for cache_api, ingest_carzbot_v2, flywheel_and_backup and ai_enrichment_agent. Inspect drift before replacing any image. Do not rerun register_schedules.py indiscriminately because it removes deployments.

AWS us-east-1 provides the versioned bronze and separate media buckets. The scoped identity and inventory profile resolve to the same account. A 30-day expiry rule exists on bronze. Media has no observed versioning or lifecycle. December account-wide unblended cost was about USD 5.80. One stopped instance, one volume and one address need owner attribution before any savings decision. No project tag identified on the instance. Regional queries found zero RDS instances, Lambda functions, ECS clusters, ELBv2, NAT gateways, CodePipeline pipelines, log groups or metric alarms. No new services are needed.

## Version comparison at owner review

| Component | Observed source | Runtime and differences |
|---|---|---|
| GitHub master | e1cbbe2 | Remote review head 842d3c4 is newer. Branch protection was off |
| Vercel production | 54edeb5, READY on 2 January | 15 production-only variable entries at inspection. No equivalent dedicated preview provisioning observed |
| Oracle worker | Exact SHA unknown | Bind-mounted source, no repository metadata or reliable revision label. Six file digests are consistent with the 54edeb5 tree. This cannot prove the full revision |
| Local and remote development | dev/launch-readiness-20270101, application code through 4f86a9f | All nine original commits through 49509c6 retained. Use git rev-parse --short HEAD for the current documentation head |
| Local staging | Production build of that application on port 3000 | Both database URLs point to the staging branch, live index and bridge unconfigured, no scheduled jobs, new session secret per start |
| Main database | Previous schema and catalog | App 0015 and 0016 and engine 005, 006 and 007 pending. Staging reviewed applications and quarantine history need separate reconciliation |

Short SHA-256 prefixes of observed worker files help identify drift. Ingestion fd8f59f907 matches the deployed web tree. Cache API 368c244cec, backup 17b25b5a89 and the unchanged enrichment file share earlier history with 70246e4. Phase 4 12b774d283 matches 05d992a and telemetry c374f408d6 matches d1a4de3. Record a build revision and a full digest manifest of all mounted files before a future coordinated release.

The existing production schedules run in UTC. Sync starts at 01:00, existing enrichment at 02:30 and backup at 06:00. The staging job page shows imported history only. S3 freshness is a dated snapshot from the authorized workstation. [Growth analysis](STAGING_REPORT.md) explains why a successful sync can have zero new parts.

GitHub integration created two non-production Vercel previews on push. Both returned redirects on anonymous health checks. Neither is treated as verified staging. The previously inspected production alias belongs to a separate Vercel project. Live HTTPS, catalog counts, bridge, sync and recent backup checks passed again on 2 January.

## Source review update · 2 January

Oracle had six running containers, one online worker and three ready deployments on recheck. The 01:00 UTC import reported zero bronze additions, the 02:30 sweep resolved zero backlog entries and the 06:00 backup produced a 1,360,438 byte database dump with a verified checksum. S3 still had 47 raw objects. The new [workstation check](SOURCE_REVIEW.md) uses staging SQL 008. It is absent from production. The Oracle schedule is unchanged.

## Operational checks

- One worker online, three old worker registrations offline. The authenticated Prefect endpoint and bridge Redis ping passed. The running Caddyfile and worker Dockerfile matched the local originals. Compare Compose, worker bind mounts and the actual deployed image separately. A tag rollback alone cannot restore bind-mounted code.
- The release branch adds local Docker log rotation with four files of 10 MB per container and health probes for Prefect and the bridge. Prefect retains job history and the database records ingestion_runs. No independent cross-host log sink or new alerting service was provisioned.
- Run npm run check:operations for staging. Use npm run check:operations -- --live from an authorized workstation for read-only demo checks. Both validate the expected branch host. The latter fails on stale running jobs, missing recent sync/backup, unresolved job failures, web health or index drift. It emits aggregate JSON lines. Set CARZBOT_EXPECTED_SHA after the first approved release exposing a revision. No schedule was added to the live server.
- CloudFront distribution matched the configured CDN, and a sample object returned 200. The raw prefix contained 47 objects (91,712,045 bytes). Latest modification was 25 December 2026. The daily job is synchronizing existing exports. Fresh source delivery is required to grow the warehouse. Keep old reviewed links and monitor additions separately from index refreshes.
- The December cost is account-wide. CloudWatch alarm inventory was empty in the inspected region. The inventory scope does not prove absence in other regions or accounts.
