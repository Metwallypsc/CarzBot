# Delivery sequence

The [source review workflow](SOURCE_REVIEW.md) is operational on staging. Compare item references with independent publisher evidence. Complete the managed Page test only with authorized input and keep it separate from compatibility decisions.

Current status on 2 January is recorded in [the review](JAN2_REVIEW.md). The development branch is published. Continue with independent application evidence and approved fresh datasets. Validate in isolation, rerun all gates and measure latency near Neon before considering any approved production rollout.

1. Inventory permissions, validate two independent environments and test a backup restore.
2. Branch from the last green review revision and preserve existing safety restrictions.
3. Use daily aggregate counters, archived opt-in history, staff reports and collection visibility. Test against disposable PostgreSQL 18.
4. Improve deterministic ingestion and brand-first discovery. Keep existing schedules and user data intact.
5. Run tests, build, mobile and desktop checks. Record measured failures.
6. Resolve source evidence, operator enrollment and mail checks before a separately approved release. No automatic promotion.

## Owner review phase

1. Completed the local staging launcher, private owner setup, guarded login, isolated worker controls and direct Neon browser checks. Use [owner instructions](OWNER_REVIEW.md).
2. Completed evidence review, inactive intake, acquisition ledger and source observation reporting. Two application additions and a standalone product lookup resolved three regressions. See [sign-off](STAGING_REPORT.md).
3. Complete the four outstanding suspension reviews and grow the exact application set from 16 to at least 100. Supply fresh licensed data, resolve the 4,451 proof gaps, validate mail and Google and measure an isolated regional preview. Keep the release blocked until all gates pass.
4. Once approved, reconcile the web, Oracle worker, database and index as described in [deployment](DEPLOYMENT.md). Approval for production has not been given.

## State after local verification

Steps 1–5 have local evidence in PROJECT_AUDIT.md. App patches 0015 and 0016 and engine patches 005–007 are present on staging. The development branch is on GitHub and the production web deployment, worker and schedules are unchanged. The next release review requires owner sign-in, authorized external delivery tests, source evidence and regression coverage. Use [tasks](TASKS.md) to track the gates.

For the next data batch, agree on the approved manufacturer's export, record its origin and delivery date, load it on an isolated catalog branch, compare accepted, rejected and duplicated links, and investigate conflicting applications before review. Track distinct manufacturer and normalized number pairs toward 100,000. Do not advance the index or count repeated source downloads as growth.
