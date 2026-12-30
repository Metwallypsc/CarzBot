"""
Agent 6: CarzBot 2.0 Autonomous AI Arabic Translator & Strict Demand Backlog Resolver.
Schedule: Daily 02:30 UTC (04:30 AM Cairo) + 1-click Admin trigger from `/admin/agents`.

What it does safely end-to-end:
  1. Zero-Gap Egyptian Arabic Translation Sweep:
     - Detects any active `carzbot_v2.part_groups` row with English-only `name_ar` (never touches Cyrillic/Russian rows).
     - Translates batches cleanly via AWS Bedrock Nova Lite (`amazon.nova-lite-v1:0`).
     - Updates Neon `part_groups` AND permanently saves into `s3://.../silver/arabic_translations.json` ($0 reuse!).
  2. Strict Demand Backlog Auto-Resolver:
     - ONLY resolves an open `carzbot_v2.demand_backlog` vehicle entry when its family AND vehicle are BOTH active,
       AND the vehicle has >= 5 distinct active `verified_primary` part groups covering core service categories
       (oil_filter, air_filter, cabin_filter, brake_pad, spark_plug).

NOTE: The legacy transitive MPN cross-brand auto-linker was permanently DECOMMISSIONED because joining on
mpn_norm + category without axle/splice/platform verification caused cross-brand fitment pollution.
All cross-brand fitments MUST be independently verified against >=2 primary catalogs with `source_proof`.
"""
import json
import os
import re
from typing import Any

import boto3
import psycopg
from prefect import flow, get_run_logger, task
from prefect.runtime import flow_run

from agent_telemetry import finish_agent_run, start_agent_run

ARABIC_RE = re.compile(r"[\u0600-\u06FF]")
CYRILLIC_RE = re.compile(r"[\u0400-\u04FF]")
CORE_RESOLUTION_CATEGORIES = ("oil_filter", "air_filter", "cabin_filter", "brake_pad", "spark_plug")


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
            """
            SELECT pg.id, pg.name_en, pg.name_ar
            FROM carzbot_v2.part_groups pg
            JOIN carzbot_v2.families f ON f.slug = pg.family_slug
            WHERE pg.active = TRUE AND f.active = TRUE
            ORDER BY pg.updated_at DESC
            LIMIT 6000
            """
        ).fetchall()
        for pid, nen, nar in rows:
            nar_s = (nar or "").strip()
            nen_s = (nen or "").strip()
            if not nen_s or CYRILLIC_RE.search(nen_s):
                continue
            if (not ARABIC_RE.search(nar_s)) or CYRILLIC_RE.search(nar_s):
                needs_trans.append((pid, nen_s))
            if len(needs_trans) >= max_batch:
                break

    if not needs_trans:
        logger.info("All active part_groups already have clean Egyptian Arabic titles! ($0 Bedrock spend)")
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
            if ar_val and ARABIC_RE.search(ar_val) and not CYRILLIC_RE.search(ar_val):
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


@task(name="demand-backlog-auto-resolver")
def resolve_covered_demand_backlog() -> dict[str, int]:
    """
    STRICT resolution rule:
    A backlog vehicle may ONLY be marked resolved when:
      1. The vehicle's family has `f.active = TRUE` AND the vehicle has `v.active = TRUE AND v.sold_in_egypt = TRUE`.
      2. There are >= 5 distinct active `verified_primary` part_groups covering core maintenance categories
         (oil_filter, air_filter, cabin_filter, brake_pad, spark_plug) matched to that brand+model.
    """
    logger = get_run_logger()
    resolved = 0
    with psycopg.connect(os.environ["DATABASE_URL"]) as conn:
        open_items = conn.execute(
            "SELECT id, query_or_part FROM carzbot_v2.demand_backlog WHERE status = 'open' AND kind = 'no_results'"
        ).fetchall()

        covered_vehicles = conn.execute(
            """
            SELECT lower(v.brand_en) AS b_low,
                   lower(v.model_en) AS m_low,
                   COUNT(DISTINCT pg.id)::int AS verified_core_parts,
                   COUNT(DISTINCT pg.category)::int AS verified_core_cats
            FROM carzbot_v2.egypt_vehicles v
            JOIN carzbot_v2.families f ON f.slug = v.family_slug
            JOIN carzbot_v2.vehicle_fitments vf
              ON lower(vf.brand_en) = lower(v.brand_en)
             AND (
               lower(vf.model_en) = lower(v.model_en)
               OR lower(vf.model_en) LIKE '%%' || split_part(lower(v.model_en), ' ', 1) || '%%'
             )
            JOIN carzbot_v2.part_groups pg ON pg.id = vf.part_group_id
            WHERE f.active = TRUE
              AND v.active = TRUE
              AND v.sold_in_egypt = TRUE
              AND pg.active = TRUE
              AND pg.verification_status = 'verified_primary'
              AND COALESCE(pg.source_proof, '') <> ''
              AND pg.category = ANY(%s)
            GROUP BY lower(v.brand_en), lower(v.model_en)
            HAVING COUNT(DISTINCT pg.id) >= 5
               AND COUNT(DISTINCT pg.category) >= 4
            """,
            (list(CORE_RESOLUTION_CATEGORIES),),
        ).fetchall()

        for did, q in open_items:
            q_clean = re.sub(r"^\[ContactCars Egypt\]\s*", "", q or "", flags=re.I).strip().lower()
            parts = q_clean.split()
            if len(parts) < 2:
                continue
            b_tok, m_tok = parts[0], parts[1]
            if len(b_tok) < 2 or len(m_tok) < 2:
                continue
            matched = next(
                (
                    (vb, vm, pcnt, ccnt)
                    for vb, vm, pcnt, ccnt in covered_vehicles
                    if b_tok == vb and m_tok in vm
                ),
                None,
            )
            if matched:
                vb, vm, pcnt, ccnt = matched
                conn.execute(
                    """
                    UPDATE carzbot_v2.demand_backlog
                    SET status = 'resolved',
                        notes = COALESCE(notes, '') || %s
                    WHERE id = %s
                    """,
                    (
                        f" [Verified auto-resolved: {vb} {vm} has {pcnt} active verified_primary parts across {ccnt} core categories]",
                        did,
                    ),
                )
                resolved += 1
        conn.commit()
    logger.info("Strict demand backlog auto-resolver marked %d entries resolved", resolved)
    return {"checked": len(open_items), "resolved": resolved, "covered_models": len(covered_vehicles)}


@flow(name="carzbot-ai-enrichment-agent")
def carzbot_ai_enrichment_agent(trigger_kind: str = "scheduled") -> dict[str, Any]:
    fid = str(getattr(flow_run, "id", "") or "")
    run_id, t0 = start_agent_run("ai-enrichment-agent", "silver_ai_enrichment", trigger_kind, fid)
    try:
        ar = translate_missing_arabic_parts()
        backlog = resolve_covered_demand_backlog()
        summary = {"arabic_sweep": ar, "demand_resolver": backlog}
        finish_agent_run(
            run_id,
            t0,
            status="succeeded",
            records_read=ar["checked"] + backlog["checked"],
            records_written=ar["translated"] + backlog["resolved"],
            summary=summary,
            source_updates=[
                ("silver_ai_enrichment", "succeeded", ar["translated"] + backlog["resolved"]),
            ],
        )
        print("=== AI ENRICHMENT AGENT SUMMARY ===")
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
