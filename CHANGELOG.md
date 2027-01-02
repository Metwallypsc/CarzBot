# Changes

## Research sources · 2027-01-02

- Added a staging-only source dashboard and CSV exports. Imported registry leads, checked KYB PDFs and connected NHTSA model and recall queries.
- Added optional permission-scoped Meta Page and local DeAlgo readers. Verified their parsing with offline tests only. [Results and setup](SOURCE_REVIEW.md).

## Development branch · 2027-01-02

- Published dev/launch-readiness-20270101. The production branch and main database were left unchanged.
- Added an internal analytics overview, previous-period overlays, a 30-minute search view and drill-down reports. Replaced optional visitor tracking with daily aggregate counters, removed the footer switch and retained browser privacy controls. Applied 0016 to staging only.
- Linked parts to review details. Added category filters, safety and coverage fields, publisher checks, CSV reconciliation and a visible history boundary for aggregate counters.
- Held two duplicate Aveo claims and a conflicting Yaris fan application. Verified a scoped T250 F15S3 air filter. [See verification and known blockers](JAN2_REVIEW.md).

## Unreleased · owner review on 2027-01-01

- Start isolated local staging and set up the owner with private Windows prompts. Rejected viewers at staff login and disabled live job triggers in staging.
- Added revision-aware evidence review, source history, complete filtered CSVs and an identity-based acquisition dashboard. New manual claims stay inactive. Engine patches 006 and 007 applied only on staging.
- Added separately documented BYD F3 filter and right-front applications plus exact product-only results. Retained negative checks. Original regressions improved to 96/100 and all 64 adversarial checks passed.
- Corrected staff filters, pagination, mobile layout, question labels and inventory definitions. Added browser and database tests, denied-request cooldowns and a controlled one-recipient email check. See [report](STAGING_REPORT.md) and [setup](OWNER_REVIEW.md).

## Unreleased · original nine commits on 2027-01-01

- Verified live inventory and production catalog counts from the green review branch. Reproduced the release hold and checked recovery locally. No production changes.

- Created internal staff reporting, explicit privacy controls and consent-aware measurement. Updated the privacy policy in both languages.
- Added the collection status page, growth and quality views and idempotent validation. Removed the nightly prefix deletion. Applied additive database patches to Neon staging only.
- Replaced the brand redirect with a bilingual directory with filters and local marks. Individual shortcuts retain generation and component selections. Corrected historical engine display, OEM offer joins and public listing contact handling.
- Added readiness and operations checks, Compose health probes and log limits, conditional legacy navigation and loopback browser tests. Changed the release audit defaults to local test traffic.
- Release remains blocked by catalog quality, operator provisioning and integration sign-off. See [audit](PROJECT_AUDIT.md).
