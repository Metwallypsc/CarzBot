# Deployment and recovery

Production is on hold. Never deploy or merge without owner approval. Develop on a dedicated branch, review all remote worker drift and keep environment secrets out of Git. Use separate preview and production databases, auth origins, cookies, mail and index endpoints. Register the exact Google callback for each environment. Keep Caddy configuration, volumes and HTTPS intact.

Before a risky change, take a fresh PostgreSQL 18 custom dump, verify the stored checksum and restore into an isolated database with no production traffic. Compare counts and run the catalog gate read-only. The 1 January daily dump (1,360,550 bytes) passed SHA-256 readback and pg_restore with no errors into local PostgreSQL 18. It restored 6,674 groups, 24,189 fitments and two users. No production recovery was invoked.

On incident, freeze affected writes with operator approval. Repoint Vercel to the last approved build, restore the previous worker image and configuration, keep persistent volumes and verify index alias compatibility. For data loss, restore to a new isolated branch using pg_restore --no-owner --no-privileges, verify evidence and row counts, reconcile later writes and obtain approval before switching connection URLs. Never overwrite the only live copy. Validate HTTPS, /api/health, provider discovery, staff access, quota and the next scheduled run.

## Branch and environment controls

1. Review the diff from 842d3c4 on dev/launch-readiness-20270101. The first two green catalog review commits are themselves ahead of master. Require green application checks and separate evidence approval. GitHub currently reports no branch protection. The production alias is on an older master revision. Do not push to master as a test.
2. Install using npm ci with Node 22.15 or later. Run npm run test:analytics, npm run test:collection, npm run test:search, npm run test:research and npm run check. The research suite uses the existing Python bridge dependencies. CI runs the deterministic analytics and collection checks plus existing web tests. The workflow does not release anything. Independent Vercel integrations create branch previews. Keep them protected and verify environment separation before sign-in.
3. Check out the approved web and worker sources separately. For staging, verify the connected Neon branch in the console, not only its local name. Keep MAIN_DATABASE_URL off hosted previews. Confirm the bridge and index belong to the correct environment or omit both and test the SQL path. Keep the public media CDN for image checks.
4. Staging has db/sql/post/0015_product_events.sql, 0016_activity_counts.sql and infra/oracle-vps/sql/005_collection_history.sql, 006_evidence_review.sql and 007_product_references.sql. Main has none of these. After separate release approval, a fresh dump and successful isolated rehearsal, apply the two app patches separately with `npm run db:sql:post -- 0015` followed by `npm run db:sql:post -- 0016` against the confirmed app DB. Check both tables and expiration functions before switching web traffic. Roll back web code first and retain additive tables and history. Apply engine scripts in numeric order via psql with ON_ERROR_STOP=1 against the verified catalog connection. Existing link timestamps stay null. Review 007's two product-only seed records before applying. Never run full setup on an existing installation.
5. Use [private staging setup](OWNER_REVIEW.md) on an unused owner-controlled address or explicitly confirm an already verified, linked Google viewer. Verify login and role. Production provisioning needs separate authorization. Use an approved interactive Google user for callback verification. Use a verified Resend sender or a local test catcher. Do not log confirmation links.
6. Run npm run check:runtime, npm run check:operations and npm run test:catalog. Failures block promotion. Use the staging launcher below and run npm run test:smoke, npm run test:owner, npm run test:e2e and npm run test:demo. The owner suite supplies ephemeral credentials to its launch subprocess. Do not provide a personal password to tests. Both browser suites create test activity. Run the full release audit with the staging settings in README. Require 100 independently reviewed cases and no catalog violations.
7. Before worker rollout, verify the host checkout against the selected revision including worker/collection_quality.py. Archive the previous source directory privately and record image digests and volume names. Use CARZBOT_WORKER_TAG set to an immutable release tag. Validate Compose with docker compose config -q. Check that S3 inputs and engine settings point to the intended environment. The host mounts ./worker over /app. Coordinate the swap outside scheduled jobs. Preserve the live Typesense alias until the gate passes. The new worker will refuse publication against today's data.
8. After an individually approved deployment, record the Vercel revision, worker revision, prior alias, applied patches and backup location in the private change record. Use npm run check:operations -- --live and verify the selected SHA, OAuth callbacks, non-mutating probes, HTTPS, logs and next successful scheduled backup. Keep the main domain purchase deferred.

Research patch 008 is separate and staging-only. Its [reader and rollback procedure](SOURCE_REVIEW.md#operator-workflow) are optional for public web operations. The source report and export require staging and a staff session. Run the source refresh before owner tests on a restored staging installation. No new production variables, jobs or hosted approvals were configured.

## Current private staging

Use **CarzBot Staging.cmd** or run `npm.cmd run staging:build` followed by `npm.cmd run staging` in the project directory with the local listener stopped. This requires the existing private configuration and installed dependencies. Open [health](http://localhost:3000/api/health) and require environment staging. Use [owner instructions](OWNER_REVIEW.md). Never use the ordinary production start command against mixed local configuration. The local launcher does not provision a hosted site.

With staging running, run the following in a separate PowerShell window from the project. Test traffic is recorded. The owner suite creates and cleans up temporary staging credentials and a tagged pending submission. The audit intentionally exits nonzero for unmet gates.

```powershell
npm.cmd run test:owner
npm.cmd run test:e2e
npm.cmd run test:evidence
node --env-file=.env.local tests/staging-evidence.mjs
node --env-file=.env.local tests/staging-counts.mjs
npm.cmd run evidence:inventory
npm.cmd run check:operations
npm.cmd run test:catalog
$env:CARZBOT_AUDIT_BASE = 'http://127.0.0.1:3000'
$env:CARZBOT_AUDIT_TARGET = 'staging'
$env:CARZBOT_AUDIT_OUT = 'test-results/review-staging.json'
python -X utf8 scripts/release-gate-audit.py
```

## Coordinated promotion and rollback

1. Resolve the failures in [staging sign-off](JAN2_REVIEW.md). Establish a protected preview using scoped variables only. Check the actual client callback, local and hosted mail rules, database branch, worker target and network latency. Keep production variables out of preview and never reuse the production bridge.
2. With explicit release approval, record the previous alias and approved immutable web and worker builds, reconcile bind mounts and take a verified backup. Rehearse schema changes on a fresh restore. Compare distinct counts and application evidence. Reconcile main quarantine and reviewed data by individually reviewed changes. Do not copy a staging database, users or analytics to main. The staging-only importer must stay pinned to staging.
3. Apply the additive schema in step 4 above before dependent code. Validate the main catalog with read-only checks before allowing any publication. Stage the reconciled worker outside the schedule window, keep writers paused during the controlled cutover, build a candidate index and check it independently. Keep the old index and alias. Promote the tested web build, switch only the approved index, verify role protections, HTTPS, media, OAuth, reporting and read-only probes, then resume the agreed schedules and observe the next backup.
4. On regression, stop the affected cutover, revert the web alias, index alias, mounted source and worker image together to the recorded compatible versions. Leave additive schema in place. Recheck operations, sessions, jobs, event recording and inventory. Reconcile writes in an isolated restore before any separately approved data recovery. No live rollback was performed.

## Portable restore

Check the S3 daily dump and its sibling SHA-256 file using a private temporary directory, pg_restore --list and an isolated database. Use pg_restore --no-owner --no-privileges --exit-on-error. The Jan 1 production backup restored directly. A separate local staging dump had Neon-only pg_attver column settings. For a vanilla test restore, export schema only, inspect and omit only those ALTER COLUMN SET (pg_attver=...) statements on a copy. Restore in pre-data, data, post-data order. Preserve the unmodified archive. Never use a production target for rehearsal. Recheck row counts, foreign keys, ownership and the publication gate. A successful database restore alone does not restore S3 inputs, secrets, Prefect schedules or the search alias.
