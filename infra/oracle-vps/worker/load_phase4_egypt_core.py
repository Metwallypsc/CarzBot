"""
Phase 4 Primary-Source Egypt Top-25 Catalog Loader.
Idempotently loads `phase4_egypt_core_catalog.json` into `carzbot_v2` with:
  - `active = TRUE`
  - `verification_status = 'verified_primary'`
  - `source_kind = 'phase4_egypt_core'`
  - non-empty `source_proof` (so `ingest_carzbot_v2.py` locked_pg_ids guard protects every record!)
Usage:
  DATABASE_URL=... python infra/oracle-vps/worker/load_phase4_egypt_core.py
"""
import json
import os
import re
from pathlib import Path
from urllib.parse import urlparse

import psycopg


def norm_mpn(mpn: str) -> str:
    return re.sub(r"[^A-Z0-9]", "", (mpn or "").upper())


def load_phase4(db_url: str, json_path: Path) -> dict[str, int]:
    items = json.loads(json_path.read_text(encoding="utf-8"))
    pg_rows = []
    pn_rows = []
    vf_rows = []

    for item in items:
        pid = item["id"]
        hosts = {urlparse(url).hostname.removeprefix("www.") for url in
                 re.findall(r"https://[a-zA-Z0-9.-]+/\S+", item.get("source_proof", ""))}
        if len(hosts) < 2:
            raise ValueError(f"Two independent catalog links required for {pid}")
        pg_rows.append((
            pid,
            item["family_slug"],
            item["system_slug"],
            item["category"],
            item.get("photo_category") or item["category"],
            item["name_en"],
            item["name_ar"],
            item.get("position", ""),
            item.get("specs", ""),
            item.get("warnings", ""),
            bool(item["safety_sensitive"]),
            item["source_proof"],
        ))

        for num in item.get("numbers", []):
            mn = norm_mpn(num["mpn"])
            if not mn:
                continue
            pn_rows.append((
                pid,
                num["brand"],
                num["mpn"],
                mn,
                num.get("kind", "aftermarket"),
                int(num.get("rank", 95)),
                num.get("url", ""),
                num.get("notes", ""),
            ))

        shared_oem = next((n["mpn"] for n in item.get("numbers", []) if n.get("kind") == "oem"), "")
        if not shared_oem and item.get("numbers"):
            shared_oem = item["numbers"][0]["mpn"]

        for fit in item.get("fitments", []):
            vf_rows.append((
                pid,
                fit["brand_en"],
                fit["model_en"],
                fit["years_label"],
                int(fit["year_from"]),
                int(fit["year_to"]),
                fit.get("engine_spec", ""),
                fit.get("region", "Japanese_Korean"),
                shared_oem,
                fit.get("role", "native"),
                int(fit.get("score", 95)),
                item["numbers"][0].get("url", "") if item.get("numbers") else "",
                item["source_proof"][:200],
            ))

    loaded_ids = [r[0] for r in pg_rows]

    with psycopg.connect(db_url, connect_timeout=15) as conn:
        with conn.cursor() as cur:
            cur.executemany(
                """
                INSERT INTO carzbot_v2.part_groups
                  (id, family_slug, system_slug, category, photo_category, name_en, name_ar,
                   position, specs, warnings, safety_sensitive, best_tier, source_kind,
                   active, verification_status, quarantine_reason, source_proof, updated_at)
                VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,'manufacturer_catalog','phase4_egypt_core',
                        TRUE,'verified_primary','',%s, now())
                ON CONFLICT (id) DO UPDATE SET
                  family_slug = EXCLUDED.family_slug,
                  system_slug = EXCLUDED.system_slug,
                  category = EXCLUDED.category,
                  photo_category = EXCLUDED.photo_category,
                  name_en = EXCLUDED.name_en,
                  name_ar = EXCLUDED.name_ar,
                  position = EXCLUDED.position,
                  specs = EXCLUDED.specs,
                  warnings = EXCLUDED.warnings,
                  safety_sensitive = EXCLUDED.safety_sensitive,
                  source_kind = 'phase4_egypt_core',
                  active = TRUE,
                  verification_status = 'verified_primary',
                  quarantine_reason = '',
                  source_proof = EXCLUDED.source_proof,
                  updated_at = now()
                """,
                pg_rows,
            )
            # Replace part_numbers & vehicle_fitments atomically for loaded p4:* IDs so corrected codes/fitments
            # purge stale rows instead of leaving old entries behind.
            cur.execute("DELETE FROM carzbot_v2.part_numbers WHERE part_group_id = ANY(%s)", (loaded_ids,))
            cur.execute("DELETE FROM carzbot_v2.vehicle_fitments WHERE part_group_id = ANY(%s)", (loaded_ids,))
            cur.executemany(
                """
                INSERT INTO carzbot_v2.part_numbers
                  (part_group_id, brand, mpn, mpn_norm, kind, confidence_tier, brand_rank, source_url, notes)
                VALUES (%s,%s,%s,%s,%s,'manufacturer_catalog',%s,%s,%s)
                ON CONFLICT (part_group_id, brand, mpn_norm, kind) DO UPDATE SET
                  mpn = EXCLUDED.mpn,
                  brand_rank = EXCLUDED.brand_rank,
                  source_url = EXCLUDED.source_url,
                  notes = EXCLUDED.notes
                """,
                pn_rows,
            )
            cur.executemany(
                """
                INSERT INTO carzbot_v2.vehicle_fitments
                  (part_group_id, vehicle_id, brand_en, model_en, years_label, year_from, year_to,
                   engine_spec, region, shared_number, confidence_tier, is_egypt_market,
                   fitment_role, egypt_rank_score, source_url, notes)
                VALUES (%s, NULL, %s, %s, %s, %s, %s, %s, %s, %s, 'manufacturer_catalog',
                        TRUE, %s, %s, %s, %s)
                ON CONFLICT (part_group_id, brand_en, model_en, years_label, fitment_role) DO UPDATE SET
                  year_from = EXCLUDED.year_from,
                  year_to = EXCLUDED.year_to,
                  engine_spec = EXCLUDED.engine_spec,
                  egypt_rank_score = EXCLUDED.egypt_rank_score,
                  notes = EXCLUDED.notes
                """,
                vf_rows,
            )
        conn.commit()
    return {"part_groups": len(pg_rows), "part_numbers": len(pn_rows), "fitments": len(vf_rows)}


if __name__ == "__main__":
    db_url = os.environ["DATABASE_URL"].strip().replace("-pooler.", ".")
    host = urlparse(db_url).hostname or ""
    if os.environ.get("ALLOW_PROD_PHASE4") != "1" and not host.startswith("ep-lingering-shadow"):
        raise SystemExit(f"SAFETY ABORT: Refusing to run against non-staging host {host} without ALLOW_PROD_PHASE4=1")
    here = Path(__file__).resolve().parent
    res = load_phase4(db_url, here / "phase4_egypt_core_catalog.json")
    print("PHASE4_LOADED:", res, "host=", host)
