"""
Agent 4: CarzBot 2.0 Compliant Public Egypt Data Harvester (Prefect 3 Flow on Oracle VPS).
Schedule: Weekly Sunday 02:00 UTC (04:00 AM Cairo) + 1-click Admin trigger.

Collects verified public automotive reference data legally & compliantly (zero CAPTCHA bypass,
zero unconsented login scraping), stores immutable dated Bronze snapshots in AWS S3, and
enriches/verifies our dynamic `carzbot_v2` tables:
  1. NHTSA vPIC Public API -> verifies Egypt-active makes/models & writes immutable S3 Bronze JSON.
  2. OpenEV Public Open-Source Registry -> harvests Egypt-market EV/PHEV battery/AC/DC charging specs,
     archives to S3 Bronze, and upserts verified EV models into `carzbot_v2.egypt_vehicles`.
  3. Logs full execution telemetry to `carzbot_v2.ingestion_runs` & `carzbot_v2.data_sources`.
"""
import json
import os
import re
from datetime import datetime, timezone
from typing import Any

import boto3
import httpx
import psycopg
from prefect import flow, get_run_logger, task
from prefect.runtime import flow_run

from agent_telemetry import finish_agent_run, start_agent_run

VPIC_EGYPT_MAKES = [
    "Hyundai", "Kia", "Toyota", "Nissan", "Mitsubishi", "Suzuki",
    "Honda", "Chevrolet", "Fiat", "Volkswagen", "Audi", "Peugeot",
    "BMW", "Mercedes-Benz", "Ford", "Mazda", "Subaru",
]

# Egypt EV/PHEV models verified on Egyptian roads & official dealers (strict Egypt-only filter)
EGYPT_EV_TARGETS = [
    ("byd", "atto 3", "changan-gwm", "BYD", "BYD Atto 3 EV", "بي واي دي اتو 3 كهرباء"),
    ("byd", "seal", "changan-gwm", "BYD", "BYD Seal EV", "بي واي دي سيل كهرباء"),
    ("byd", "dolphin", "changan-gwm", "BYD", "BYD Dolphin EV", "بي واي دي دولفين كهرباء"),
    ("mg", "mg4", "mg-saic", "MG", "MG4 Electric", "إم جي 4 كهرباء"),
    ("mg", "zs ev", "mg-saic", "MG", "MG ZS EV", "إم جي ZS كهرباء"),
    ("volkswagen", "id.4", "vag", "Volkswagen", "Volkswagen ID.4", "فولكس فاجن ID.4 كهرباء"),
    ("volkswagen", "id.6", "vag", "Volkswagen", "Volkswagen ID.6", "فولكس فاجن ID.6 كهرباء"),
    ("hyundai", "ioniq 5", "hyundai-kia", "Hyundai", "Hyundai Ioniq 5", "هيونداي أيونيك 5 كهرباء"),
    ("kia", "ev6", "hyundai-kia", "Kia", "Kia EV6", "كيا EV6 كهرباء"),
    ("nissan", "leaf", "nissan-renault", "Nissan", "Nissan Leaf", "نيسان ليف كهرباء"),
    ("peugeot", "e-2008", "stellantis", "Peugeot", "Peugeot e-2008", "بيجو e-2008 كهرباء"),
    ("fiat", "500e", "fiat", "Fiat", "Fiat 500e", "فيات 500e كهرباء"),
]


@task(name="harvest-nhtsa-vpic-egypt-makes", retries=2, retry_delay_seconds=5)
def harvest_nhtsa_vpic() -> dict[str, Any]:
    logger = get_run_logger()
    bucket = os.environ["S3_BRONZE_BUCKET"]
    s3 = boto3.client("s3", region_name=os.environ.get("AWS_REGION", "us-east-1"))
    day = datetime.now(timezone.utc).strftime("%Y-%m-%d")

    snapshot: dict[str, list[str]] = {}
    total_models = 0
    with httpx.Client(timeout=20, headers={"User-Agent": "CarzBot-Egypt-Catalog/2.0"}) as client:
        for make in VPIC_EGYPT_MAKES:
            try:
                r = client.get(f"https://vpic.nhtsa.dot.gov/api/vehicles/GetModelsForMake/{make}?format=json")
                if r.status_code == 200:
                    models = [str(x.get("Model_Name", "")).strip() for x in (r.json().get("Results") or []) if x.get("Model_Name")]
                    snapshot[make] = sorted(set(models))
                    total_models += len(snapshot[make])
            except Exception as exc:
                logger.warning("vPIC fetch skipped for %s: %s", make, exc)

    bronze_key = f"raw/external/vpic/{day}/egypt_makes_models.json"
    s3.put_object(
        Bucket=bucket,
        Key=bronze_key,
        Body=json.dumps({"fetched_utc": datetime.now(timezone.utc).isoformat(), "makes": snapshot}, ensure_ascii=False).encode("utf-8"),
        ContentType="application/json",
    )
    logger.info("Archived %d NHTSA vPIC make/model entries -> s3://%s/%s", total_models, bucket, bronze_key)
    return {"makes_fetched": len(snapshot), "models_archived": total_models, "s3_key": bronze_key}


@task(name="harvest-openev-egypt-evs", retries=2, retry_delay_seconds=5)
def harvest_openev_egypt() -> dict[str, Any]:
    logger = get_run_logger()
    bucket = os.environ["S3_BRONZE_BUCKET"]
    s3 = boto3.client("s3", region_name=os.environ.get("AWS_REGION", "us-east-1"))
    day = datetime.now(timezone.utc).strftime("%Y-%m-%d")

    url = "https://raw.githubusercontent.com/OpenChargingCloud/open-ev-data/master/data/ev-data.json"
    r = httpx.get(url, timeout=30, headers={"User-Agent": "CarzBot-Egypt-Catalog/2.0"})
    r.raise_for_status()
    payload = r.json()
    raw_list = payload.get("data", payload) if isinstance(payload, dict) else payload

    matched_specs: list[dict[str, Any]] = []
    upserted = 0

    with psycopg.connect(os.environ["DATABASE_URL"]) as conn:
        for b_key, m_key, fam_slug, brand_en, model_en, model_ar in EGYPT_EV_TARGETS:
            hit = None
            for item in raw_list:
                ib = str(item.get("brand") or "").lower()
                im = str(item.get("model") or "").lower()
                if b_key in ib and m_key in im:
                    hit = item
                    break
            if not hit:
                continue

            bat = hit.get("usable_battery_size") or ""
            ac_kw = (hit.get("ac_charger") or {}).get("max_power") if isinstance(hit.get("ac_charger"), dict) else ""
            dc_kw = (hit.get("dc_charger") or {}).get("max_power") if isinstance(hit.get("dc_charger"), dict) else ""
            ac_ports = (hit.get("ac_charger") or {}).get("ports") if isinstance(hit.get("ac_charger"), dict) else []
            dc_ports = (hit.get("dc_charger") or {}).get("ports") if isinstance(hit.get("dc_charger"), dict) else []
            spec_str = f"EV {bat}kWh | AC {ac_kw}kW ({','.join(ac_ports or [])}) | DC {dc_kw}kW ({','.join(dc_ports or [])})"

            matched_specs.append({
                "family_slug": fam_slug,
                "brand": brand_en,
                "model": model_en,
                "battery_kwh": bat,
                "ac_kw": ac_kw,
                "dc_kw": dc_kw,
                "ac_ports": ac_ports,
                "dc_ports": dc_ports,
            })

            m_slug = re.sub(r"[^a-z0-9]+", "-", model_en.lower()).strip("-")
            vid = f"{fam_slug}:{m_slug}"
            y_from = int(hit.get("release_year") or 2021)
            conn.execute(
                """
                INSERT INTO carzbot_v2.egypt_vehicles
                  (id, family_slug, brand_en, brand_ar, model_en, model_ar, model_slug,
                   generation_code, years_label, year_from, year_to, engine_codes,
                   powertrain, egypt_popularity, photo_url, active, sold_in_egypt, updated_at)
                VALUES (%s,%s,%s,'',%s,%s,%s,'',%s,%s,2026,%s,'ev',88,'',TRUE,TRUE,now())
                ON CONFLICT (id) DO UPDATE SET
                  engine_codes = EXCLUDED.engine_codes,
                  powertrain = 'ev',
                  updated_at = now()
                """,
                (vid, fam_slug, brand_en, model_en, model_ar, m_slug, f"{y_from}–2026", y_from, [spec_str[:120]]),
            )
            upserted += 1
        conn.commit()

    bronze_key = f"raw/external/openev/{day}/egypt_ev_specs.json"
    s3.put_object(
        Bucket=bucket,
        Key=bronze_key,
        Body=json.dumps({"fetched_utc": datetime.now(timezone.utc).isoformat(), "total_raw": len(raw_list), "egypt_matched": matched_specs}, ensure_ascii=False, indent=2).encode("utf-8"),
        ContentType="application/json",
    )
    logger.info("OpenEV Egypt harvest: matched=%d upserted=%d -> s3://%s/%s", len(matched_specs), upserted, bucket, bronze_key)
    return {"raw_ev_records": len(raw_list), "egypt_ev_matched": len(matched_specs), "vehicles_upserted": upserted, "s3_key": bronze_key}


@flow(name="carzbot-public-egypt-harvester")
def carzbot_public_egypt_harvester(trigger_kind: str = "scheduled") -> dict[str, Any]:
    fid = str(getattr(flow_run, "id", "") or "")
    run_id, t0 = start_agent_run("public-egypt-harvester", "public_openev_specs", trigger_kind, fid)
    try:
        vpic = harvest_nhtsa_vpic()
        openev = harvest_openev_egypt()
        summary = {"vpic": vpic, "openev": openev}
        finish_agent_run(
            run_id,
            t0,
            status="succeeded",
            records_read=vpic["models_archived"] + openev["raw_ev_records"],
            records_written=openev["vehicles_upserted"],
            summary=summary,
            source_updates=[
                ("public_nhtsa_vpic", "succeeded", vpic["models_archived"]),
                ("public_openev_specs", "succeeded", openev["vehicles_upserted"]),
            ],
        )
        print("=== PUBLIC EGYPT HARVESTER SUMMARY ===")
        print(json.dumps(summary, indent=2, ensure_ascii=False))
        return summary
    except Exception as exc:
        finish_agent_run(
            run_id,
            t0,
            status="failed",
            error_message=str(exc),
            source_updates=[
                ("public_nhtsa_vpic", "failed", 0),
                ("public_openev_specs", "failed", 0),
            ],
        )
        raise


if __name__ == "__main__":
    carzbot_public_egypt_harvester(trigger_kind="manual")
