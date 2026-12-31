# CarzBot

CarzBot searches vehicle parts in English and Egyptian Arabic. A model name, a manufacturer listing and a customer report have different meanings. The UI preserves those distinctions even when the same identifier occurs in several sources.

## Local setup

Use Node 22.15 or later and npm. Run `npm ci`, copy `.env.example` to `.env.local`, then set a separate staging database and a random, stable `AUTH_SECRET` of at least 32 characters. Use `AUTH_URL=http://localhost:3000`. Keep credentials and source downloads out of Git.

For an empty isolated Neon branch, run `npm run db:setup`. That runs extension setup, Drizzle migrations, then the ordered SQL patches. For an existing branch already through 0012, review and apply `npm run db:sql:post -- 0013`, then `npm run db:sql:post -- 0014`. Skip patches already applied. Each numbered patch runs in one transaction. A web build never migrates or seeds a database. The first admin can be created with `npm run db:seed-admin` and dedicated admin settings. New public accounts are viewers.

Run `npm run dev -- --hostname 127.0.0.1` and visit [localhost](http://localhost:3000). Use the exact same origin for login and search.

## Configuration and authentication

| Setting | Purpose |
| --- | --- |
| DATABASE_URL | Server-only Neon Postgres URL. Use separate branches per environment. |
| AUTH_URL and AUTH_SECRET | Canonical origin without a path and a stable secret for cookies and private rate limits. Use the real HTTPS site on Vercel. |
| AUTH_GOOGLE_ID, AUTH_GOOGLE_SECRET, GOOGLE_OAUTH_READY | Enable the last flag only after registering the exact origin plus `/api/auth/callback/google` in [Google OAuth](https://authjs.dev/getting-started/providers/google). Existing password accounts cannot be linked by matching an email alone. |
| SMTP_HOST, SMTP_PORT | Local Mailpit only, e.g. 127.0.0.1 and 1025. Do not set SMTP_HOST on Vercel. |
| RESEND_API_KEY and EMAIL_FROM (legacy SIGNUP_FROM) | For hosted registration and recovery use a verified [Resend](https://resend.com/docs/send-with-nextjs) sender. A valid configuration still requires a real delivery test. |
| NEON_BRANCH | Set to the actual isolated staging branch name for imports and tests. Verify the URL separately. |
| VEHICLESDB_API_KEY | Secret for the offline importer only. No customer query uses it. |

Password registration verifies mailbox ownership before account creation. Reset is restricted to verified viewer accounts. One-use tokens expire, and resetting the password revokes older sessions. Use the exact preview hostname for a preview origin and separate preview credentials. Keep OAuth and mail disabled on previews without their own approved callbacks and sender.

## Model data and publishing

- `npm run models:sync -- --refresh` validates the [VehiclesDB](https://vehiclesdb.com/getting-started) passenger-car identities and [NHTSA vPIC](https://vpic.nhtsa.dot.gov/api/) year responses, plus the curated [MG Egypt brochure list](https://www.mgmotor.com.eg/mg-brochures/). The first download covers eight makes across 2018–2026. Regular refreshes reuse historical pages and recheck Toyota 2025. Add `--all-years` with `--refresh` to fetch every page again. VehiclesDB identities are normalized under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
- Review counts, then use `npm run models:sync -- --apply` on isolated staging. Without `--refresh` the importer reads local files only. It locks writes, replaces each provider's observations atomically, skips matching digests, and rejects substantial coverage loss. A failed refresh may use a validated cache. A failed import preserves the previous committed provider snapshot. A production import requires separate review and authorization.
- Search reads only server-side PostgreSQL data and caches shared model labels and public year evidence for five minutes. `GET /api/vehicles?brand=MG` lists up to 100 entries, with `X-Total-Count` and `offset`. Add `model=MG5` for detail. Model years from vPIC concern US observations. Saved years express a user's choice. Neither one confirms part fitment.
- Admin edits in `/admin/car-models` manage local labels separately from provider coverage. Product applications come from `carzbot_catalog.claims` under the active release. The serving code rechecks the release pointer. Changing a model, vote, offer or account never publishes fitment. Keep all original migration history.

### Year, engine and photo coverage

- After the main model import, run `python scripts/collect-nrcan.py` with Python 3.11+, then `npm run models:sync -- --canada --apply` on staging. Use `--refresh` on the Python command to download new CSV files. This adds Canadian model years and powertrain descriptions for exact directory matches. Contains information from [Natural Resources Canada](https://open.canada.ca/data/dataset/98f1a129-f628-4ce4-b24d-6f16bf24dd64) licensed under the [Open Government Licence – Canada](https://open.canada.ca/en/open-government-licence-canada).
- `GET /api/vehicles?groups=1` counts directory entries, model photos and models with catalog listings per make. `GET /api/vehicles?brand=Toyota&model=Corolla&year=2021` returns model details with source years. A listing flag covers the model overall. Check the actual part result for engine and production dates. Group membership never supplies a parts link.
- Photo credits link to the individual Wikimedia Commons file and license. Photos illustrate the model and may show a different year or trim. Keep the image absent when identity or rights are unclear.

### VGV model and replacement searches

Search for `VGV` to see model choices and overall coverage. The options distinguish U70, U70 Pro, U70 Plus, U70 Pro Plus and U70P Plus. [Egyptian listings](https://eg.hatla2ee.com/en/car/info/vgv) and [Autohome China](https://www.autohome.com.cn/price/bc/brandid_393) provide directory labels. TX7 has no current part applications. On isolated staging, `npm run models:sync -- --vgv --apply` reads the current catalog and updates MANN-FILTER, BIG Filter, WIX, MASUMA and VGV directory sources after the VGV release.

- Try `VGV U75 Plus 2025 oil filter` and select the code and kW rating. A shared engine code can cover more than one output. The year filter uses production months as a range and cannot settle a mid-year change.
- Compare `VGV U75 Plus 2022 vs BAIC BJ40 2022 oil filter` or `VGV U70 Pro oil filter vs Kia Cerato 2016`. A shared product still needs engine, market and original number checks.
- Compare `فلتر زيت في جي في ٧٠ برو ٢٠٢٥ زي لانسر شارك ٢٠١٤` or `VGV U70 Pro 2025 oil filter vs Lancer X 2014 4A92`. [BIG Filter GB-1072](https://bigfilter.com/filters/gb-1072/) covers a 105 kW application and specific Lancer CY engines. A plain Lancer query can also refer to Dodge.
- Try `VGV U70 2020 air filter vs Jetour X70 Coupe 2021` for [MASUMA MFA-C0030](https://masuma.com/product_detail/air-filter-mfa-c0030). Its dates have year precision only. [WIX DO57561](https://www.wixfilters.com/zh-cn/catalog/results/product.html/do57561_wix.html) and [WL10322](https://www.wixfilters.com/zh-cn/catalog/results/product.html/wl10322_wix.html) illustrate two different U75 Plus engines.
- Search `VGV U70 Pro fog light bulb vs VGV U75 Plus` or `مقاس كاوتش في جي في ٧٠ بلس ٢٠٢٥`. The [manuals](https://vgvmotor.ru/manuals/) and [U70 Plus specifications](https://vgvmotor.ru/models/u70-plus/) cover Russian configurations. [Autel TS608](https://maxitpms.com/wp-content/uploads/2026/06/TS608_V8.10_FunctionList_EU.pdf#page=155) covers diagnostic tools. Specification cards have no product IDs or votes and cannot establish replacement links. A specifications-only search leaves the guest allowance unchanged.
- [VGV Russia](https://vgvmotor.ru/parts/) omits engine and year for its model references. A year-specific search keeps these outside dated matches and does not spend guest quota for an undated lead alone. Unscoped part-number results have a detail link. Brake references require position and workshop verification.
- Add `CARZBOT_VGV_TEST=1` alongside the expanded catalog flags for VGV application checks in `test:privacy` and full reverse lookups in `test:catalog`.

## Validation and release

Run `npm run test:search`, `npm run check`, then `npm run test:catalog`. After a production build, set `CARZBOT_SMOKE_TEST=1` only against isolated staging and run `npm run test:privacy`. This exercises an ephemeral loopback server. Set both `CARZBOT_CATALOG_TEST=1` and `CARZBOT_EXPANDED_TEST=1` for the expanded staging dataset, including Canadian observations, linked filter applications and photo credits. `npm run check:runtime` is a read-only configuration and database check. It intentionally fails if the release has no part applications or if either login provider lacks configuration. It does not send mail or authenticate a person.

Before release, verify `/api/health` reports both modelDirectory and publishedCatalog ready, check the provider list at `/api/auth/providers`, and exercise registration, login, real Google consent, recovery, session revocation and search on the intended deployment. Inspect server logs only in the owning Vercel project. Roll back the application separately if checks fail. Preserve additive tables, saved vehicles and published releases.
