# CarzBot architecture

Next.js App Router and React use Arabic by default and optional English. Public pages and staff pages share a server runtime. Auth.js issues JWT sessions for credentials and Google. The session callback rechecks database role and session epoch. Require staff inside each protected read and enforce roles again on actions. Public registration creates viewers.

The Neon HTTP client and Drizzle serve public accounts, search events, feedback, offers and guest quotas. Separate SQL in carzbot_v2 powers families, vehicles, identifiers, applications, evidence, source metadata and runs. V2_DATABASE_URL can override DATABASE_URL. Deployment must verify both. Eight Drizzle migrations plus SQL patches and the Oracle schema scripts have separate histories. Legacy CRUD tables are not a dependable source of active catalog data.

Public search uses a same-origin POST, signed guest identity, rate and quota reservation, deterministic intent parsing, normalization and Arabic aliases. Suggestions and typo handling are independent from authoritative fitments. PostgreSQL is the catalog source, Typesense is a derived index. Request IDs permit idempotent retry. The retired chat route returns 410. Do not infer a chatbot transcript count from searches.

## Owner review and evidence

The local staging launcher allowlists process settings, pins both database clients to the dedicated Neon endpoint and binds only to loopback. Staging has a fresh session secret on every restart, no outbound mail or live job credentials and no remote index writes. The private password bootstrap trusts local database operators to supply an unused, owner-controlled address. An explicitly confirmed Google-linked viewer may be promoted after verified sign-in. Existing sessions become stale on promotion. The staff form rejects viewers and server actions and APIs enforce their own role checks.

Engine patch 006 records first-seen part identities, aggregate input observations and immutable review decisions. The identity ledger keeps one brand and normalized number pair even after removal and re-import. Unknown historical arrival dates stay null. Current inventory totals and dated additions answer different questions. The evidence view fingerprints the group, numbers and applications. Review writes check that revision and the preceding review ID. New source data makes an old decision pending. Verification requires two approved, distinct publishers, a reason and a manual application check. The SQL release gate remains independent. Manual intake creates inactive claims.

Engine patch 007 stores product-only identities. A bare normalized identifier with no eligible group can show a documented product when two publishers, including its maker, match the source policy. No vehicle, interchange, OE number or offer follows from that identity. The reviewed application fixtures keep separate OE and vehicle evidence even for a shared SKU. [Source decisions](STAGING_REPORT.md) cover all seven original gaps.

See [infrastructure](INFRASTRUCTURE.md), [release procedure](DEPLOYMENT.md) and [audit](PROJECT_AUDIT.md).

## Reporting decisions

The existing PostgreSQL and Next.js stack provides the reports. Adding Plausible, Umami, Matomo or a hosted tracker would require another data path and would still leave the catalog, search and registration joins inside CarzBot. The app has no new analytics vendor, ad pixel or event processing service.

- App SQL patch 0016 adds daily activity_counts. The public measurement component removes previous analytics cookies, sends a bounded same-origin request with credentials omitted and respects Do Not Track and Global Privacy Control. Server counters check those signals again. No new analytics account, session or visitor ID is recorded. Essential authentication, abuse controls, guest quota and search history operate separately.
- Only allowed page, action, channel and catalog categories are accepted. Device and browser are classified from the request, country and Egyptian region come from trusted hosting headers when available. No free-form queries, URLs, IPs or raw user agents enter this table. The count for the UTC day and dimension combination is incremented atomically. Client events and post-commit server counters are best effort. Successful searches and account totals come from the operational records.
- The admin overview compares the inclusive UTC period with the preceding interval of equal length. The current day can be incomplete. Site-wide search and account totals do not change when filtering activity by device, country and source. Server actions cannot be attributed to a browser source. Live searches cover the current UTC minute and 29 preceding minutes. Question-shaped searches are linguistic estimates. The retired chat endpoint contributes no chat events.
- The audience archive reads prior consented product_events. It does not receive new visitor identifiers. Its unique visitors, returning visits, duration, paths and retention apply only to that historical sample. Do not extrapolate from page views. Retention for both activity tables is 180 days with batched expiration on measured views.
- The evidence export and offline inventory use the same read-only query for fitment and OE coverage. Missing fields are triage signals. A publisher allowlist groups mirrors. Manifest application checks both URL structure and publisher independence and rejects drift. Manual decisions, product identity and independent fitment publication remain separate.
- Reporting executes aggregate SQL on the server. Charts and table pagination use aggregate results only. CSV export quotes fields and escapes spreadsheet formula prefixes. No user ID or visitor drill-through is exposed.

## Research sources

Staging SQL 008 isolates source_checks and source_observations_review from operational tables. The latest successful state is required for current observations. Identical inputs reuse prior observations. The staff source view compares normalized brand and number pairs against all part links. PDF matches, market-specific context and community counts cannot write to fitments or publish evidence. [Source contracts and controls](SOURCE_REVIEW.md).

## Collection and discovery

The existing bronze inputs are downloaded only when remote metadata changes or the local SHA-256 check fails. Temporary downloads are validated and replaced atomically. Normalization projects engine codes, filters market and range anomalies, deduplicates by the corresponding database constraint, skips reviewed groups and upserts changed values. Loader retries are bounded. The existing publication gate checks source coverage before index creation. The database load and index publication are separate transactions. A gate failure must be investigated even if the prior index remains healthy.

Engine migration 005 records arrival times on new number links and fitments. Historical links keep NULL. The daily view counts surviving new links, and the quality view calculates inventory and anomalies. Progress toward 100,000 now counts unique manufacturer label and normalized number pairs in the current inventory. Per-batch accepted counts are validated inputs before lock checks. Rejected and duplicate rows describe normalization, not new writes. Earlier runs without these counters display missing values.

The bilingual /brands directory uses active, Egypt-listed vehicles and separates brand, model and variant. It uses the existing deterministic typo matcher for non-numeric terms, includes a year filter and retains a link to technical family data. Text search and fitment eligibility remain with the existing engine. The public catalog uses [local brand assets](docs/brand-marks.md).
