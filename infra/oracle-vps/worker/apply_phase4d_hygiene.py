"""
Phase 4D Idempotent Catalog Hygiene, Diesel Engine-Code Scrub, Discontinued-Gen Caps & Diagnostic Seed.
Applies all primary-source-verified Part A fixes + `oil_leak_smoke` diagnostic rule atomically and idempotently
against the target Neon Postgres `DATABASE_URL` (Staging first; Production ONLY after independent sign-off).

Usage:
  DATABASE_URL=... python infra/oracle-vps/worker/apply_phase4d_hygiene.py
"""
import json
import os
import sys
from urllib.parse import urlparse

import psycopg


RAW_DIESEL_RX = (
    r"\m(tdi|crdi|hdi|bluehdi|buehdi|dci|cdti|multijet|jtd|jtdm|tdci|sdi|dti|d-?4d|"
    r"di-d|i-ctdi|i-dtec|ddis|diesel|1nd-?tv|1ad-?ftv|2ad-?ftv|1cd-?ftv|d4fb|d4fd|"
    r"d4ea|d4fa|d4hb|k9k|m9r|r9m|dv6|dw10|bkd|bxe|bls|cayc|cffb|clha|crlb|ddya|"
    r"199a[23]|188a[89]|4n13|4n14|n16a1|n22a|n22b)\M"
)

COMMERCIAL_DIESEL_ALLOW_RX = (
    r"\m(hilux|hiace|land\s*cruiser|prado|fortuner|doblo|fiorino|ducato|boxer|jumper|"
    r"partner|berlingo|kangoo|l200|triton|navara|d-?max|sprinter|crafter|transporter|"
    r"caddy|master|trafic|movano|vivaro)\M"
)

GEN_CAPS = [
    ("Octavia A7/III", "Skoda", r"octavia.*(\miii\M|\ma7\M|\m5e\M)", 2020),
    ("Sportage SL/III", "Kia", r"sportage.*(\msl\M|\miii\M)", 2015),
    ("Tucson LM/ix35", "Hyundai", r"(tucson.*\mlm\M|\mix35\M)", 2015),
    ("Cerato TD/II", "Kia", r"cerato.*(\mtd\M|\mii\M)", 2013),
    ("Cerato YD/K3/III", "Kia", r"cerato.*(\myd\M|\mk3\M|\miii\M)", 2018),
    ("Corolla E150", "Toyota", r"corolla.*\me150?\M", 2014),
    ("Corolla E170", "Toyota", r"corolla.*\me1[78]0?\M", 2019),
    ("Lancer CS/VII", "Mitsubishi", r"lancer.*(\mcs\M|\mpuma\M|\mvii\M)", 2013),
    ("Lancer CY/VIII", "Mitsubishi", r"lancer.*(\mcy\M|\mshark\M|\mex\M|\mviii\M)", 2019),
    ("Elantra MD/V", "Hyundai", r"elantra.*(\mmd\M|\mud\M|\mv\M)", 2016),
]

OIL_LEAK_CAUSES = [
    {
        "titleAr": "جوان وش سلندر / جوان غطاء التاكيهات",
        "titleEn": "Head gasket / valve cover gasket",
        "whyAr": "السبب الأشهر لرشح الزيت حول الموتور أو خلط الزيت بالمياه.",
        "whyEn": "Common source of external engine oil leaks or internal coolant/oil mixing.",
        "category": "head_gasket",
        "searchAr": "جوان وش سلندر",
        "searchEn": "head gasket",
    },
    {
        "titleAr": "طقم شنابر / أولسيه صبابات",
        "titleEn": "Piston rings / valve stem seals",
        "whyAr": "خروج دخان أزرق مع الدوارة أو السحب يعني حرق زيت داخل الغرف.",
        "whyEn": "Blue smoke on startup or acceleration points to oil entering combustion chambers.",
        "category": "piston_ring",
        "searchAr": "شنابر",
        "searchEn": "piston rings",
    },
    {
        "titleAr": "وردة وجوان طبة الزيت / فلتر الزيت",
        "titleEn": "Oil drain plug seal & oil filter",
        "whyAr": "أول حاجة تتفحص لو فيه تنقيط زيت واضح تحت الكارتيرة بعد تغيير الزيت.",
        "whyEn": "First easy check if oil drips from underneath right after an oil change.",
        "category": "oil_filter",
        "searchAr": "فلتر زيت",
        "searchEn": "oil filter",
    },
]


def snapshot(cur) -> dict:
    cur.execute(
        """
        SELECT
          (SELECT count(*)::int FROM carzbot_v2.part_groups WHERE active = TRUE),
          (SELECT count(*)::int FROM carzbot_v2.part_groups WHERE active = FALSE),
          (SELECT count(*)::int FROM carzbot_v2.vehicle_fitments vf
             JOIN carzbot_v2.part_groups pg ON pg.id = vf.part_group_id
             WHERE pg.active = TRUE AND vf.is_egypt_market = TRUE),
          (SELECT count(*)::int FROM carzbot_v2.vehicle_fitments vf
             JOIN carzbot_v2.part_groups pg ON pg.id = vf.part_group_id
             WHERE pg.active = TRUE
               AND (vf.model_en || ' ' || COALESCE(vf.engine_spec, '')) ~* %s
               AND NOT ((vf.model_en || ' ' || COALESCE(vf.engine_spec, '')) ~* %s))
        """,
        (RAW_DIESEL_RX, COMMERCIAL_DIESEL_ALLOW_RX),
    )
    row = cur.fetchone()
    return {
        "active_pg": row[0],
        "quarantined_pg": row[1],
        "egypt_fitments": row[2],
        "raw_diesel_fits": row[3],
    }


def apply_phase4d(db_url: str) -> dict:
    host = urlparse(db_url).hostname or "unknown"
    with psycopg.connect(db_url) as conn:
        with conn.cursor() as cur:
            before = snapshot(cur)

            # 1. Spark-plug thread hazards
            cur.execute(
                """
                UPDATE carzbot_v2.part_groups
                SET active = FALSE,
                    verification_status = 'quarantined',
                    quarantine_reason = 'phase4d_mixed_spark_plug_threads_m10_m12_m14',
                    updated_at = now()
                WHERE id = 'mitsubishi-suzuki:spark-plug-suzuki-kseries'
                """
            )
            cur.execute(
                """
                DELETE FROM carzbot_v2.vehicle_fitments
                WHERE part_group_id = 'mitsubishi-suzuki:spark-plug-lancer-shark-iridium'
                  AND brand_en = 'Nissan'
                """
            )
            cur.execute(
                """
                DELETE FROM carzbot_v2.vehicle_fitments
                WHERE part_group_id = 'stellantis:spark-plug-ec5-301'
                  AND brand_en = 'Hyundai'
                """
            )
            cur.execute(
                """
                UPDATE carzbot_v2.vehicle_fitments
                SET model_en = 'Verna / Accent LC',
                    years_label = '2004–2019',
                    year_to = 2019,
                    engine_spec = '1.5 / 1.6 G4EC / G4ED'
                WHERE part_group_id = 'changan-gwm:spark-plug-byd-f3-ngk'
                  AND brand_en = 'Hyundai'
                """
            )

            # 2. Oil-filter mismatches + primary-catalog-verified HU 7070 z & HU 8014 z
            cur.execute(
                """
                DELETE FROM carzbot_v2.vehicle_fitments
                WHERE part_group_id = 'fiat:filters-oil-fire-spinon'
                  AND brand_en = 'Suzuki'
                """
            )
            cur.execute(
                """
                DELETE FROM carzbot_v2.vehicle_fitments
                WHERE part_group_id = 'vgv:filters-oil-filter-jl473zq7-15t'
                  AND brand_en = 'VGV'
                  AND model_en ILIKE '%U75%'
                """
            )
            cur.execute(
                """
                UPDATE carzbot_v2.vehicle_fitments
                SET model_en = 'U70 Plus'
                WHERE part_group_id = 'toyota-lexus:oil-filter-belta-ciaz-w610-1'
                  AND brand_en = 'VGV'
                  AND model_en ILIKE '%U75%'
                """
            )
            cur.execute(
                """
                UPDATE carzbot_v2.part_numbers
                SET brand = 'Suzuki'
                WHERE part_group_id = 'toyota-lexus:oil-filter-belta-ciaz-w610-1'
                  AND kind = 'oem'
                  AND brand = 'Toyota'
                  AND mpn_norm IN ('1651061A31', '1651061A00')
                """
            )

            # Smartstream 26350-2M000 -> MANN HU 7070 z (remove wrong Audi HU 7049 z & Audi/VW rows)
            cur.execute(
                """
                DELETE FROM carzbot_v2.part_numbers
                WHERE part_group_id = 'hyundai-kia:oil-filter-smartstream-26350-2m000'
                  AND mpn_norm = 'HU7049Z'
                """
            )
            cur.execute(
                """
                DELETE FROM carzbot_v2.vehicle_fitments
                WHERE part_group_id = 'hyundai-kia:oil-filter-smartstream-26350-2m000'
                  AND brand_en NOT IN ('Hyundai', 'Kia')
                """
            )
            cur.execute(
                """
                INSERT INTO carzbot_v2.part_numbers
                  (part_group_id, brand, mpn, mpn_norm, kind, confidence_tier, brand_rank, source_url, notes)
                VALUES
                  ('hyundai-kia:oil-filter-smartstream-26350-2m000', 'MANN-FILTER', 'HU 7070 z', 'HU7070Z',
                   'aftermarket', 'manufacturer_catalog', 98, 'https://www.mann-filter.com/',
                   'Cartridge H 70-71mm · OD 65-66mm · ID 26mm · Smartstream 1.6 T-GDI (26350-2M000)')
                ON CONFLICT (part_group_id, brand, mpn_norm, kind) DO UPDATE SET
                  mpn = EXCLUDED.mpn, brand_rank = EXCLUDED.brand_rank,
                  source_url = EXCLUDED.source_url, notes = EXCLUDED.notes
                """
            )
            cur.execute(
                """
                UPDATE carzbot_v2.part_groups
                SET specs = 'Cartridge filter · Height 70–71 mm · OD 65–66 mm · ID 26 mm · Hyundai/Kia Smartstream 1.6 T-GDI (26350-2M000)',
                    source_proof = 'Primary catalog verified: MANN HU 7070 z (mann-filter.com, H 70-71mm OD 65-66mm ID 26mm) / Hyundai-Kia 26350-2M000',
                    updated_at = now()
                WHERE id = 'hyundai-kia:oil-filter-smartstream-26350-2m000'
                """
            )

            # Geely Monjaro 2.0T -> MANN HU 8014 z (remove wrong Toyota HU 7019 z & Toyota/Lexus rows)
            cur.execute(
                """
                DELETE FROM carzbot_v2.part_numbers
                WHERE part_group_id = 'geely:oil-filter-monjaro-volvo-20t'
                  AND mpn_norm = 'HU7019Z'
                """
            )
            cur.execute(
                """
                UPDATE carzbot_v2.part_numbers
                SET brand = 'Volvo'
                WHERE part_group_id = 'geely:oil-filter-monjaro-volvo-20t'
                  AND kind = 'oem'
                  AND mpn_norm IN ('32140029', '31372212')
                """
            )
            cur.execute(
                """
                INSERT INTO carzbot_v2.part_numbers
                  (part_group_id, brand, mpn, mpn_norm, kind, confidence_tier, brand_rank, source_url, notes)
                VALUES
                  ('geely:oil-filter-monjaro-volvo-20t', 'MANN-FILTER', 'HU 8014 z', 'HU8014Z',
                   'aftermarket', 'manufacturer_catalog', 98, 'https://www.mann-filter.com/',
                   'Cartridge OD 73mm · ID 20mm · H 105mm · Volvo Drive-E 2.0T / Geely Monjaro'),
                  ('geely:oil-filter-monjaro-volvo-20t', 'Geely', '8888843536', '8888843536',
                   'oem', 'manufacturer_catalog', 99, 'https://www.mann-filter.com/',
                   'Geely 2.0T Drive-E OEM cross-reference')
                ON CONFLICT (part_group_id, brand, mpn_norm, kind) DO UPDATE SET
                  mpn = EXCLUDED.mpn, brand_rank = EXCLUDED.brand_rank,
                  source_url = EXCLUDED.source_url, notes = EXCLUDED.notes
                """
            )
            cur.execute(
                """
                DELETE FROM carzbot_v2.vehicle_fitments
                WHERE part_group_id = 'geely:oil-filter-monjaro-volvo-20t'
                  AND brand_en NOT IN ('Geely', 'Volvo')
                """
            )
            cur.execute(
                """
                UPDATE carzbot_v2.part_groups
                SET specs = 'Cartridge filter with O-ring · OD 73 mm · ID 20 mm · Height 105 mm · Volvo Drive-E 2.0T / Geely JLH-4G20TDB',
                    source_proof = 'Primary catalog verified: MANN HU 8014 z (mann-filter.com, OD 73mm ID 20mm H 105mm) / Volvo 31372212 / 32140029 / Geely 8888843536',
                    updated_at = now()
                WHERE id = 'geely:oil-filter-monjaro-volvo-20t'
                """
            )

            # 3. Cabin & air filter mismatches
            cur.execute(
                """
                UPDATE carzbot_v2.part_groups
                SET active = FALSE,
                    verification_status = 'quarantined',
                    quarantine_reason = 'phase4d_wrong_cross_dcf610p_vw_polo_not_emp2',
                    updated_at = now()
                WHERE id = 'stellantis:cabin-filter-emp2'
                """
            )
            cur.execute(
                """
                UPDATE carzbot_v2.part_groups
                SET active = FALSE,
                    verification_status = 'quarantined',
                    quarantine_reason = 'phase4d_wrong_cross_cu25007_kimo_focus_not_tiggo7',
                    updated_at = now()
                WHERE id = 'chery-jetour:cabin-filter-tiggo7-tiggo8-cuk25040'
                """
            )

            # Chery MANN C 27 073 -> Tiggo 7 Pro / Tiggo 8 / Arrizo 8 1.6T ONLY
            cur.execute(
                "DELETE FROM carzbot_v2.vehicle_fitments WHERE part_group_id = 'chery-jetour:air-filter-arrizo5-tiggo4'"
            )
            cur.execute(
                """
                INSERT INTO carzbot_v2.vehicle_fitments
                  (part_group_id, vehicle_id, brand_en, model_en, years_label, year_from, year_to,
                   engine_spec, region, shared_number, confidence_tier, is_egypt_market,
                   fitment_role, egypt_rank_score, source_url, notes)
                VALUES
                  ('chery-jetour:air-filter-arrizo5-tiggo4', NULL, 'Chery', 'Tiggo 7 Pro / Pro Max', '2021–2026', 2021, 2026, '1.6T SQRF4J16', 'Chinese', 'T15-1109111', 'manufacturer_catalog', TRUE, 'native', 96, 'https://www.mann-filter.com/', 'MANN C 27 073 — 1.6T only'),
                  ('chery-jetour:air-filter-arrizo5-tiggo4', NULL, 'Chery', 'Tiggo 8 / 8 Pro', '2020–2026', 2020, 2026, '1.6T SQRF4J16', 'Chinese', 'T15-1109111', 'manufacturer_catalog', TRUE, 'native', 95, 'https://www.mann-filter.com/', 'MANN C 27 073 — 1.6T only'),
                  ('chery-jetour:air-filter-arrizo5-tiggo4', NULL, 'Chery', 'Arrizo 8', '2023–2026', 2023, 2026, '1.6T SQRF4J16', 'Chinese', 'T15-1109111', 'manufacturer_catalog', TRUE, 'native', 94, 'https://www.mann-filter.com/', 'MANN C 27 073 — 1.6T only')
                ON CONFLICT DO NOTHING
                """
            )
            cur.execute(
                """
                UPDATE carzbot_v2.part_groups
                SET name_en = 'Engine Air Filter (Chery Tiggo 7 Pro / Tiggo 8 / Arrizo 8 1.6T)',
                    name_ar = 'فلتر هواء موتور (شيري تيجو 7 برو / تيجو 8 / أريزو 8 — 1.6 تيربو)',
                    specs = 'Panel air filter · MANN C 27 073 · Chery 1.6T SQRF4J16 (Tiggo 7 Pro / Tiggo 8 / Arrizo 8 only)',
                    source_proof = 'Primary catalog verified: MANN C 27 073 (mann-filter.com, Chery Tiggo 7 Pro / Tiggo 8 / Arrizo 8 1.6T only)',
                    updated_at = now()
                WHERE id = 'chery-jetour:air-filter-arrizo5-tiggo4'
                """
            )

            # MG MANN C 26 064 -> MG One 1.5T ONLY (both mg-saic and vgv air-filter groups)
            cur.execute(
                """
                DELETE FROM carzbot_v2.vehicle_fitments
                WHERE part_group_id = 'mg-saic:air-filter-mg-c26064'
                  AND NOT (brand_en = 'MG' AND model_en = 'MG One')
                """
            )
            cur.execute(
                """
                UPDATE carzbot_v2.vehicle_fitments
                SET engine_spec = '1.5T 15C4E'
                WHERE part_group_id = 'mg-saic:air-filter-mg-c26064'
                  AND brand_en = 'MG' AND model_en = 'MG One'
                """
            )
            cur.execute(
                """
                UPDATE carzbot_v2.part_groups
                SET name_en = 'Engine Air Filter (MG One 1.5T)',
                    name_ar = 'فلتر هواء موتور (إم جي وان 1.5 تيربو)',
                    specs = 'Panel air filter · MANN C 26 064 · MG One 1.5T (15C4E) only',
                    source_proof = 'Primary catalog verified: MANN C 26 064 (mann-filter.com, MG One 1.5T 15C4E only)',
                    updated_at = now()
                WHERE id = 'mg-saic:air-filter-mg-c26064'
                """
            )
            cur.execute(
                """
                DELETE FROM carzbot_v2.vehicle_fitments
                WHERE part_group_id = 'vgv:filters-air-filter-u75-vx7-80400399'
                  AND brand_en = 'MG'
                  AND model_en NOT ILIKE '%One%'
                """
            )

            # 4a. Scrub raw European diesel engine-code fitments & quarantine empty parts
            cur.execute(
                """
                DELETE FROM carzbot_v2.vehicle_fitments vf
                USING carzbot_v2.part_groups pg
                WHERE vf.part_group_id = pg.id
                  AND (vf.model_en || ' ' || COALESCE(vf.engine_spec, '')) ~* %s
                  AND NOT ((vf.model_en || ' ' || COALESCE(vf.engine_spec, '')) ~* %s)
                RETURNING vf.id
                """,
                (RAW_DIESEL_RX, COMMERCIAL_DIESEL_ALLOW_RX),
            )
            deleted_diesels = len(cur.fetchall())

            cur.execute(
                """
                UPDATE carzbot_v2.part_groups pg
                SET active = FALSE,
                    verification_status = 'quarantined',
                    quarantine_reason = 'non_egypt_passenger_diesel_only',
                    updated_at = now()
                WHERE pg.active = TRUE
                  AND NOT EXISTS (SELECT 1 FROM carzbot_v2.vehicle_fitments vf WHERE vf.part_group_id = pg.id)
                RETURNING pg.id
                """
            )
            quarantined_empty = [r[0] for r in cur.fetchall()]

            # 4b. Cap open-ended year_to on discontinued generations
            cap_counts = {}
            touched_pg_ids = {
                "mitsubishi-suzuki:spark-plug-lancer-shark-iridium",
                "stellantis:spark-plug-ec5-301",
                "changan-gwm:spark-plug-byd-f3-ngk",
                "fiat:filters-oil-fire-spinon",
                "vgv:filters-oil-filter-jl473zq7-15t",
                "toyota-lexus:oil-filter-belta-ciaz-w610-1",
                "vgv:filters-air-filter-u75-vx7-80400399",
            }
            for label, brand, rx, cap in GEN_CAPS:
                cur.execute(
                    """
                    SELECT vf.id, vf.part_group_id, vf.brand_en, vf.model_en, vf.year_from, vf.fitment_role
                    FROM carzbot_v2.vehicle_fitments vf
                    JOIN carzbot_v2.part_groups pg ON pg.id = vf.part_group_id
                    WHERE pg.active = TRUE
                      AND vf.brand_en ILIKE %s
                      AND vf.model_en ~* %s
                      AND (vf.year_to IS NULL OR vf.year_to >= 2025 OR vf.years_label ~* 'present|\\+')
                    """,
                    (brand, rx),
                )
                rows = cur.fetchall()
                cnt = 0
                for row_id, pg_id, b_en, m_en, y_from, f_role in rows:
                    touched_pg_ids.add(pg_id)
                    if y_from is not None and y_from > cap:
                        cur.execute("DELETE FROM carzbot_v2.vehicle_fitments WHERE id = %s", (row_id,))
                        cnt += 1
                        continue
                    new_label = f"{y_from if y_from is not None else cap}–{cap}"
                    cur.execute(
                        """
                        SELECT 1 FROM carzbot_v2.vehicle_fitments
                        WHERE part_group_id = %s AND brand_en = %s AND model_en = %s
                          AND years_label = %s AND fitment_role = %s AND id <> %s
                        LIMIT 1
                        """,
                        (pg_id, b_en, m_en, new_label, f_role, row_id),
                    )
                    if cur.fetchone():
                        cur.execute("DELETE FROM carzbot_v2.vehicle_fitments WHERE id = %s", (row_id,))
                    else:
                        cur.execute(
                            "UPDATE carzbot_v2.vehicle_fitments SET year_to = %s, years_label = %s WHERE id = %s",
                            (cap, new_label, row_id),
                        )
                    cnt += 1
                cap_counts[label] = cnt

            # Lock every modified part_group with non-empty source_proof so nightly sync never re-inserts removed rows
            cur.execute(
                """
                UPDATE carzbot_v2.part_groups
                SET source_proof = CASE
                  WHEN COALESCE(source_proof, '') = '' THEN 'phase4d_catalog_hygiene_verified'
                  WHEN source_proof NOT LIKE '%%phase4d%%' THEN source_proof || '; phase4d_catalog_hygiene_verified'
                  ELSE source_proof
                END,
                updated_at = now()
                WHERE id = ANY(%s)
                """,
                (sorted(touched_pg_ids),),
            )

            # 5. Seed `oil_leak_smoke` into carzbot_v2.diagnostic_rules
            cur.execute(
                """
                INSERT INTO carzbot_v2.diagnostic_rules
                  (id, priority, patterns, symptom_ar, symptom_en, summary_ar, summary_en, causes, tip_ar, tip_en, active, updated_at)
                VALUES (
                  'oil_leak_smoke',
                  18,
                  ARRAY[
                    '(?:تسريب\\s*زيت|رشح\\s*زيت|بتنقص\\s*زيت|نقص\\s*زيت|بتاكل\\s*زيت|دخان\\s*(?:ازرق|أزرق|ابيض|أبيض|اسود|أسود)|دخن[ةه])',
                    '\\b(?:oil\\s*leak|leaking\\s*oil|burning\\s*oil|blue\\s*smoke|white\\s*smoke|exhaust\\s*smoke)\\b'
                  ],
                  'تسريب زيت أو دخان من الشكمان',
                  'Oil leak or exhaust smoke',
                  'أشهر أسباب تسريب الزيت أو خروج دخان أزرق/أبيض:',
                  'Most common causes of oil leaks or blue/white exhaust smoke:',
                  %s::jsonb,
                  'راجع مقاس الزيت يومياً ومتسوقش العربية لو لمبة ضغط الزيت الحمراء نورت.',
                  'Check engine oil level immediately and stop driving if the red oil-pressure warning lights up.',
                  TRUE,
                  now()
                )
                ON CONFLICT (id) DO UPDATE SET
                  patterns = EXCLUDED.patterns,
                  symptom_ar = EXCLUDED.symptom_ar,
                  symptom_en = EXCLUDED.symptom_en,
                  summary_ar = EXCLUDED.summary_ar,
                  summary_en = EXCLUDED.summary_en,
                  causes = EXCLUDED.causes,
                  tip_ar = EXCLUDED.tip_ar,
                  tip_en = EXCLUDED.tip_en,
                  active = TRUE,
                  updated_at = now()
                """,
                (json.dumps(OIL_LEAK_CAUSES, ensure_ascii=False),),
            )

            after = snapshot(cur)
        conn.commit()

    return {
        "host": host,
        "before": before,
        "deleted_diesels": deleted_diesels,
        "quarantined_empty": quarantined_empty,
        "cap_counts": cap_counts,
        "after": after,
    }


def main():
    db_url = os.environ.get("DATABASE_URL", "").strip()
    if not db_url:
        print("ERROR: DATABASE_URL environment variable is required.", file=sys.stderr)
        sys.exit(2)
    res = apply_phase4d(db_url)
    print(json.dumps(res, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
