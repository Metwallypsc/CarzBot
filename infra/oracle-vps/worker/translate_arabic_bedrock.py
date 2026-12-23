"""
CarzBot 2.0 — One-Time + Cached AWS Bedrock Egyptian Arabic Part Name Translator.
Translates raw English / Russian VGV Factory & DENSO part descriptions in carzbot_v2.part_groups
into natural Egyptian automotive Arabic using AWS Bedrock (amazon.nova-lite-v1:0),
persisting the dictionary permanently to s3://<S3_BRONZE_BUCKET>/silver/arabic_translations.json
so future nightly ETL runs reuse it at $0!
"""
import json
import os
import re
import time
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path
from typing import Any

import boto3
import psycopg

CACHE_KEY = "silver/arabic_translations.json"
LOCAL_CACHE = Path("/cache/bronze/silver__arabic_translations.json")

SYSTEM_PROMPT = """You are an expert Egyptian automotive spare-parts catalog translator (سوق قطع الغيار المصري).
Translate each English or Russian automotive part name into short, natural, crystal-clear Egyptian Arabic that everyday car owners & mechanics use.

Mandatory Egyptian automotive glossary:
- Control Arm / Swing Arm = مقص (مقص أمامي / خلفي)
- Shock Absorber / Strut = مساعد (مساعد أمامي / خلفي)
- Strut Mount / Top Mount = بطاحة مساعد
- Stabilizer Link / Sway Bar Link = تيش ميزان
- Wheel Bearing / Hub = رمان بلي عجل / صرة عجل
- CV Joint / Drive Shaft = كوبلن / عمود كوبلن
- Steering Rack = علبة دركسيون (اسكترا)
- Tie Rod = طرف دركسيون (تي رود)
- Brake Pad = تيل فرامل
- Brake Disc / Rotor = طنبورة فرامل
- Brake Caliper = ماستر / كاليبر فرامل
- Spark Plug = بوجيه
- Ignition Coil = موبينة إشعال
- Alternator / Generator = دينامو
- Starter Motor = مارش
- Condenser = سربنتينة تكييف (مكثف)
- Radiator = ردياتير
- Water Pump = طرمبة مية
- Fuel Pump = طرمبة بنزين
- Oil Pump = طرمبة زيت
- Thermostat = ثرموستات (كوعة مية)
- Timing Belt / Chain = سير كاتينة / جنزير كاتينة
- Serpentine / Drive Belt = سير مجموعة
- Tensioner / Idler Pulley = شداد سير / بكرة سير
- Gasket = جوان
- Oil Seal = أويل سيل
- O-Ring = جوان أويل رينج
- Bumper = إكصدام
- Fender = رفرف
- Hood / Bonnet = كبوت
- Trunk / Tailgate = شنطة خلفية
- Headlamp / Headlight = فانوس أمامي
- Tail Lamp = فانوس خلفي
- Fog Lamp = فانوس شبورة
- Wiper Blade = مساحة زجاج
- Side Mirror = مراية جانبية
- Engine Mount = قاعدة موتور
- Gearbox / Transmission Mount = قاعدة فتيس
- Clutch Kit / Disc = طقم دبرياج / أسطوانة دبرياج
- Oxygen / Lambda Sensor = حساس شكمان
- Catalytic Converter = علبة بيئة
- Muffler / Exhaust = شكمان
- Hose / Pipe = خرطوم / ماسورة
- Bracket = حامل / قاعدة تثبيت
- Bolt / Screw = مسمار
- Nut = صامولة
- Washer = وردة
- Clip / Retainer = كلبس تثبيت
- Switch = زرار / مفتاح
- Sensor = حساس
- Relay = كتاوت (ريلاي)
- Fuse = فيوز
- Left = شمال · Right = يمين · Front = أمامي · Rear = خلفي · Upper = علوي · Lower = سفلي

Rules:
1. Input is a JSON array of {"i": <int>, "en": <string>}.
2. Return ONLY a valid JSON object mapping string index keys (e.g. {"0": "...", "1": "..."}) to concise Egyptian Arabic (3-8 words max).
3. Do NOT repeat the English text or add part numbers — only clean Egyptian Arabic!
"""


def translate_batch(bedrock: Any, model_id: str, batch: list[tuple[int, str]]) -> dict[str, str]:
    payload = [{"i": idx, "en": txt} for idx, txt in batch]
    prompt = json.dumps(payload, ensure_ascii=False)
    for attempt in range(3):
        try:
            resp = bedrock.converse(
                modelId=model_id,
                system=[{"text": SYSTEM_PROMPT}],
                messages=[{"role": "user", "content": [{"text": prompt}]}],
                inferenceConfig={"maxTokens": 2400, "temperature": 0.0},
            )
            raw = resp["output"]["message"]["content"][0]["text"].strip()
            m = re.search(r"\{.*\}", raw, re.S)
            if not m:
                raise ValueError(f"No JSON object in response: {raw[:120]}")
            parsed = json.loads(m.group(0))
            out: dict[str, str] = {}
            for idx, orig in batch:
                ar = parsed.get(str(idx))
                if isinstance(ar, str) and len(ar.strip()) >= 2:
                    # Clean any stray quotes/newlines
                    clean = re.sub(r"\s+", " ", ar).strip().strip('"').strip("'")
                    out[orig.strip().lower()] = clean
            return out
        except Exception as exc:
            if attempt == 2:
                print(f"[WARN] Batch failed after 3 attempts: {exc}")
                return {}
            time.sleep(1.2 * (attempt + 1))
    return {}


def main() -> None:
    bucket = os.environ["S3_BRONZE_BUCKET"]
    region = os.environ.get("AWS_REGION", "us-east-1")
    model_id = os.environ.get("BEDROCK_MODEL_ID", "amazon.nova-lite-v1:0")

    s3 = boto3.client("s3", region_name=region)
    bedrock = boto3.client("bedrock-runtime", region_name=region)

    cache: dict[str, str] = {}
    try:
        s3.download_file(bucket, CACHE_KEY, str(LOCAL_CACHE))
        loaded = json.loads(LOCAL_CACHE.read_text(encoding="utf-8"))
        if isinstance(loaded, dict):
            cache = {str(k).strip().lower(): str(v).strip() for k, v in loaded.items() if v}
        print(f"Loaded existing S3 Arabic cache: {len(cache)} entries")
    except Exception:
        print("Starting fresh S3 Arabic translation cache")

    with psycopg.connect(os.environ["DATABASE_URL"]) as conn:
        rows = conn.execute(
            """
            SELECT id, source_kind, name_en, name_ar
            FROM carzbot_v2.part_groups
            WHERE source_kind IN ('vgv_factory', 'denso_catalog')
            ORDER BY id
            """
        ).fetchall()

    # Collect unique raw English / Russian phrases that still need translation
    to_translate_map: dict[str, str] = {}
    row_extracts: list[tuple[str, str, str, str]] = []  # (id, source_kind, key_phrase, code_suffix)

    for pid, skind, name_en, name_ar in rows:
        name_en = (name_en or "").strip()
        if skind == "vgv_factory":
            # pid = vgv:catalog-<k>, extract PN from existing name_ar "(...)" or fallback
            m_pn = re.search(r"\(([^()]+)\)\s*$", name_ar or "")
            pn = m_pn.group(1) if m_pn else pid.split("vgv:catalog-", 1)[-1]
            phrase = name_en
            key = phrase.lower()
            row_extracts.append((pid, skind, key, pn))
            if key and key not in cache and re.search(r"[A-Za-z\u0400-\u04FF]", phrase):
                to_translate_map[key] = phrase
        elif skind == "denso_catalog":
            # name_en = "DENSO <MPN> — <Title>"
            parts = name_en.split("—", 1)
            mpn = parts[0].replace("DENSO", "").strip() if parts else pid.split(":", 1)[-1]
            title = parts[1].strip() if len(parts) > 1 else ""
            key = title.lower()
            row_extracts.append((pid, skind, key, mpn))
            if key and key not in cache and re.search(r"[A-Za-z]", title):
                to_translate_map[key] = title

    pending = list(to_translate_map.values())
    print(f"Total target rows: {len(rows)} | Unique untranslated phrases: {len(pending)}")

    if pending:
        batch_size = 40
        batches = [
            [(i, p) for i, p in enumerate(pending[start : start + batch_size])]
            for start in range(0, len(pending), batch_size)
        ]
        print(f"Translating {len(pending)} unique phrases across {len(batches)} Bedrock Nova Lite batches (4 workers)...")
        done_batches = 0
        with ThreadPoolExecutor(max_workers=4) as pool:
            futs = [pool.submit(translate_batch, bedrock, model_id, b) for b in batches]
            for fut in as_completed(futs):
                res = fut.result()
                cache.update(res)
                done_batches += 1
                if done_batches % 10 == 0 or done_batches == len(batches):
                    print(f"  Progress: {done_batches}/{len(batches)} batches | cache={len(cache)}")

        # Save permanently to S3 so future nightly ETL runs cost $0!
        LOCAL_CACHE.parent.mkdir(parents=True, exist_ok=True)
        LOCAL_CACHE.write_text(json.dumps(cache, ensure_ascii=False, indent=2, sort_keys=True), encoding="utf-8")
        s3.upload_file(str(LOCAL_CACHE), bucket, CACHE_KEY, ExtraArgs={"ContentType": "application/json; charset=utf-8"})
        print(f"Uploaded permanent Arabic translation cache ({len(cache)} phrases) to s3://{bucket}/{CACHE_KEY}")

    # Batch-update carzbot_v2.part_groups.name_ar in Neon Postgres
    updates: list[tuple[str, str]] = []
    for pid, skind, key, code in row_extracts:
        ar = cache.get(key)
        if not ar:
            continue
        if skind == "vgv_factory":
            new_ar = f"{ar} ({code})"
        else:
            new_ar = f"{ar} دينسو DENSO {code}"
        updates.append((new_ar, pid))

    print(f"Updating {len(updates)} part_groups rows in Neon carzbot_v2...")
    with psycopg.connect(os.environ["DATABASE_URL"]) as conn:
        with conn.cursor() as cur:
            cur.executemany(
                "UPDATE carzbot_v2.part_groups SET name_ar = %s, updated_at = now() WHERE id = %s",
                updates,
            )
        conn.commit()

    # Print sample translated VGV & DENSO rows for verification
    with psycopg.connect(os.environ["DATABASE_URL"]) as conn:
        samples = conn.execute(
            """
            (SELECT id, name_en, name_ar FROM carzbot_v2.part_groups WHERE source_kind = 'vgv_factory' LIMIT 8)
            UNION ALL
            (SELECT id, name_en, name_ar FROM carzbot_v2.part_groups WHERE source_kind = 'denso_catalog' LIMIT 5)
            """
        ).fetchall()
    print("=== SAMPLE TRANSLATED EGYPTIAN ARABIC PARTS ===")
    for pid, nen, nar in samples:
        print(f"  [{pid}] {nen}  ==>  {nar}")
    print(f"DONE: updated={len(updates)}, total_cache={len(cache)}")


if __name__ == "__main__":
    main()
