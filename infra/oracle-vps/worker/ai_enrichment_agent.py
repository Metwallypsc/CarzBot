"""
Agent 6: CarzBot 2.0 Autonomous AI Arabic Translator, Cross-Brand Graph Linker & Demand Auto-Resolver.
Schedule: Daily 02:30 UTC (04:30 AM Cairo) + 1-click Admin trigger from `/admin/agents`.

What it does automatically end-to-end:
  1. Zero-Gap Egyptian Arabic Translation Sweep:
     - Detects any `carzbot_v2.part_groups` row with English-only or Cyrillic `name_ar`.
     - Translates batches cleanly via AWS Bedrock Nova Lite (`amazon.nova-lite-v1:0`).
     - Updates Neon `part_groups` AND permanently saves into `s3://.../silver/arabic_translations.json` ($0 reuse!).
  2. Automatic Cross-Brand Equivalence Linker:
     - Discovers verified same-category exact `mpn_norm` matches shared across different Egypt families
       (Tier-1 manufacturer/OEM catalogs only, zero cross-category leaks!).
     - Propagates bidirectional donor fitments into `carzbot_v2.vehicle_fitments` so cross-brand compatibility
       grows automatically as new catalogs enter S3 Bronze!
  3. Demand Backlog Auto-Resolver:
     - Automatically resolves open `carzbot_v2.demand_backlog` entries once matching vehicles/parts exist in `carzbot_v2`.
"""
import json
import os
import re
from datetime import datetime, timezone
from typing import Any

import boto3
import psycopg
from prefect import flow, get_run_logger, task
from prefect.runtime import flow_run

from agent_telemetry import finish_agent_run, start_agent_run

ARABIC_RE = re.compile(r"[\u0600-\u06FF]")
CYRILLIC_RE = re.compile(r"[\u0400-\u04FF]")


@task(name="zero-gap-arabic-translation-sweep", retries=1)
def translate_missing_arabic_parts(max_batch: int = 35) -> dict[str, int]:
    logger = get_run_logger()
    bucket = os.environ["S3_BRONZE_BUCKET"]
    region = os.environ.get("AWS_REGION", "us-east-1")
    model_id = os.environ.get("BEDROCK_MODEL_ID", "amazon.nova-lite-v1:0")

    s3 = boto3.client("s3", region_name=region)
    bedrock = boto3.client("bedrock-runtime", region_name=region)

    ar_cache_key = "silver/arabic_translations.json"
    ar_cache: dict[str, str] = {}
    try:
        raw = s3.get_object(Bucket=bucket, Key=ar_cache_key)["Body"].read().decode("utf-8")
        loaded = json.loads(raw)
        if isinstance(loaded, dict):
            ar_cache = {str(k): str(v) for k, v in loaded.items() if v}
    except Exception:
        pass

    needs_trans: list[tuple[str, str]] = []
    with psycopg.connect(os.environ["DATABASE_URL"]) as conn:
        rows = conn.execute(
            "SELECT id, name_en, name_ar FROM carzbot_v2.part_groups WHERE active = TRUE ORDER BY updated_at DESC LIMIT 6000"
        ).fetchall()
        for pid, nen, nar in rows:
            nar_s = (nar or "").strip()
            nen_s = (nen or "").strip()
            if not nen_s:
                continue
            if (not ARABIC_RE.search(nar_s)) or CYRILLIC_RE.search(nar_s):
                needs_trans.append((pid, nen_s))
            if len(needs_trans) >= max_batch:
                break

    if not needs_trans:
        logger.info("All part_groups already have clean Egyptian Arabic titles! ($0 Bedrock spend)")
        return {"checked": len(rows), "translated": 0}

    unique_phrases = sorted({nen for _, nen in needs_trans})
    prompt = (
        "Translate these automotive spare-part names into natural, concise Egyptian Arabic mechanic terminology "
        "(e.g., مساعدين، يايات، فلتر زيت، طرمبة مية، بوجيهات، تيل فرامل، كوبلن، مقص، تيش ميزان).\n"
        "Preserve brand names and part numbers verbatim. Return ONLY a valid JSON object mapping each exact English key to its Arabic translation.\n"
        f"INPUT LIST:\n{json.dumps(unique_phrases, ensure_ascii=False)}"
    )
    resp = bedrock.converse(
        modelId=model_id,
        messages=[{"role": "user", "content": [{"text": prompt}]}],
        inferenceConfig={"maxTokens": 1200, "temperature": 0.0},
    )
    raw_out = resp["output"]["message"]["content"][0]["text"].strip()
    m = re.search(r"\{.*\}", raw_out, re.S)
    mapped = json.loads(m.group(0)) if m else {}

    updated = 0
    with psycopg.connect(os.environ["DATABASE_URL"]) as conn:
        for pid, nen in needs_trans:
            ar_val = str(mapped.get(nen) or "").strip()
            if ar_val and ARABIC_RE.search(ar_val):
                conn.execute(
                    "UPDATE carzbot_v2.part_groups SET name_ar = %s, updated_at = now() WHERE id = %s",
                    (ar_val[:180], pid),
                )
                ar_cache[nen.strip().lower()] = ar_val[:180]
                updated += 1
        conn.commit()

    if updated > 0:
        s3.put_object(
            Bucket=bucket,
            Key=ar_cache_key,
            Body=json.dumps(ar_cache, ensure_ascii=False, indent=2).encode("utf-8"),
            ContentType="application/json",
        )
    logger.info("Zero-gap Arabic sweep translated %d parts and updated S3 cache (%d total keys)", updated, len(ar_cache))
    return {"checked": len(rows), "translated": updated}


@task(name="auto-cross-brand-equivalence-linker")
def link_cross_brand_equivalences() -> dict[str, Any]:
    logger = get_run_logger()
    bucket = os.environ["S3_BRONZE_BUCKET"]
    s3 = boto3.client("s3", region_name=os.environ.get("AWS_REGION", "us-east-1"))

    inserted_links = 0
    shared_clusters = 0
    with psycopg.connect(os.environ["DATABASE_URL"]) as conn:
        # Find exact verified MPNs shared across >=2 distinct part_groups of the EXACT SAME category
        clusters = conn.execute(
            """
            SELECT pn.mpn_norm, pg.category, array_agg(DISTINCT pg.id) AS gids, array_agg(DISTINCT pg.family_slug) AS fams
            FROM carzbot_v2.part_numbers pn
            JOIN carzbot_v2.part_groups pg ON pg.id = pn.part_group_id
            JOIN carzbot_v2.families f ON f.slug = pg.family_slug
            WHERE pg.active = TRUE
              AND f.active = TRUE
              AND pg.verification_status IN ('verified_primary', 'admin_verified')
              AND length(pn.mpn_norm) >= 5
              AND pn.confidence_tier IN ('manufacturer_catalog', 'shared_oe_cross_ref', 'vgv_regional_oem')
              AND pg.category NOT IN ('engine_assembly', 'body_exterior', 'interior_trim', 'wiring_electrical')
              AND pg.id !~* '(alternator-o2|alternator-battery|fuel-pump-trans|radiator-condenser|waterpump-thermostat|belts-clutch)'
              AND NOT (pg.category = 'alternator' AND pn.mpn_norm LIKE '0258%')
            GROUP BY pn.mpn_norm, pg.category
            HAVING count(DISTINCT pg.id) >= 2 AND count(DISTINCT pg.family_slug) >= 2
            LIMIT 250
            """
        ).fetchall()

        shared_clusters = len(clusters)
        batch_rows: list[tuple] = []
        for mpn_norm, cat, gids, _fams in clusters:
            fits = conn.execute(
                """
                SELECT DISTINCT ON (lower(brand_en), lower(model_en))
                  brand_en, model_en, years_label, year_from, year_to, engine_spec,
                  region, shared_number, confidence_tier, egypt_rank_score, source_url
                FROM carzbot_v2.vehicle_fitments
                WHERE part_group_id = ANY(%s) AND is_egypt_market = TRUE
                ORDER BY lower(brand_en), lower(model_en), egypt_rank_score DESC
                LIMIT 8
                """,
                (gids,),
            ).fetchall()

            for gid in gids[:6]:
                for f in fits[:6]:
                    batch_rows.append((
                        gid, f[0], f[1], f[2], f[3], f[4], f[5], f[6],
                        f[7] or mpn_norm, f[9], f[10],
                        f"Auto-linked bidirectional cross-ref via verified shared MPN {mpn_norm} ({cat})",
                    ))

        if batch_rows:
            before_cnt = conn.execute("SELECT count(*)::int FROM carzbot_v2.vehicle_fitments").fetchone()[0]
            with conn.cursor() as cur:
                cur.executemany(
                    """
                    INSERT INTO carzbot_v2.vehicle_fitments
                      (part_group_id, vehicle_id, brand_en, model_en, years_label, year_from, year_to,
                       engine_spec, region, shared_number, confidence_tier, is_egypt_market,
                       fitment_role, egypt_rank_score, source_url, notes)
                    VALUES (%s, NULL, %s, %s, %s, %s, %s, %s, %s, %s, 'shared_oe_cross_ref', TRUE,
                            'donor', %s, %s, %s)
                    ON CONFLICT (part_group_id, brand_en, model_en, years_label, fitment_role) DO NOTHING
                    """,
                    batch_rows,
                )
            conn.commit()
            after_cnt = conn.execute("SELECT count(*)::int FROM carzbot_v2.vehicle_fitments").fetchone()[0]
            inserted_links = max(0, after_cnt - before_cnt)
        else:
            conn.commit()

    report = {
        "completed_utc": datetime.now(timezone.utc).isoformat(),
        "cross_family_clusters_found": shared_clusters,
        "bidirectional_fitments_added": inserted_links,
    }
    s3.put_object(
        Bucket=bucket,
        Key="silver/cross_brand_graph_report.json",
        Body=json.dumps(report, indent=2).encode("utf-8"),
        ContentType="application/json",
    )
    logger.info("Cross-brand equivalence linker: %s", report)
    return report


@task(name="demand-backlog-auto-resolver")
def resolve_covered_demand_backlog() -> dict[str, int]:
    logger = get_run_logger()
    resolved = 0
    with psycopg.connect(os.environ["DATABASE_URL"]) as conn:
        open_items = conn.execute(
            "SELECT id, query_or_part FROM carzbot_v2.demand_backlog WHERE status = 'open' AND kind = 'no_results'"
        ).fetchall()
        vehicles = conn.execute(
            "SELECT lower(brand_en), lower(model_en) FROM carzbot_v2.egypt_vehicles WHERE sold_in_egypt = TRUE"
        ).fetchall()

        for did, q in open_items:
            q_clean = re.sub(r"^\[ContactCars Egypt\]\s*", "", q or "", flags=re.I).strip().lower()
            parts = q_clean.split()
            if len(parts) < 2:
                continue
            b_tok, m_tok = parts[0], parts[1]
            if any(b_tok in vb and m_tok in vm for vb, vm in vehicles):
                conn.execute(
                    """
                    UPDATE carzbot_v2.demand_backlog
                    SET status = 'resolved',
                        notes = COALESCE(notes, '') || ' [Auto-resolved: model now active in carzbot_v2.egypt_vehicles]'
                    WHERE id = %s
                    """,
                    (did,),
                )
                resolved += 1
        conn.commit()
    logger.info("Demand backlog auto-resolver marked %d entries resolved", resolved)
    return {"checked": len(open_items), "resolved": resolved}


@flow(name="carzbot-ai-enrichment-agent")
def carzbot_ai_enrichment_agent(trigger_kind: str = "scheduled") -> dict[str, Any]:
    fid = str(getattr(flow_run, "id", "") or "")
    run_id, t0 = start_agent_run("ai-enrichment-agent", "silver_ai_enrichment", trigger_kind, fid)
    try:
        ar = translate_missing_arabic_parts()
        graph = link_cross_brand_equivalences()
        backlog = resolve_covered_demand_backlog()
        summary = {"arabic_sweep": ar, "cross_brand_graph": graph, "demand_resolver": backlog}
        finish_agent_run(
            run_id,
            t0,
            status="succeeded",
            records_read=ar["checked"] + graph["cross_family_clusters_found"] + backlog["checked"],
            records_written=ar["translated"] + graph["bidirectional_fitments_added"] + backlog["resolved"],
            summary=summary,
            source_updates=[
                ("silver_ai_enrichment", "succeeded", ar["translated"] + graph["bidirectional_fitments_added"] + backlog["resolved"]),
            ],
        )
        print("=== AI CROSS-REF & ENRICHMENT AGENT SUMMARY ===")
        print(json.dumps(summary, indent=2, ensure_ascii=False))
        return summary
    except Exception as exc:
        finish_agent_run(
            run_id,
            t0,
            status="failed",
            error_message=str(exc),
            source_updates=[("silver_ai_enrichment", "failed", 0)],
        )
        raise


if __name__ == "__main__":
    carzbot_ai_enrichment_agent(trigger_kind="manual")
