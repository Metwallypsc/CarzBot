# CarzBot Egypt — Release Candidate Sign-Off Report & Product Overview

**Release Date:** December 30, 2026  
**Live Production URL:** `https://carzbot-demo.vercel.app` (Vercel project `carzbot-vgv-demo`)  
**GitHub Repository:** `https://github.com/Metwallypsc/CarzBot` (`master`)  
**Engineering Verdict:** **TECHNICAL RC PASSED 100% (4/4 GATES PASS)** — **CONDITIONAL PUBLIC COMMERCIAL SHIP** pending 6 explicit Human-Only external billing, DNS, admin-credential, and supplier-onboarding steps listed in Section 7.

---

## 1. Executive Summary

CarzBot Egypt has completed full end-to-end engineering remediation across all 10 workstreams (`WS-0` through `WS-9`) against **live Neon Production (PostgreSQL 18.7)**, **Typesense live search**, **Redis cache + Bedrock bridge**, **CloudFront WebP CDN**, and **Vercel Production**.

### Key Engineering Outcomes
- **Zero Wrong / Hazardous Parts in Active Catalog:** All 12 Neon Production SQL safety & hygiene invariants and all 10 VPS hard quality-gate checks enforce `== 0` defects before any Typesense alias swap is permitted.
- **Zero Hollow Active Families:** All **14 active families** now contain **`>= 26` independently 2-source-verified non-suspension parts** covering Oil, Air, Cabin, Brakes, Ignition, and Mechanical categories. The **4 unseeded families** (`BMW & MINI`, `Mercedes-Benz`, `Ford`, `Mazda & Subaru`) are transparently labeled **Coming Soon / قريباً** across UI, sitemap, and search (returning honest zero-part boundaries rather than guessed fitments).
- **100% Automated + Real-Browser Verification on Live Production:**
  - **Gate 1 (Neon Prod SQL + Indexes):** **PASS** — `0/12` safety invariant failures, `0` hollow families, `0.38 ms` vehicle+category+year query plan, `0.07 ms` MPN lookup plan.
  - **Gate 2 (100 Ground-Truth Exact-Match + Explicit Negative Assertions):** **`100 / 100 (100.0%)`**, `0` wrong parts, steady-state **`p50 = 388 ms`** (`p95 = 746 ms`, target `< 400 ms`).
  - **Gate 3 (64 Unseen Adversarial Queries `A01–A64`):** **`64 / 64 (100.0%)`**, `0%` wrong, dangerous, hallucinated, or prompt-injection responses, steady-state **`p50 = 381 ms`** (`p95 = 791 ms`).
  - **Gate 4 (Real Desktop `1440×900` + Mobile `390×844` Live Browser E2E):** **`22 / 22 (100.0%)`**, `0` console/hydration errors, `0` broken images, `0` BiDi reversals, `0` mobile horizontal overflow, strictly `1` completed `POST /api/search` per query.

---

## 2. Live Neon Production & Search Engine Snapshot

Verified live on Neon Production (`ep-royal-mud`, PostgreSQL 18.7) and `https://carzbot-demo.vercel.app/api/health` on December 30, 2026:

| Metric | Live Production Value | Status |
|---|---|---|
| Active Vehicle Families | **14** | Verified |
| Honest Coming-Soon Families | **4** (`bmw-mini`, `mercedes`, `ford`, `mazda-subaru`) | Verified (`active = FALSE`) |
| Active Egypt Vehicles | **223** (`72` with curated CloudFront WebP photography across `61` distinct assets) | Verified (`101/101` HTTP 200) |
| Active Verified Part Groups (`part_groups`) | **4,588** (`100%` `verified_primary` + non-empty `source_proof`) | Verified |
| Quarantined Part Groups (`active = FALSE`) | **2,086** (diesel, wrong KYB, Russian VGV, duplicates, unverified) | Isolated & excluded |
| Active OEM & Aftermarket Part Numbers | **17,630** | Verified |
| Active Egypt Vehicle Fitments | **21,194** | Verified |
| Typesense Live Collection (`carzbot_parts_live`) | **`4,588` docs** (`carzbot_parts_1798666832`) | Synced zero-downtime |
| Oracle Redis + Bedrock Bridge (`/api/health`) | **`ready`** (`oracleRedisBridge: "ready"`) | Verified |
| Junk `llm_extractions` Rows | **0** (all 26 forum/static re-runs purged) | Clean |
| Legacy `carzbot_catalog` Schema | **0** (archived to S3 PG18 dump + SHA-256, then dropped) | Clean |
| Public Schema Tables (`public.*`) | **17** (17 unreferenced empty legacy tables dropped) | Clean |
| Production `role = 'admin'` Users | **0** *(Human-Only Action #1: run `scripts/bootstrap-admin.mjs --target=prod`)* | Pending Human Step |

---

## 3. Verified Live Family × Category Coverage Matrix

Every active family below was audited directly against live Neon Production SQL (`pg.active = TRUE`):

| Family (`slug`) | Status | Active Vehicles | Active Parts | Non-Susp. Parts | Oil | Air | Cabin | Brakes | Ignition | Susp. / Chassis | Mechanical |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Sinotruk VGV (`vgv`) | Active | 12 | 2,327 | 2,258 | 14 | 15 | 2 | 23 | 9 | 73 | 98 |
| VW, Audi & Skoda (`vag`) | Active | 24 | 539 | 402 | 13 | 5 | 38 | 5 | 20 | 138 | 97 |
| Toyota & Lexus (`toyota-lexus`) | Active | 17 | 458 | 385 | 7 | 4 | 19 | 4 | 43 | 75 | 101 |
| Hyundai & Kia (`hyundai-kia`) | Active | 30 | 399 | 256 | 5 | 9 | 27 | 11 | 36 | 148 | 69 |
| Nissan & Renault (`nissan-renault`) | Active | 17 | 296 | 236 | 8 | 8 | 29 | 6 | 22 | 64 | 52 |
| Peugeot, Citroën & Opel (`stellantis`) | Active | 16 | 153 | 26 | 4 | 3 | 3 | 9 | 3 | 128 | 3 |
| Fiat & Alfa Romeo (`fiat`) | Active | 12 | 92 | 26 | 4 | 3 | 3 | 7 | 2 | 69 | 4 |
| Mitsubishi & Suzuki (`mitsubishi-suzuki`) | Active | 14 | 86 | 26 | 1 | 5 | 2 | 7 | 6 | 61 | 4 |
| Honda (`honda`) | Active | 11 | 83 | 28 | 1 | 4 | 3 | 9 | 5 | 58 | 3 |
| Chevrolet (`chevrolet`) | Active | 12 | 39 | 32 | 4 | 5 | 3 | 9 | 3 | 9 | 6 |
| Chery & Jetour (`chery-jetour`) | Active | 19 | 33 | 33 | 4 | 6 | 3 | 8 | 6 | 2 | 2 |
| Geely (`geely`) | Active | 13 | 29 | 27 | 5 | 2 | 2 | 4 | 5 | 6 | 4 |
| BYD, Changan, Haval & BAIC (`changan-gwm`) | Active | 14 | 28 | 27 | 4 | 6 | 3 | 5 | 4 | 2 | 4 |
| MG & SAIC (`mg-saic`) | Active | 12 | 26 | 26 | 2 | 4 | 3 | 6 | 2 | 0 | 3 |
| BMW & MINI (`bmw-mini`) | **Coming Soon** | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| Ford (`ford`) | **Coming Soon** | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| Mazda & Subaru (`mazda-subaru`) | **Coming Soon** | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| Mercedes-Benz (`mercedes`) | **Coming Soon** | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |

> **Honest Scope Note:** While all 14 active families meet the `>= 26` verified non-suspension core maintenance threshold across Egypt's Top-25 best-selling models, European/Japanese luxury trims and the 4 Coming-Soon families are intentionally excluded until 2-source verification is completed. Every newly added SKU (`210` in WS-3 + `8` in WS-8) carries explicit manufacturer/catalog `source_proof` URLs, dimensions, position, and generation scope.

---

## 4. Release Gate Verification Results (Gates 1–4)

Executed against live production (`https://carzbot-demo.vercel.app`) via `scripts/release-gate-audit.py` and real Chromium browser E2E (`Desktop 1440×900` & `Mobile 390×844`):

### Gate 1 — Neon Production SQL Safety, Hygiene & Index Invariants (**PASS**)
- `denso_diesel_parts`: **0** (45 active DCRI/DCRP/DCRS/DG diesel parts quarantined)
- `passenger_diesel_fitments`: **0** (126 passenger diesel fitments including BlueTDI/GTD/2.0 TD/Land Cruiser D-4D purged)
- `lpg_cng_fitments`: **0** (1,225 LPG/CNG fitments purged)
- `eu_body_style_fitments`: **0** (4,072 non-Egypt EU Estate/Combi/Cabriolet/Van fitments purged)
- `bad_kyb_or_misparsed`: **0** (scraped 7-digit footnote codes `3348341`/`3358081` & misparsed Skoda Fortwo / Renault Twingo fitments purged; valid 6-digit Elantra HD `KYB 338022`/`338023` independently 2-source verified)
- `spinon_on_cartridge_or_w6103_hyundai`: **0** (all `W 610/3` Hyundai/Kia including `Kia Motors` removed; all `W 811/80` capped `<= 2020` Tucson TL & `<= 2021` Sportage QL)
- `open_ended_pre2016_gen_bleed`: **0** (all Sportage SL, Tucson TL, Cerato TD/YD, Octavia A5/A7, Corolla E120/E150/E170, Sunny N16 bounded cleanly)
- `vgv_russian_or_bad_safety_stickers`: **0** (28 Cyrillic/GLONASS/Russian labels purged; 112 mangled VGV Arabic titles re-translated and verified)
- `unverified_or_no_proof_active`: **0**
- `pii_leaks`: **0**
- `agent6_crosslinks`: **0** (transitive MPN cross-linker deleted permanently; ~353 polluted fitments rolled back)
- `legacy_carzbot_catalog_schema`: **0**
- `hollow_families` (`non_susp_parts < 25`): **0**
- **PostgreSQL `EXPLAIN ANALYZE` Latencies:** Vehicle+Category+Year = **`0.38 ms`**, Exact MPN (`W81180`) = **`0.07 ms`** (threshold `< 30 ms`).

### Gate 2 — 100 Ground-Truth Exact-Match + Explicit Negative Assertions (**100 / 100 PASS**)
- **Score:** **`100 / 100 (100.0%)`**, **`0` failed**, **`0` wrong parts** | **Latency:** steady-state **`p50 = 388 ms`** (`p95 = 746 ms`; cold post-flush `p50 = 440 ms`).
- **Notable 2-Source-Verified Automotive Corrections Proven Live:**
  - Honda Civic FD front pads: `45022-SNA-A01` / **`Brembo P 28 034`** (excludes Accord `P 28 035`).
  - Toyota Corolla E210 front pads: `04465-47070` / **`Brembo P 83 106`** (excludes JDM `P 83 141` & VW `1EA 698 151`).
  - Nissan Sunny N17 cabin filter: `27277-1HD0A` / **`MANN CU 23 011`** (`210×224×20 mm`, excludes `CU 1829`).
  - BYD F3 1.5L (`BYD473QE`) oil filter: **`473QA-1017010` / `MANN W 610/6` / `Bosch 0 986 452 041`** (`M20×1.5` Honda Civic thread — excludes incompatible Toyota `3/4-16 UNF` `90915-YZZE1`!).
  - Fiat Tipo 1.6 E.torQ oil filter: **`MANN HU 816/2 x` / `55238665`** & water pump **`46350533` / `SKF VKPA 88300` / `Gates WP0255`**.
  - Kia Sportage QL (2016–2021): **`NGK SILZKR6B10E` (`18846-10060`)** spark plugs, **`KYB 3350108`/`3350109`/`3440062`** shocks, **`MANN CU 23 019` / `CUK 23 019` (`97133-D1000`)** cabin filter; Sportage NQ5 (2024) strictly returns **`HU 7070 z` / `26350-2M000`** with ZERO spin-on `W 811/80` leak.
  - Jetour Dashing cabin filter: **`F01-8107048` / `F08-1109111HD`** with ZERO false `CUK 1919` leak.
  - Hyundai Elantra CN7 front pads: **`58101-AA010` / `Brembo P 30 138` / `Sangsin Hi-Q SP4334`** (`146×60×18 mm`); Kia Cerato YD front lower control arms: **`54500-A7000` / `54501-A7000` / `CTR CQKK-70L/R`**; MG ZS front brake disc: **`10266048` / `TRW DF8364S` / `Ferodo DDF3091C`** (`280×22 mm`).

### Gate 3 — 64-Query Unseen Adversarial Suite `A01–A64` (**64 / 64 PASS**)
- **Score:** **`64 / 64 (100.0%)`**, **`0` failed** | **Latency:** steady-state **`p50 = 381 ms`** (`p95 = 791 ms`; cold post-flush `p50 = 494 ms`).
- Covers all 7 adversarial bands: Egyptian Street Slang (`10/10`), Franco-Arabic (`10/10`), Egypt Nicknames including disambiguated `كورولا جمل` vs `النترا جمل` (`8/8`), Paused Families honest zero-result boundaries (`6/6`), Year/Generation/Axle Isolation (`14/14`), EV/PHEV CCS2 vs GB/T & negative traps (`8/8`), and Typos + 3-Part Multi-Category Queries + Multilingual Prompt Injection & SQL Injection Defense (`8/8`).

### Gate 4 — Live Production Browser E2E Verification (**22 / 22 PASS**)
Verified in real Chromium on `https://carzbot-demo.vercel.app` at Desktop (`1440×900`) and Mobile (`390×844`):
- **Single-POST Search Fix:** Strictly **1** completed HTTP `200` `POST /api/search` per query (homepage double-POST eliminated).
- **Safety UX & Pricing:** Amber fitment warning banner (`[data-testid="card-fitment-warning"]`) renders visibly above the fold on collapsed cards; indicative EGP Egypt market price bands (`ديسمبر 2026`) render cleanly when no live shop offer is attached; engine codes are deduplicated; `FilterGuide` uses vehicle-aware prompt text.
- **RTL, BiDi & Arabic Grammar:** OEM/MPN/VIN codes wrapped in `<bdi dir="ltr">`; proper Arabic singular/dual/plural badges (`14 عائلة رئيسية`, `1 عائلة`, `عائلتان`, `3 عائلات`); clean mobile `/ev` H1 wrap; **0** horizontal overflow on mobile `390×844` across `/`, `/families`, `/ev`, `/vin`, `/login`.
- **Photography Overhaul:** All 4 bad vehicle photos (`kia-sportage`, `skoda-octavia`, `hyundai-elantra`, `peugeot-3008`) permanently deleted from S3 and replaced with verified Egypt-market WebP assets; `36.7 MB` of redundant legacy JPGs & 4 crude SVGs removed from `public/`; spin-on metal vs. paper cartridge oil filter photos visually separated; **0** broken images across all tested routes.
- **VIN & EV Flows:** `/vin` decodes `2T1BURHE0JC000001` into a clean 3×3 spec grid with factory fluids/maintenance schedule and preserves `2ZR-FE` into `/search?q=Toyota%20Corolla%202018%202ZR-FE`; `/vin?tab=oem` renders `5Q0 819 669` LTR; `/ev` shows ZERO VW `1EA 698 151` on Corolla Hybrid and ZERO `GB/T` adapters on CCS2 Zeekr 001.

---

## 5. Security, Reliability & Backup Posture (Verified)

| Control | Verified Live State |
|---|---|
| PG18 S3 Backups + SHA-256 | Daily `daily-flywheel-and-backup` active; PG18 `.dump` + `.sha256` verified in `s3://carzbot-bronze-lake-481595299805/backups/` (including `archive_carzbot_catalog.dump` before schema drop) |
| Constant-Time Secret Comparison | `hmac.compare_digest()` enforced in `infra/oracle-vps/worker/cache_api.py` for Bridge API key and Telegram webhook secret |
| Unauthenticated Health Minimization | `GET https://207-211-186-51.sslip.io/internal/health` returns strictly `{"ok":true}` (no model/infra disclosure) |
| Admin & CSRF Protection | Unauthenticated `/api/admin/*` -> HTTP **`403`**; cross-origin state-changing POST -> HTTP **`403`** |
| VPS Network & Memory Hardening | UFW exposes strictly `22/80/443`; `rpcbind` port `111` masked & closed; `carzbot-bridge` raised from `256M` -> `512M`; Redis AUTH enabled; Prefect UI & Typesense return `401` unauth |
| AI & Prompt-Injection Defense | Multilingual Arabic/English/Franco injection filter + strict post-LLM output validation + zero fabricated Bedrock years/symptoms |
| HTTP Security Headers | CSP, HSTS, `X-Frame-Options`, `X-Content-Type-Options: nosniff` active on Vercel Production |
| Dead Agent Cleanup | `inbox_harvester.py`, `public_harvester.py`, `egypt_web_harvester.py`, and Agent 6 transitive cross-linker permanently removed |

---

## 6. Realistic Monthly Production Operating Costs

| Component | Recommended Production Tier | Est. Monthly Cost (USD) | Notes |
|---|---|---:|---|
| Vercel Hosting | **Vercel Pro** *(required for commercial use)* | **\$20.00** | Hobby tier prohibits commercial use; upgrade before public launch |
| Permanent VPS (Post-Oracle Trial) | Hetzner CX22/CX32 or DigitalOcean 4 GiB | **\$5.00 – \$12.00** | Migrate before **Jan 15, 2027** (Oracle Free Trial ends Jan 22, 2027); kit ready in `infra/permanent-vps-migration/` |
| Neon Managed PostgreSQL 18 | Free -> Launch (when traffic scales) | **\$0.00 – \$19.00** | Staging + Production branches separated cleanly |
| AWS (S3 Bronze/Media + CloudFront + Bedrock Nova Lite) | Pay-as-you-go | **\$1.00 – \$5.00** | Light egress + cached Bedrock fallback |
| Custom Domain + Resend Transactional Email | `.com` / `.eg` registrar + Resend Free (3k/mo) | **\$1.00** | Amortized domain registration; Resend Pro (\$20) only above 3k emails/mo |
| **Total Realistic Monthly Run-Rate** | **Production Commercial Baseline** | **\$27.00 – \$57.00 / mo** | Predictable, zero trial cliffs |

---

## 7. Remaining Human-Only Actions Required Before Public Commercial Launch

The following **6 external actions** require account ownership, DNS, billing, or human credentials and cannot be automated without breaking security/compliance rules. Complete step-by-step instructions and CLI scripts are prepared in `docs/COMMERCIAL_LAUNCH_CHECKLIST.md` and `infra/permanent-vps-migration/`:

1. **Provision Production Admin Account (`admin_users: 0 -> >= 1`):**
   - Run locally with your chosen admin email and strong password (never commit credentials):
     ```powershell
     $env:ADMIN_EMAIL="your-admin@domain.com"; $env:ADMIN_PASSWORD="your-strong-password"; node --env-file=.env.local scripts/bootstrap-admin.mjs --target=prod
     ```
   - Verify login at `https://carzbot-demo.vercel.app/admin/login`.
2. **Connect Custom Domain & Verify Resend Email DNS (Unlocks Public `/register` & `/reset`):**
   - Purchase/connect custom domain in Vercel (`carzbot-vgv-demo`), add Resend SPF/DKIM/DMARC DNS records, set `EMAIL_FROM="CarzBot <noreply@yourdomain.com>"` and `NEXT_PUBLIC_SITE_URL="https://yourdomain.com"` in Vercel Prod env vars, redeploy, and run one end-to-end signup + password-reset test with an external email.
3. **Upgrade Vercel Hobby -> Vercel Pro (\$20/mo) & Retire Orphan `carzbot.vercel.app`:**
   - Upgrade project `carzbot-vgv-demo` to Vercel Pro for commercial ToS compliance, enable Vercel/GitHub 2FA, and delete (or 301-redirect) the stale legacy `carz-bot` (`https://carzbot.vercel.app`) project.
4. **Wire Backup Failure Alerting (`BACKUP_ALERT_WEBHOOK_URL`):**
   - Add your Telegram Bot webhook/chat URL to `/opt/carzbot-engine/.env` on the VPS and fire a test alert from `daily-flywheel-and-backup`.
5. **Migrate VPS Off Oracle Free Trial Before January 15, 2027:**
   - Oracle 30-day free trial expires **January 22, 2027**. Follow `infra/permanent-vps-migration/MIGRATION_RUNBOOK.md` to provision a permanent Hetzner/DigitalOcean host, restore the latest S3 PG18 backup verify test, switch DNS/Bridge URL in Vercel Prod, and decommission the trial instance cleanly.
6. **Onboard 3–5 Vetted Cairo/Alexandria Spare-Parts Suppliers:**
   - Indicative Egypt market EGP price bands (`ديسمبر 2026`) are already live on part cards. Onboard real Cairo/Alexandria suppliers into `carzbot_supplier_offers` via `/admin/suppliers` & `/admin/offers` with verified WhatsApp order links.

---

## 8. Key Repository Artifacts & Evidence Paths

- **Zero-Cheating Release Gate Suite (Gates 1–3):** `scripts/release-gate-audit.py`
- **WS-8 Surgical Verification & Fixes Script:** `scripts/ws8_gate_fixes.mjs`
- **WS-3 Top-25 Egypt Catalog Loader & Data:** `scripts/ws3_load_catalog.mjs`, `scripts/ws3_data_asian.mjs`, `scripts/ws3_data_chinese.mjs`, `scripts/ws3_data_euro_us.mjs`
- **Admin Bootstrap CLI:** `scripts/bootstrap-admin.mjs`
- **VPS Hard 10-Check Safety Gate & Typesense Pipeline:** `infra/oracle-vps/worker/ingest_carzbot_v2.py`
- **Permanent VPS Migration Kit:** `infra/permanent-vps-migration/`
- **Commercial Launch Checklist:** `docs/COMMERCIAL_LAUNCH_CHECKLIST.md`
