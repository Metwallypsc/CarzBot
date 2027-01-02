# CarzBot · Private review · 2 January 2027

**Ready for testing on this PC. Public launch remains blocked.** [Sign in](http://localhost:3000/admin/login) · [Analytics](http://localhost:3000/admin) · [Data](http://localhost:3000/admin/data) · [Parts evidence](http://localhost:3000/admin/evidence) · [Windows owner instructions](OWNER_REVIEW.md)

The development branch is [dev/launch-readiness-20270101](https://github.com/Metwallypsc/CarzBot/tree/dev/launch-readiness-20270101). All nine original commits through 49509c6 are ancestors. Application changes through 4f86a9f were built against the separate staging database. The first [GitHub Actions run](https://github.com/Metwallypsc/CarzBot/actions/runs/53284236257) passed. Check the branch for the latest result. No production merge, deployment, data edits, schedule changes or paid services.

## Review the product

1. Confirm [health](http://localhost:3000/api/health) shows staging. On this PC use the existing staging administrator. One persistent admin and two viewers were observed outside the tests. Use the Windows launcher if the local service stops. Do not enter credentials in unverified previews.
2. In **نظرة عامة**, choose a preset or date range, compare the solid and dashed series, and drill into pages, sources and search gaps. The last 30 minutes chart is always site-wide. The current-day figure is partial. The dashboard uses CarzBot records. No third-party tracker was added.
3. New aggregate page counts start on 2 January in staging. The footer choice and the previous analytics identifiers are gone. Browser Do Not Track and Global Privacy Control suppress these counters. Server-side quota, search history and login remain separate. **أرشيف الجمهور** contains earlier opt-in data only. Unique visitors, sessions, retention and user journeys cannot be reconstructed from daily totals. Search wording estimates do not represent chatbot use.
4. Open **التحقق من القطع** or follow the evidence link beside a part. Filter by type and state. Export the CSV. Compare OE number, engine, generation, years, side, dimensions and each publisher before recording a decision. The audit trail does not authorize publication.

Screenshots and test activity include automated searches and temporary QA accounts. They are evidence of the staging interface, not customer demand. The temporary users and tagged test submission were removed.

## Verification

| Check | 1 January owner review | 2 January rerun |
|---|---|---|
| Admin runtime | Permanent admin absent | One persistent admin, runtime check passed |
| Build, lint and TypeScript | Passed | Passed, 42 static outputs |
| Staff UI | 13 pages at two widths | 13 × 2 passed at 390 and 1440 px. No page overflow, navigation overlap or visible error alerts |
| Report integrity | Initial controls checked | Both periods and daily CSV matched SQL. Chart options, ranking controls, filters, empty state and category export passed |
| Public browser cases | 26/26 | 26/26 |
| Playwright search specs | 3/3 | 4/4 including Aveo and Yaris exclusions |
| Original search suite | 96/100 | 96/100, median 583 ms, p95 1,089 ms |
| Exact fitment fixtures | 15/15 | 16/16, median 594 ms, p95 2,040 ms |
| Adversarial suite | 64/64 | 64/64, median 578 ms, p95 984 ms |
| Missing group proof | 4,454 of 4,469 | 4,451 of 4,467 active groups |
| Release | Held | Gates 1 and 2 failed. Gates 3 and 4 passed |

Search unit tests, provider mocks, three collection tests, five release guard tests, analytics, browser privacy, search feedback, offer authorization, evidence policy, immutable history, rollback and staging isolation passed. Two known feature events incremented the counter by exactly two. GPC, DNT, foreign origin and extra identifier submissions created no increments. Historical events stayed unchanged. Credential login, reload, logout, ordinary viewer denial, staff API checks and controlled role changes passed. The Google redirect was checked. Completing Google's interactive sign-in remains with the owner. We did not exercise every destructive or live operator action.

The saved release audit is `test-results/jan2-verified.json`. The separate catalog SQL check also failed on the same missing proof. The two measured medians in the search gate must be below 400 ms. This run includes network calls to Neon and concurrent QA traffic. Both SQL plans were under 1 ms. A regional test with isolated settings is still needed before capacity conclusions.

[The seven original queries, expected results, root causes and references](STAGING_REPORT.md#seven-original-search-failures) still apply. Q047, Q063 and Q072 pass. Q039 Fiat Tipo, Q042 Sportage 2019, Q049 Ciaz front and Q071 Corolla 2022 front returned HTTP 200 with zero eligible parts. Matching a number alone does not resolve suspension variants. Preserve the existing tests.

## Part verification

Three exact staging revisions were backed up privately. Two overlapping Aveo filter claims were held. One scoped Chevrolet Aveo T250 saloon F15S3 entry connects C 2324 and OE 96536696 using [MANN](https://www.mann-filter.com/mea-en/catalogue/search-results/product.html/c2324_mann-filter.html), [Spareto](https://spareto.com/products/mann-filter-air-filter/c-2324) and [AUTODOC](https://www.autodoc.co.uk/car-parts/air-filter-10360/chevrolet/aveo/aveo-saloon-t250-t255/22627-1-5). The existing supplier number contributed zero additional distinct identities. The XP90 Yaris fan claim was held because [DENSO page 798](https://assets.denso-am.eu/production/attachments/Engine-Cooling-Catalogue-Multilingual.pdf#page=798) and the [P1 listing](https://www.autodoc.co.uk/car-parts/radiator-fan-10437/toyota/yaris/yaris-scp1-nlp1-ncp1/14287-1-3-ncp10-scp12) did not establish the later generation. A repeat staging transaction preview found no remaining inserts or holds.

**Only 16 active groups have reviewed evidence across 9 families and 13 vehicle IDs.** The limited release would still miss the existing group, vehicle, family, category and fixture requirements. It cannot be released under the current gate. Another 84 reviewed cases are needed to reach 100.

| Missing proof by source | Groups |
|---|---:|
| VGV factory | 2,275 |
| DENSO | 1,041 |
| KYB | 603 |
| Egypt core | 272 |
| Master families | 204 |
| MANN | 56 |

All 4,451 pending groups need independent evidence. No automatic approvals. The group proof lacks qualifying URLs. Structured number and fitment links give 3,743 generic or unlisted sources, 700 single recognized publishers, 6 with no HTTPS references and 2 multi-publisher leads. The two VGV filter groups span multiple vehicle lines and have incomplete years and vehicle links.

Across 20,790 associated fitments, 2,902 groups have at least one missing engine, 2,146 have missing vehicle links, 847 have year gaps, 806 lack OE numbers and 1,371 are safety-sensitive. These categories overlap. Run `npm.cmd run evidence:inventory` for the detailed CSVs under `test-results/evidence`. They cover 4,451 distinct group IDs, 57 brand rows, 1,459 brand and model rows, 104 manufacturer and kind rows and 107 source and category rows.

## Database and acquisition

| Measure | Main, read only | Staging |
|---|---:|---:|
| Groups, all | 6,674 | 6,690 |
| Active groups | 4,588 | 4,467 |
| Part-number links | 25,275 | 25,308 |
| Distinct normalized codes | 16,943 | 16,958 |
| Distinct brand and normalized number pairs | 20,304 | 20,321 |
| All applications | 24,189 | 24,206 |
| Active Egyptian applications under active families | 21,194 | 20,566 |
| Applications without a vehicle ID | 18,147 | 18,148 |
| Links plus applications | 49,464 | 49,514 |
| Linked vehicle IDs | 211 | 212 |
| Vehicle records / active and sold locally | 247 / 217 | 247 / 217 |
| Database size at inspection, MiB | 43.8 | 55.6 |

The collection indicator is **20,321 of 100,000 distinct brand and number pairs**. This is 20.321% with 79,679 remaining. A physical part may have several numbers. The initial 20,318 pairs have unknown dates. No new acquisition was inferred from a correction, an index refresh or QA. The previously inspected 47 raw objects last changed on December 25. The nightly job synchronizes the existing inputs. The [source analysis](STAGING_REPORT.md#acquisition-and-growth) covers retries, duplicates and inputs outside the manifest.

Start with licensed VGV and DENSO exports and the four requested suspension builds. Record publisher, rights, dated revision, source URLs and delivery cadence. Compare checksums and identifiers, ingest changed rows into isolation, quarantine disagreements and verify the exact applications before any publication. Rerun the inventory, compare first-seen identities and investigate zero-growth batches. A completion date needs sustained fresh input.

## Environment and owner dependencies

The production web revision is 54edeb5. GitHub master is e1cbbe2. The mounted Oracle worker has no independently confirmed commit. Automatic branch previews redirected anonymous health requests. Their database and authentication scopes remain unverified. Both localhost database connections are pinned to the dedicated staging branch. The launcher excludes production workers, index, bridge and outbound mail. The staging and live read-only operations checks passed. Main still lacks app SQL patches 0015 and 0016 and engine patches 005 through 007.

- **For local review** sign in privately and review the dashboard. For Google, complete the interactive flow on the registered origin.
- **For coverage** provide licensed manufacturer and independent application records for the builds described in the [supplier steps](OWNER_REVIEW.md#provider-actions-only-if-those-services-are-needed). The AutomotiveDataset 403 reported a plan restriction. Use a current entitlement or an approved export. No upgrade is requested.
- **For delivery** check the domain and authorized sender. The Resend 401 was for listing domains with a sending-only key. Delivery remains untested. Use the one-recipient command in the [owner instructions](OWNER_REVIEW.md). Keep all keys private.
- **For hosted review only** verify protected branch-specific Vercel settings before logging in. A repository administrator can require the application check on master. No production approval is requested while the gates fail.

[Access matrix](ACCESS_MATRIX.md) · [Deployment order and rollback](DEPLOYMENT.md) · [Infrastructure inventory](INFRASTRUCTURE.md) · [Architecture](ARCHITECTURE.md) · [Open work](TASKS.md)
