# CarzBot architecture

Next.js App Router and React use Arabic by default and optional English. Public pages and staff pages share a server runtime. Auth.js issues JWT sessions for credentials and Google. The session callback rechecks database role and session epoch. Require staff inside each protected read and enforce roles again on actions. Public registration creates viewers.

The Neon HTTP client and Drizzle serve public accounts, search events, feedback, offers and guest quotas. Separate SQL in carzbot_v2 powers families, vehicles, identifiers, applications, evidence, source metadata and runs. V2_DATABASE_URL can override DATABASE_URL. Deployment must verify both. Eight Drizzle migrations plus SQL patches and the Oracle schema scripts have separate histories. Legacy CRUD tables are not a dependable source of active catalog data.

Public search uses a same-origin POST, signed guest identity, rate and quota reservation, deterministic intent parsing, normalization and Arabic aliases. Suggestions and typo handling are independent from authoritative fitments. PostgreSQL is the catalog source, Typesense is a derived index. Request IDs permit idempotent retry. The retired chat route returns 410. Do not infer a chatbot transcript count from searches.

See [infrastructure](INFRASTRUCTURE.md), [release procedure](DEPLOYMENT.md) and [audit](PROJECT_AUDIT.md).

## Reporting decisions

The existing PostgreSQL and Next.js stack provides the reports. Adding Plausible, Umami, Matomo or a hosted tracker would require another data path and would still leave the catalog, search and registration joins inside CarzBot. The app has no new analytics vendor, ad pixel or event processing service.

- The public footer controls opt-in cookies. Visitor IDs expire after 180 days, visit IDs after 30 minutes of inactivity. DNT and GPC suppress tracking. Route categories exclude parameters, query strings, tokens and form values. Sources are coarse channel categories. Geo fields are restricted to hosting headers for country and Egyptian region, when available.
- Same-origin POST /api/activity accepts bounded, allowlisted client actions and validates catalog selections. The server writes successful account creations, logins and committed searches using Next.js after(). Search retries reuse the search event ID. The optional event stream is best effort. Do not reconcile money or authentication state against it.
- The database stores a keyed account pseudonym. Account and guest quota history remain separate. Existing search text is grouped for staff only with repetition and suppression rules. Avoid exposing those exports outside the responsible team. No raw page URL, raw user agent or IP is copied into product_events. Old rows expire from reports immediately at 180 days and are physically pruned in batches on measured views.
- /admin shows database accounts through the period end, registrations, committed searches, empty results and a heuristic count of question-shaped searches. The chat route is retired. Up to 500 repeated question and no-result groups are shown. Questions are an estimate based on punctuation and Arabic/English question words.
- UTC date range is inclusive, capped at 90 days, with an equal preceding window. Current day can be partial. Channel, device and country filters apply to measured traffic only. DAU, WAU and MAU count distinct signed-in pseudonyms over 1, 7 and 30 days ending on the selected date. Unique visitors use browser IDs. Returning means a prior recorded visit or multiple sessions. Retention is the share of previous-window visitors present again. Conversion is the fraction of measured visitors with a registration event. Session duration uses last minus first event inside the range. Single-event visits contribute zero. Last page is an exit indicator. Segments can overlap.
- Reporting executes aggregate SQL on the server. Charts and table pagination use aggregate results only. CSV export quotes fields and escapes spreadsheet formula prefixes. No user ID or visitor drill-through is exposed.

## Collection and discovery

The existing bronze inputs are downloaded only when remote metadata changes or the local SHA-256 check fails. Temporary downloads are validated and replaced atomically. Normalization projects engine codes, filters market and range anomalies, deduplicates by the corresponding database constraint, skips reviewed groups and upserts changed values. Loader retries are bounded. The existing publication gate checks source coverage before index creation. The database load and index publication are separate transactions. A gate failure must be investigated even if the prior index remains healthy.

Engine migration 005 records arrival times on new number links and fitments. Historical links keep NULL. The daily view counts surviving new links, and the quality view calculates inventory and anomalies. A 100,000-link target is distinct from component identity count. Per-batch accepted counts are validated inputs before lock checks. Rejected and duplicate rows describe normalization, not new writes. Earlier runs without these counters display missing values.

The bilingual /brands directory uses active, Egypt-listed vehicles and separates brand, model and variant. It uses the existing deterministic typo matcher for non-numeric terms, includes a year filter and retains a link to technical family data. Text search and fitment eligibility remain with the existing engine. The public catalog uses [local brand assets](docs/brand-marks.md).
