# CarzBot Egypt release hold

**31 December 2026 · Do not ship.** The 30 December approval is withdrawn. It counted a release without an administrator as a pass and overstated verification of the catalog. No replacement sign-off has been issued.

## Latest checks

| Check | Deployed demo | Local build with Neon staging |
|---|---|---|
| Database | 0 admins, 4,588 active groups missing two independent catalog URLs, 140 diesel fitments, 95 flagged KYB groups, 26 year-boundary flags and 7 generic hardware flags | 0 admins, 4,454 of 4,467 active groups missing two independent catalog URLs, 14 active families, targeted hazard checks clear |
| API regression | 100/100, median 388 ms | 93/100, median 586 ms |
| Independently reviewed fitment fixtures | Earlier baseline, no reviewed fixtures | 13/13 passed, 13 of 100 required cases, median 598 ms |
| Repository A01–A64 | 64/64 | 64/64 |
| Chromium 1440×900 and 390×844 | 24/26 route checks. First search sent two POSTs including a 428 response | 26/26 route checks. One POST per search. Brake warnings visible on both viewports |

[Machine-readable results by query ID and route](docs/release-audit-2026-12-31.json) · [SQL gate](infra/oracle-vps/worker/catalog_gate.sql) · [Browser test](scripts/release-browser.mjs) · [Owner setup](docs/COMMERCIAL_LAUNCH_CHECKLIST.md)

The API tests exercise current behavior. Several accept any part in a category. They cannot certify OEM, axle or dimensions. The audit now requires separate reviewed fixtures and fails without them. The repository's A01–A64 numbering differs from the original brief. The browser run uses real Chromium with mobile emulation and a desktop viewport. Guest redirects were checked. Authenticated admin, external email delivery, supplier checkout and real-device testing remain open.

### Remaining API failures

| ID | Unresolved request |
|---|---|
| Q039 | Fiat Tipo shocks |
| Q042 | Kia Sportage 2019 shocks |
| Q047 | BYD F3 intake air filter |
| Q049 | Suzuki Ciaz front struts |
| Q063 | Brembo P 83 106 direct lookup |
| Q071 | Corolla 2022 front struts |
| Q072 | BYD F3 front struts |

The staging API median exceeds the 400 ms release target. SQL plans measured 0.42 ms for the vehicle lookup and 0.07 ms for a part number. The API timings include network round trips from the local build. Build, lint, search, privacy, release guard and loopback smoke tests passed. Admin login requires owner setup. The live column is the earlier deployed demo baseline.

## Recovery evidence

The read-only production snapshot at 13:12 UTC recorded 18 families (14 active), 247 vehicles (223 marked active), 4,588 active and 2,086 inactive groups, 24,189 fitments, 25,275 numbers, zero extraction rows, 47 backlog entries and two users. The count of 217 active, Egypt-listed vehicles also requires an active family and the local sales flag.

All three S3 objects in the private bronze bucket passed independent SHA-256 read-back.

| Object | Bytes | SHA-256 |
|---|---:|---|
| `backups/preflight/2026-12-31T131207Z/carzbot_prod.dump` | 1,342,193 | `77660dc8bae143d5673ca4a9f410ac2b34d621d836f5bfe128d9490fe1bb85ea` |
| `backups/2026-12-31/carzbot_prod.dump` | 1,342,248 | `91c65ea776cc36ba7ef9690a93450f1ecb38326ecfed2e1e71fcdb107e18ef47` |
| `backups/preflight/2026-12-31T140712Z/carzbot_prod.dump` | 1,360,619 | `29c4d8f262dc7e4c63111a3c471d8b5402aa2a2d4a84512d29f29602546bcd33` |

The second and third archives restored into disposable PostgreSQL 18 with 6,674 groups, 24,189 fitments, 25,275 numbers and two users. The container was removed. The manual daily job also performed its normal telemetry and backlog sync. Browser and API tests create ordinary guest search events.

## Staging quarantine and evidence still needed

The [staging quarantine](scripts/quarantine-review.mjs) excluded 177 fitments and deactivated 134 historical groups across both review passes. Records were retained for investigation. The [reviewed import](scripts/stage-reviewed.mjs) added 13 scoped applications, each with an OE reference and an aftermarket number. The second run changed zero records. Mitsubishi/Suzuki meets the count and category threshold again. The evidence rule still blocks release.

The [reviewed catalog](infra/oracle-vps/worker/reviewed-fitments.json) contains the dimensions, source links and limits on each application. [Independent expected results](tests/reviewed-fitments.json) check the exact numbers, brand, axle, dimensions, engine and generation, including left and right Peugeot 301 struts separately. These are catalog checks. Physical fit and availability at Egyptian suppliers still need confirmation.

| Application | Scope of evidence |
|---|---|
| Corolla E210 | [Brembo Africa](https://www.bremboparts.com/africa/en/catalogue/toyota-corolla-saloon-e21-1-6-vvti-zre210/000135652-1) and [Winparts](https://www.winparts.eu/brake-system/brake-pads/c633/brake-pad-set-disc-brake-p-83-177-brembo/p1975236.html) support P 83 177 for selected CBI brakes. The [hybrid application](https://www.autodoc.co.uk/car-parts/brake-pad-set-10130/toyota/corolla/corolla-saloon-e21/141256-1-8-vvti-hybrid-zwe211) is a separate record. P 83 106 remains withheld. |
| Swift AZ | [MANN-FILTER](https://www.mann-filter.com/sg-en/catalog/search-results/product.html/w67/2_mann-filter.html) and [AUTODOC](https://www.autodoc.co.uk/car-parts/oil-filter-10359/suzuki/swift/swift-v-az/130164-1-2-a2l412) support W 67/2 for K12M. The earlier W 610/1 expectation did not establish this application. |
| Sunny N17 | [MANN-FILTER](https://www.mann-filter.com/mea-en/catalogue/search-results/product.html/cu23011_mann-filter.html) and [Fitinpart](https://www.fitinpart.sg/v2/en/product/290270/nissan-27277-1hd0b) support the conditional 27277-1HD0B link. |
| Civic FD6 | [Brembo](https://www.bremboparts.com/europe/pl/catalogue/honda-civic-viii-saloon-fd-fa-1-6-fd6/000020347-1) and [AUTODOC](https://www.autodoc.co.uk/car-parts/brake-pad-set-10130/honda/civic/civic-viii-saloon-fd-fa/20347-1-6-fd6) support the 149 mm Nissin option for R16A1. |
| Struts and shocks | [KYB Europe, page 275](https://kyb-europe.com/nederlands/wp-content/uploads/sites/50/2022/06/KYB-Shock-Absorber-Catalogue-2022-Version-C-ENG.pdf#page=275) and [AUTODOC Peugeot 301](https://www.autodoc.co.uk/car-parts/shock-absorber-10221/peugeot/301/301-2012/58769-1-6-vti-115) distinguish genuine seven-digit numbers from footnote errors. The SQL gate checks reviewed combinations of vehicle, years, OE, axle, engine, measurement and sources. Raw imports remain restricted. |

The deployed baseline predates the corrected Corolla, Civic, Swift and Sunny expectations. It cannot establish a pass on this revision. Song Plus DM-i oil filter searches provide a verification prompt with no SKU. The 64-query suite accepts guidance on this query, so a pass cannot establish filter coverage.

Of 217 active Egypt-listed directory entries, 137 have direct vehicle links and 11 have a linked group with two source domains. Free-text applications require separate review. Run `npm run catalog:coverage` to regenerate the local evidence queue. It lists 4,454 groups, including 1,371 safety-sensitive groups. Missing evidence leaves accuracy unresolved.

## Operations and remaining work

The live Typesense alias had 4,588 documents. Three active Prefect deployments remained, including the 06:00 UTC backup. Both rpcbind units were masked. UFW listed ports 22, 80 and 443. Eight unauthenticated admin method checks and the cross-origin search request returned 403. Typesense collections and Prefect returned 401. The bridge exposed only the health flag. All 99 distinct WebP manifest assets returned HTTP 200 and WebP signatures after retries. Image rights, subject identity and generation accuracy remain unconfirmed.

No production catalog migration, index swap, app promotion or VPS code deployment was performed. The legacy URL still responded 200. Review the [owner checklist](docs/COMMERCIAL_LAUNCH_CHECKLIST.md) and [host migration procedure](infra/permanent-vps-migration/README.md). Prices and operating costs require supplier evidence and actual invoices. Complete coverage, evidence, DNS, billing, account setup, alerting and cutover before rerunning all checks. The full sign-off remains blocked.
