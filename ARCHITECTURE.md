# CarzBot architecture

Next.js App Router and React use Arabic by default and optional English. Public pages and staff pages share a server runtime. Auth.js issues JWT sessions for credentials and Google. The session callback rechecks database role and session epoch. Require staff inside each protected read and enforce roles again on actions. Public registration creates viewers.

The Neon HTTP client and Drizzle serve public accounts, search events, feedback, offers and guest quotas. Separate SQL in carzbot_v2 powers families, vehicles, identifiers, applications, evidence, source metadata and runs. V2_DATABASE_URL can override DATABASE_URL. Deployment must verify both. Eight Drizzle migrations plus SQL patches and the Oracle schema scripts have separate histories. Legacy CRUD tables are not a dependable source of active catalog data.

Public search uses a same-origin POST, signed guest identity, rate and quota reservation, deterministic intent parsing, normalization and Arabic aliases. Suggestions and typo handling are independent from authoritative fitments. PostgreSQL is the catalog source, Typesense is a derived index. Request IDs permit idempotent retry. The retired chat route returns 410. Do not infer a chatbot transcript count from searches.

See [infrastructure](INFRASTRUCTURE.md), [release procedure](DEPLOYMENT.md) and [audit](PROJECT_AUDIT.md).
