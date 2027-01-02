# CarzBot staging sign-off · 1 January 2027

Historical snapshot. [Read the 2 January review](JAN2_REVIEW.md) for current access, tracking model, inventory and test results.

**Ready for private review on the configured Windows PC. Public release is on hold.** [Open staging](http://localhost:3000) and [follow the owner steps](OWNER_REVIEW.md). [Access matrix](ACCESS_MATRIX.md) · [Deployment order and rollback](DEPLOYMENT.md) · [Outstanding tasks](TASKS.md).

## What was verified

The nine original commits from 1bf02ac through 49509c6 are ancestors of the development head. Their starting point is 842d3c4 on review/catalog-safety-20261231. The source remote is [Metwallypsc/CarzBot](https://github.com/Metwallypsc/CarzBot). The local branch is dev/launch-readiness-20270101. No branch was published, PR opened, release triggered, scheduler changed or production data edited. Development and QA used staging. The 13 staff screens and the public site use a production-mode local server bound to 127.0.0.1 and the dedicated Neon staging branch. No hosted preview was provisioned.

| Check | Earlier report at 49509c6 | This phase |
|---|---|---|
| Original search regressions | 93/100 | **96/100**, median 781 ms, p95 1,645 ms |
| Reviewed exact application fixtures | 13/13 | **15/15**, median 768 ms, p95 1,285 ms. 85 further cases required |
| Adversarial queries | 64/64 | **64/64**, median 789 ms, p95 1,179 ms |
| Public desktop and mobile | 26/26 | 26/26 |
| Staff pages | 12 available | 13 routes × 2 widths, no page overflow or visible error alerts |
| Active catalog groups with missing independent proof | 4,454 of 4,467 | **4,454 of 4,469**. Both additions have reviewed applications |
| Administrator | Two viewers | Same two viewers after test fixture cleanup. No persistent administrator |
| Release | Held | Gate 1 and 2 failed. Gate 3 and 4 passed |

The original 33 ms median used a local PostgreSQL copy. This run crossed the network to Neon. It is inappropriate to compare those numbers as a code slowdown. Six diagnostic searches measured 138–170 ms for rate and quota checks, 199–665 ms for matching and 140–185 ms to commit an event. Database execution under EXPLAIN was 4.08 ms for the vehicle plan and 0.40 ms for number lookup. Both regression and reviewed medians must be below 400 ms. Keep atomic quota, replay and event semantics. Benchmark a protected preview near the database and measure network round trips before changing those boundaries.

TypeScript, ESLint, optimized staging build, search unit tests, provider mocks, analytics, consent, catalog directory, collection validation (3), existing release guards (5), evidence policy and transactional checks, smoke, offer and feedback checks, production privacy checks and Playwright specs (3) passed. Both staging and live read-only operations probes passed. The original release audit exited 1. The standalone SQL catalog check failed solely on missing independent references. The runtime configuration check failed on absence of an administrator. A configured email transport alone does not establish delivery.

[Release audit source](scripts/release-gate-audit.py) · [Owner test](tests/staging-owner.mjs) · [New search checks](tests/staging-search.spec.mjs) · [Evidence transaction check](tests/staging-evidence.mjs). Machine results are kept locally in `test-results/signoff-staging.json`. Screenshots in `test-results/owner` use masks on sensitive fields. The browser runs and manual probes create staging analytics. Avoid interpreting those counts as customer demand.

## Seven original search failures

All seven returned HTTP 200 and zero eligible parts at baseline. The vehicle queries parsed to the intended model and component. Previously quarantined matches must stay excluded. The original positive and negative assertions remain in the 100-case suite.

| Case and original query | Required result | Staging result | Root cause and disposition |
|---|---|---|---|
| Q039 · مساعدين فيات تيبو | Shock with 3348111, 3348112 or 3458002 | 200, empty | Unverified front/rear applications. Rear product identified separately. No matching exception to the seven-digit KYB restriction |
| Q042 · مساعدين كيا سبورتاج 2019 | Shock with 3350108, 3350109 or 3440062 | 200, empty | QL application conflicts by engine, drivetrain or suspension. The reviewed Tucson fitment cannot be transferred |
| Q047 · فلتر هواء بي واي دي F3 | Air filter C 2620 or 17801-0D020, exclude C 2964 | 200, C 2620 and BYDF3-1109132 | Former shared Corolla entry conflated original numbers. Added an independently scoped F3 saloon application for BYD473QE, 2012–26 |
| Q049 · مساعدين امامي سوزوكي سياز | Front 3330129 or 3330130, exclude 333766 and 41601-74P00 | 200, empty | Legacy application combined Swift and Ciaz. One publisher covers the 1.4 pair. No independent dimensions and matching application |
| Q063 · P 83 106 | P 83 106 or 04465-47070 | 200, P 83 106 only | Previous lookup required a vehicle join against a quarantined Corolla group. Exact manufacturer product lookup now works without an OE or vehicle assertion |
| Q071 · مساعدين امامي تويوتا كورولا 2022 | Front shock, exclude 334832 and 341821 | 200, empty | Unresolved Egyptian ZRE210 front side, OE and suspension dimensions. Old 3350026/27 pair is insufficient |
| Q072 · مساعدين امامي بي واي دي F3 | Front shock, exclude 333368 | 200, AG 19351 and BYDF3-2905210 | Shared template lost engine and side. Added first-generation saloon 4G15S, 2010–12, right front only |

### Source decisions

- **Tipo**. [KYB p. 125](https://kyb-europe.com/portugal/wp-content/uploads/sites/49/2022/06/KYB-Shock-Absorber-Catalogue-2022-Version-E-ENG.pdf#page=125) and [AUTODOC](https://www.autodoc.co.uk/kyb/18110327) support the identity of 3458002. A rear product listing alone cannot establish the Egyptian vehicle configuration, mounting dimensions and OE match. Product-only lookup excludes contextual queries.
- **Sportage**. [KYB p. 184](https://kyb-europe.com/iberia/wp-content/uploads/sites/38/2022/06/KYB-Shock-Absorber-Catalogue-2022-ES.pdf#page=184) lists 3440122 for a 1.6 GDI 97 kW 2WD configuration. [AUTODOC G4FD](https://www.autodoc.co.uk/car-parts/shock-absorber-10221/kia/sportage/sportage-ql/118597-1-6-gdi) includes 3440062. [KYB Thailand p. 79](https://cms.kyb.co.th/storage/catalogues/008e4e5601c407d70967abff73907414.pdf#page=79) distinguishes suspension configurations. Resolve by exact build.
- **F3 intake**. [MANN](https://www.mann-filter.com/mea-en/catalogue/search-results/product.html/c2620_mann-filter.html), [AZUMI](https://azfilter.jp/catalogue/catalogue/575684), [Highfil](https://www.highfil.com/Productdetail.aspx?ppid=5931) and [Spareto](https://spareto.com/products/mann-filter-air-filter/c-2620) inform the application and interchange. Check the original housing, code and 287 × 149 × 61 mm dimensions.
- **Ciaz**. [KYB Thailand p. 156](https://cms.kyb.co.th/storage/catalogues/008e4e5601c407d70967abff73907414.pdf#page=156) lists the GLS/GLX 1.4 pair. A mirror of the same catalog does not constitute independent corroboration. Do not extend to a 1.5.
- **Brembo**. [Brembo](https://www.bremboparts.com/europe/en/catalogue/pad/P_83_106) and [AUTODOC](https://www.autodoc.co.uk/brembo/1661847) support the WVA 24451 product, 123 × 50 × 16 mm. The UI explicitly withholds compatibility. No donor, engine, OE or offer is inferred.
- **Corolla**. [AUTODOC](https://www.autodoc.co.uk/car-parts/shock-absorber-10221/toyota/corolla/corolla-saloon-e21/135652-1-6-vvti-zre210) lists 3358034/35. [KYB regional catalog p. 13](https://kayaba-asset.s3.ap-southeast-1.amazonaws.com/catalog-pdf/KYB_SHOCK_ABSORBERS_2024.pdf#page=13) did not resolve side and regional applicability. Require matching installation details before admitting any pair.
- **F3 front**. [TRIALLI](https://trialli.ru/catalogue/amortizatory-i-opory/amortizatory/amortizator-stoyka-peredniy-pravyy-toyota-corolla-01-ag-19351/) and [Alta Karter](https://by.alta-karter.com/amortizatory-i-stoyki/byd/f3/1/trialli-AG19351-2317) support the right-front record. The fixture and negative tests constrain year and side.

## Database inventory

These are direct counts across complete tables unless the row states a filter. Main was inspected read-only. A part group can have multiple manufacturers, numbers and applications.

| Measure | Main | Staging |
|---|---:|---:|
| Groups, total | 6,674 | 6,689 |
| Groups, active | 4,588 | 4,469 |
| Part-number links | 25,275 | 25,306 |
| Distinct normalized codes | 16,943 | 16,958 |
| Unique brand and normalized number combinations | 20,304 | 20,321 |
| Vehicle fitments | 24,189 | 24,205 |
| Fitments without a vehicle ID | 18,147 | 18,148 |
| Number and fitment links combined | 49,464 | 49,511 |
| Vehicles represented by linked IDs | 211 | 212 |
| All vehicle records | 247 | 247 |
| Active vehicles marked sold locally | 217 | 217 |
| Approximate database size at inspection | 43.8 MiB | 55.5 MiB |

Staging has 223 active vehicles and 241 with the local sale flag. The public directory uses the intersection. Its 20,568 active Egyptian applications form a subset of all fitments. The two independent product-only references are outside group and application counts. One inactive reversed year range is still unresolved.

## Evidence backlog

All 4,454 flagged groups have legacy evidence text without a qualifying URL in the group's proof. Structured links on individual numbers or fitments provide leads. Manual review is required for all 4,454, with **zero automatic approvals**. The following counts are mutually exclusive by group.

| Source | Groups | Generic or unlisted links | One recognized publisher | Several candidate publishers | No HTTPS links |
|---|---:|---:|---:|---:|---:|
| VGV factory | 2,275 | 2,275 | 0 | 0 | 0 |
| DENSO | 1,041 | 1,041 | 0 | 0 | 0 |
| KYB | 603 | 0 | 603 | 0 | 0 |
| Egypt core | 274 | 268 | 0 | 0 | 6 |
| Master families | 205 | 162 | 41 | 2 | 0 |
| MANN-FILTER | 56 | 0 | 56 | 0 | 0 |
| Total | 4,454 | 3,746 | 700 | 2 | 6 |

The two strongest leads still combine multiple unconfirmed applications. [MANN C 26 064](https://www.mann-filter.com/cn-zh/catalog/search-results/product.html/c26064_mann-filter.html) identifies VGV and MG applications. Group `vgv:filters-air-filter-u75-vx7-80400399` also lists Geely Binyue COOL and Icon. [MANN CUK 18 012](https://www.mann-filter.com/cn-zh/catalog/search-results/product.html/cuk18012_mann-filter.html) distinguishes U70 and U70 PRO engines. Group `vgv:filters-cabin-filter-u70-cuk18012` extends across 23 labels including Plus variants. The [VGV landing page](https://vgvmotor.ru/parts/) cannot prove those extensions. Split and corroborate individual applications before review.

Largest categories include interior trim (567), springs (449), electrical (271), shocks (250) and exterior body (224). Vehicle labels include VGV (2,321 groups), Toyota (477), Hyundai (293) and Audi (288). Manufacturer labels include VGV / Sinotruk Genuine (2,275), DENSO (1,142), KYB (628) and Toyota (415). U75 Plus (1,509), U70 Pro (1,503), Audi A3 8P1 (91) and Sportback 8Pa (88) are prominent. These counts overlap. Recreate the five CSVs with `npm.cmd run evidence:inventory`. The local `test-results/evidence` directory contains individual group IDs, legacy proof, code lists, candidate references, review needs, 57 vehicle brand rows, 1,459 model/brand rows, 104 manufacturer/type rows and 107 source/category rows.

**Limited release is blocked.** Only 15 reviewed groups across eight families and 12 vehicle IDs remain if unsupported records are excluded. The unchanged gate requires 14 families, 180 active vehicles, 2,000 active groups, 25 groups outside shocks and springs per family, core category coverage, zero missing proof and 100 independently reviewed cases. No subset can currently satisfy those conditions. The legacy demo remains unchanged.

## Acquisition and growth

The observed raw prefix has 47 current objects and 64 versions dated December 23, 24 and 25 (47, 11 and 6). The last raw change at 17:55:32 UTC on December 25 was in external data. Input folders used by the daily loader last changed December 23. All 20 requested keys exist. The manifest requests 16 of 18 master files, one of eight registries and three of 11 SQLite files. It requests neither PDF nor any of eight external objects. The 27 outside the manifest require rights, format and duplication review. Even within the manifest, a fetched owner-report file has no confirmed ingestion path.

The retired public and Egypt collection deployments have no active acquisition schedule. The nightly sync reads existing exports. The public harvester had a historical HTTP 404. A December 26 backup failure involved the demand backlog status constraint. Later runs succeeded. December 31 and January 1 each read 8,806 and indexed 4,588. Replaying the source set twice in an isolated database accepted 13,598 master and 31,152 bronze candidates per run with 47 and 12,829 duplicate candidates respectively. Net new links were zero. No fresh delivery was observed. The reason an upstream publisher stopped supplying files cannot be inferred from object metadata.

The dashboard measures distinct manufacturer label plus normalized number across all statuses, including OE and aftermarket identifiers. One physical part can have several numbers. The 20,318 baseline identities have unknown arrival dates. Two reviewed applications introduced three identities. No fresh automated acquisitions were established. **20,321 of 100,000 equals 20.321%, leaving 79,679**. A growth forecast would be unsupported.

1. Request versioned, licensed export files, initially for the four missing suspension applications and the largest VGV and DENSO gaps. Preserve origin, license, revision, exact product links, market, generation, engine, OE, measurements and side. Use VIN decoding only for vehicle identification.
2. Compare checksums against the previous delivery. Map only documented fields. Validate required fields and intervals, normalize codes, reject malformed rows, deduplicate and quarantine conflicts on a disposable staging copy. Record accepted, rejected, duplicate and first-seen counts independently.
3. Compare supplier identities and OE references against the primary catalog and a separate publisher. Use the evidence queue to record decisions and revision history. Stage only reviewed applications with positive and negative fixtures. Rerun the unchanged release gate. No human review button directly publishes.
4. Update the source snapshot with `python scripts/observe-bronze.py --record-staging` on the authorized workstation. This is a point-in-time metadata check. The web server has no AWS credentials or automatic snapshot schedule. Keep the existing production daily jobs running. Compare the next two deliveries by net identity additions before estimating an ETA.

## Access, workflows and limits

The active menu covers the dashboard, data, evidence, jobs, review, parts, makes, models, offers, suppliers, search analytics, catalog sources and feedback. All opened at widths 390 and 1440. The tested interactions include credentials, session reload, logout, role denial, six API families, blocked staging worker actions, date selection, charts, exports, vehicle and part filtering, page navigation, sort, empty search, evidence detail, incomplete review rejection, manual intake quarantine and spreadsheet row count. For two consecutive completed UTC weeks, the browser compared account totals, registrations, searches, empty searches and filtered page views in the exported CSV with direct SQL. Daily sums matched the current period. All four chart choices and 15 ranking selections responded. Viewer access checks covered the 13 listed screens and six API families. A rollback-only transaction verified history immutability, stale write rejection and identity deduplication. No live customer mutation, destructive action, valid lasting review decision or exhaustive click-through of every production control was performed. Five retired editors stay hidden. Question-shaped searches are distinct from chats. The retired chat route cannot provide question counts.

The temporary administrator and viewer were removed, as was the tagged manual test submission. There were no residual test identities or manual groups in the follow-up query. Google discovery and the actual OAuth redirect to Google with the localhost callback passed. With a synthetic linked identity on the test viewer, a mismatched confirmation failed and exact confirmation advanced the session epoch and invalidated the existing viewer session. This checks local authorization only. The account holder still has to complete Google consent. Owner account creation, optional Google linking and provider procedures are in [OWNER_REVIEW.md](OWNER_REVIEW.md).

**Resend** returned 401 with `restricted_api_key` when listing domains. [Resend permissions](https://resend.com/docs/dashboard/api-keys/permissions) distinguish sending from account management. The local sender is absent and a configured SMTP override points to an unavailable loopback listener. The dry run was unready. No email was sent. Verify domain and key scope, then send only to an approved recipient.

**AutomotiveDataset** returned 403 with `PLAN_RESTRICTED` on the documented Toyota model request with the configured key. No charge header was observed. This is a plan denial. Remaining quota and any further endpoint errors are unknown. [API documentation](https://automotivedataset.com/developers/parts-catalogue) describes the x-api-key header and credit-bearing calls. The legacy adapter's catalogues and keyword paths require contract checks against catalogs, car criteria, groups2 and parts2 before enabling live traffic. Denied and throttled responses now have bounded cooldowns. NHTSA vPIC can assist with VIN identification. It cannot substantiate Egyptian fitments. No subscription was changed.
