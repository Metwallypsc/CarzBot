# CarzBot Egypt release hold

**31 December 2026 · Do not ship.** The 30 December approval is withdrawn. It counted a release without an administrator as a pass and overstated verification of the catalog. No replacement sign-off has been issued.

## Latest checks

| Check | Deployed demo | Local build with Neon staging |
|---|---|---|
| Database | 0 admins, 4,588 active groups missing two independent catalog URLs, 140 diesel fitments, 95 flagged KYB groups, 26 year-boundary flags and 7 generic hardware flags | 0 admins, 4,458 active groups missing two independent catalog URLs, 13 active families, targeted hazard checks clear |
| API regression | 100/100, median 388 ms | 85/100, median 719 ms |
| Independently reviewed fitment fixtures | 0/100 supplied | 0/100 supplied |
| Repository A01–A64 | 64/64 | 57/64 |
| Chromium 1440×900 and 390×844 | 24/26 route checks. First search sent two POSTs including a 428 response | 24/26 route checks. One POST per search. Corolla front pad coverage withheld on both viewports |

[Machine-readable results by query ID and route](docs/release-audit-2026-12-31.json) · [SQL gate](infra/oracle-vps/worker/catalog_gate.sql) · [Browser test](scripts/release-browser.mjs) · [Owner setup](docs/COMMERCIAL_LAUNCH_CHECKLIST.md)

The API tests exercise current behavior. Several accept any part in a category. They cannot certify OEM, axle or dimensions. The audit now requires separate reviewed fixtures and fails without them. The repository's A01–A64 numbering differs from the original brief. The browser run uses real Chromium with mobile emulation and a desktop viewport. Guest redirects were checked. Authenticated admin, external email delivery, supplier checkout and real-device testing remain open.

## Recovery evidence

The read-only production snapshot at 13:12 UTC recorded 18 families (14 active), 247 vehicles (223 marked active), 4,588 active and 2,086 inactive groups, 24,189 fitments, 25,275 numbers, zero extraction rows, 47 backlog entries and two users. The count of 217 active, Egypt-listed vehicles also requires an active family and the local sales flag.

Both S3 objects in the private bronze bucket passed independent SHA-256 read-back.

| Object | Bytes | SHA-256 |
|---|---:|---|
| `backups/preflight/2026-12-31T131207Z/carzbot_prod.dump` | 1,342,193 | `77660dc8bae143d5673ca4a9f410ac2b34d621d836f5bfe128d9490fe1bb85ea` |
| `backups/2026-12-31/carzbot_prod.dump` | 1,342,248 | `91c65ea776cc36ba7ef9690a93450f1ecb38326ecfed2e1e71fcdb107e18ef47` |

The second archive restored into disposable PostgreSQL 18 with 6,674 groups, 24,189 fitments, 25,275 numbers and two users. The container was removed. The manual daily job also performed its normal telemetry and backlog sync. Browser and API tests create ordinary guest search events.

## Staging quarantine and evidence still needed

The [staging-only quarantine](scripts/quarantine-review.mjs) excluded 176 fitments, including ten combined Hilux/Fortuner entries, and deactivated 130 groups without deleting records. Mitsubishi/Suzuki fell to 24 qualifying non-suspension groups with local fitments and was paused. The remaining 13 active families expose 4,382 of the 4,458 groups still flagged active. No replacement part numbers were introduced. Seven digits alone do not prove a KYB part is incorrect. Review each code against the manufacturer before restoration.

- [MANN-FILTER CU 23 011](https://www.mann-filter.com/ph-en/catalog/search-results/product.html/cu23011_mann-filter.html) lists N17 HR15DE and filter dimensions. The cited OE list did not substantiate the exact stored Nissan OE pairing.
- [Brembo P 83 106](https://www.bremboparts.com/europe/cs/catalogue/pad/P_83_106/pdf) identifies the Akebono front pad. The complete stored Toyota OE set and both engine applications still need independent evidence.
- [Brembo P 28 034](https://www.bremboparts.com/europe/de/catalogue/pad/P_28_034/pdf) gives pad geometry. [The Civic FD2 listing](https://www.bremboparts.com/europe/en/catalogue/honda-civic-viii-saloon-fd-fa-2-0-fd2/000029605-1) covers a different engine from the stored pair. Neither establishes the entire Egyptian application.

Proof gaps are not proof of a wrong part. Review all active records, verify both sources per identifier and engine/generation, audit the full VGV translations, and rebuild coverage before restoring groups. Use `node --env-file=.env.local scripts/catalog-coverage.mjs staging` to inspect direct vehicle links. Free-text fitments require separate review.

## Operations and remaining work

The live Typesense alias had 4,588 documents. Three active Prefect deployments remained, including the 06:00 UTC backup. Both rpcbind units were masked. UFW listed ports 22, 80 and 443. Eight unauthenticated admin method checks and the cross-origin search request returned 403. Typesense collections and Prefect returned 401. The bridge exposed only the health flag. All 99 distinct WebP manifest assets returned HTTP 200 and WebP signatures after retries. Image rights, subject identity and generation accuracy remain unconfirmed.

No production catalog migration, index swap, app promotion or VPS code deployment was performed. The legacy URL still responded 200. Review the [owner checklist](docs/COMMERCIAL_LAUNCH_CHECKLIST.md) and [host migration procedure](infra/permanent-vps-migration/README.md). Prices and operating costs require supplier evidence and actual invoices. Complete coverage, evidence, DNS, billing, account setup, alerting and cutover before rerunning all checks. The full sign-off remains blocked.
