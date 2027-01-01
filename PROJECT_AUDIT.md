# Launch audit · 1 January 2027

**Hold public release.** The historical [release review](CarzBot_Release_Candidate_SignOff_Report.md) remains applicable. The production demo responds normally, but readiness requires catalog evidence and operator access. Tests and review traffic are included in historical operational counters.

| ID | Severity | Finding and cause | Remediation | Status and evidence |
|---|---|---|---|---|
| A1 | P0 | Production nightly success uses older publication checks. Active groups lack two independent catalog URLs | Review source and application evidence, quarantine only after backup and approval, enforce current gate | Blocked. Direct SQL gate on main found 4,588 missing evidence, 140 fuel flags, 95 KYB/model flags, 26 generation and 7 VGV/safety flags. Staging clears those four checks but 4,454 of 4,467 lack evidence |
| A2 | P0 | Both branches have two viewer accounts and no staff. No owner was provisioned | Owner-only bootstrap on a unique email and verify actual login | Blocked for owner enrollment. Role counts queried read-only |
| A3 | P1 | Master CI failed search tests in run 57. Production deploys independently of that check | Base changes on reviewed branch, require checks before release | Review runs 58 and 59 passed. Local search suite and five Python checks passed. Protection off |
| A4 | P1 | Production was deployed at 54edeb5, behind master e1cbbe2 and review 842d3c4. Four worker files differ from review | Compare hashes and release web and worker separately | Production unchanged. No web source diff between live commit and master |
| A5 | P1 | Hosted registration and recovery delivery uncertain | Validate sender and delivery privately | Open. Local Resend domain lookup 401, hosted provider endpoints reachable |
| A6 | P1 | Dashboard substitutes a fixed 12 and zeros on database failure. No session or acquisition measurement | Add private first-party reporting and explicit unavailable states | In progress |
| A7 | P1 | Sync downloads all artifacts and reports indexed groups as writes. Earlier harvester deployments retired | Add incremental validation, separate quality and growth measures | In progress. Latest main sync read 8,806 and indexed 4,588 |
| A8 | P2 | Brand page redirects to search, navigation prioritizes corporate groups | Expose a bilingual brand directory with model, year and spec filtering | In progress |
| A9 | P2 | Staging has different data but local environment includes hosted engine clients | Isolate test endpoints, document deployment and recovery | In progress |
| A10 | P3 | Admin menu takes over mobile viewport | Compact navigation with keyboard access | In progress |

Main has 6,674 groups, 25,275 part-number links, 24,189 fitments, 247 vehicles and 3,407 search events. The two link tables total 49,464 rows. Only 20,304 distinct brand and normalized number pairs exist. 18,147 fitments have no vehicle ID. Retain free-text evidence separately from confirmed applications. Staging has 6,687 groups, 25,302 number links and 24,203 fitments. These are direct counts, not PostgreSQL estimates.
