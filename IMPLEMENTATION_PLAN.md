# Delivery sequence

1. Inventory permissions, validate two independent environments and test a backup restore.
2. Branch from the last green review revision and preserve existing safety restrictions.
3. Add additive analytics tables, opt-in tracking, staff reports and collection visibility. Test against disposable PostgreSQL 18.
4. Improve deterministic ingestion and brand-first discovery. Keep existing schedules and user data intact.
5. Run tests, build, mobile and desktop checks. Record measured failures.
6. Resolve source evidence, operator enrollment and mail checks before a separately approved release. No automatic promotion.

## State after local verification

Steps 1–5 have local evidence in PROJECT_AUDIT.md. The two additive migrations are present on staging. The branch is local and the production web deployment, worker and schedules are unchanged. The next release review requires an owner-provisioned admin, authorized external delivery tests, source evidence and regression coverage. Use [tasks](TASKS.md) to track the gates.

For the next data batch, agree on the approved manufacturer's export, record its origin and delivery date, load it on an isolated catalog branch, compare accepted, rejected and duplicated links, and investigate conflicting applications before review. Track net arrivals against the 100,000-link goal. Do not advance the index or count repeated source downloads as growth.
