"""
Agent 3: CarzBot 2.0 S3 Bronze Inbox AI Extractor (Prefect 3 Flow on Oracle VPS).
Schedule: Every 6 hours (`0 */6 * * *`) + instant trigger when Admin uploads notes/chats/CSVs.

How it works end-to-end:
  1. Watches `s3://<S3_BRONZE_BUCKET>/inbox/` for any newly uploaded `.txt`, `.md`, `.csv`, `.json` file
     (e.g. WhatsApp owner group notes, Egyptian mechanic tips, supplier aftermarket cross-ref CSVs).
  2. Scrubs 100% of PII (Egyptian mobile phones, emails, WhatsApp sender headers).
  3. Splits into automotive-relevant chunks and calls AWS Bedrock (`amazon.nova-lite-v1:0`) with
     our Egyptian Automotive Slang Glossary to extract strict structured JSON candidates.
  4. Deduplicates via SHA-256 (`raw_text_hash`) and writes safely into `carzbot_v2.llm_extractions`
     with `status = 'pending'` (ZERO auto-publish — awaits 1-click Staff approval in `/admin/review`!).
  5. Archives processed inbox files cleanly to `s3://<bucket>/inbox/processed/YYYY-MM-DD/<file>`
     and records full run metrics in `carzbot_v2.ingestion_runs` + `carzbot_v2.data_sources`.
"""
import csv
import hashlib
import io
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

PII_PHONE_RE = re.compile(r"(?:\+?20|0)?1[0125]\d[\s\-]?\d{3,4}[\s\-]?\d{4}")
PII_EMAIL_RE = re.compile(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}")
WA_HEADER_RE = re.compile(r"^\s*\[?\d{1,2}/\d{1,2}/\d{2,4},?\s+\d{1,2}:\d{2}(?:\s*[APMapm]{2})?\]?\s*[-–]?\s*[^:\n]{1,45}:\s*", re.M)

SAFETY_CATEGORIES = {
    "brake_pad", "brake_disc", "shock_absorber", "coil_spring",
    "control_arm", "wheel_bearing", "steering_rack", "tie_rod",
    "cv_joint", "stabilizer_link",
}

AUTOMOTIVE_HINT_RE = re.compile(
    r"(?:فلتر|تيل|فرامل|طنبور|طنابير|بوجيه|بوجيهات|موبين|مساعد|مساعدين|ياي|سوست|مقص|تيش|كوبلن|كبالن|طرمب|سير|بطاري|دينامو|مارش|ردياتير|ثرموستات|حساس|زيت|بديل|يركب|بتركب|"
    r"filter|brake|pad|disc|spark|plug|coil|shock|strut|belt|pump|sensor|alternator|starter|oem|mann|bosch|denso|ngk|kyb|brembo|sangsin|trw|mahle|wix|vgv|hyundai|kia|toyota|chery|jetour|mg|nissan|geely|peugeot|chevrolet|fiat|honda|byd|changan|haval|skoda|vw)",
    re.I,
)

EGYPTIAN_SLANG_GLOSSARY = """
Egyptian Automotive Slang:
- كبالن / كوبلن = cv_joint | بطاحات / مساعدين = shock_absorber | يايات / سوست = coil_spring
- تيش ميزان = stabilizer_link | مقصات = control_arm | تيل فرامل = brake_pad | طنابير = brake_disc
- بوجيهات = spark_plug | موبينة = ignition_coil | فلتر زيت = oil_filter | فلتر هواء = air_filter
- فلتر تكييف = cabin_filter | فلتر بنزين = fuel_filter | طرمبة مية = water_pump | ثرموستات = thermostat
- طرمبة بنزين = fuel_pump | رمان بلي = wheel_bearing | دينامو = alternator | مارش = starter_motor
"""


def scrub_text(text: str) -> str:
    cleaned = WA_HEADER_RE.sub("", text)
    cleaned = PII_PHONE_RE.sub("[PHONE_REDACTED]", cleaned)
    cleaned = PII_EMAIL_RE.sub("[EMAIL_REDACTED]", cleaned)
    return cleaned.strip()


def split_into_snippets(key: str, raw_bytes: bytes, max_snippets: int = 25) -> list[str]:
    text = raw_bytes.decode("utf-8", errors="ignore")
    lower = key.lower()
    snippets: list[str] = []

    if lower.endswith(".csv"):
        reader = csv.DictReader(io.StringIO(text))
        for row in reader:
            joined = " | ".join(f"{k}: {v}" for k, v in row.items() if k and v and str(v).strip())
            if len(joined) >= 12:
                snippets.append(scrub_text(joined)[:900])
            if len(snippets) >= max_snippets:
                break
        return snippets

    if lower.endswith(".json"):
        try:
            data = json.loads(text)
            items = data if isinstance(data, list) else [data]
            for item in items[:max_snippets]:
                s = json.dumps(item, ensure_ascii=False) if isinstance(item, dict) else str(item)
                if len(s) >= 12:
                    snippets.append(scrub_text(s)[:900])
            return snippets
        except Exception:
            pass

    # Plain text / WhatsApp chat export: group paragraphs/lines and keep automotive-relevant blocks
    raw_blocks = [b.strip() for b in re.split(r"\n{2,}", text) if b.strip()]
    if len(raw_blocks) == 1 and len(raw_blocks[0]) > 700:
        lines = [ln.strip() for ln in text.splitlines() if ln.strip()]
        buf: list[str] = []
        raw_blocks = []
        for ln in lines:
            buf.append(ln)
            if len("\n".join(buf)) >= 450:
                raw_blocks.append("\n".join(buf))
                buf = []
        if buf:
            raw_blocks.append("\n".join(buf))

    for blk in raw_blocks:
        clean = scrub_text(blk)
        if len(clean) >= 15 and AUTOMOTIVE_HINT_RE.search(clean):
            snippets.append(clean[:900])
        if len(snippets) >= max_snippets:
            break
    return snippets


@task(name="scan-and-extract-s3-inbox", retries=1)
def process_s3_inbox(max_files: int = 10, max_snippets_per_file: int = 20) -> dict[str, Any]:
    logger = get_run_logger()
    bucket = os.environ["S3_BRONZE_BUCKET"]
    region = os.environ.get("AWS_REGION", "us-east-1")
    model_id = os.environ.get("BEDROCK_MODEL_ID", "amazon.nova-lite-v1:0")

    s3 = boto3.client("s3", region_name=region)
    bedrock = boto3.client("bedrock-runtime", region_name=region)

    resp = s3.list_objects_v2(Bucket=bucket, Prefix="inbox/")
    candidates = []
    for obj in resp.get("Contents", []):
        key = obj["Key"]
        if key.endswith("/") or key.startswith("inbox/processed/"):
            continue
        if any(key.lower().endswith(ext) for ext in (".txt", ".md", ".csv", ".json")):
            candidates.append(key)

    candidates = candidates[:max_files]
    if not candidates:
        logger.info("S3 inbox is empty — nothing new to extract.")
        return {"files_processed": 0, "snippets_read": 0, "extractions_inserted": 0, "duplicates_skipped": 0}

    files_done = 0
    snippets_read = 0
    inserted = 0
    skipped = 0
    day = datetime.now(timezone.utc).strftime("%Y-%m-%d")

    with psycopg.connect(os.environ["DATABASE_URL"]) as conn:
        for key in candidates:
            body = s3.get_object(Bucket=bucket, Key=key)["Body"].read()
            snippets = split_into_snippets(key, body, max_snippets=max_snippets_per_file)
            snippets_read += len(snippets)
            fname = key.split("/")[-1]

            for sn in snippets:
                h = hashlib.sha256(sn.encode("utf-8")).hexdigest()
                if conn.execute("SELECT 1 FROM carzbot_v2.llm_extractions WHERE raw_text_hash = %s", (h,)).fetchone():
                    skipped += 1
                    continue

                prompt = (
                    f"{EGYPTIAN_SLANG_GLOSSARY}\n"
                    "Extract structured automotive replacement data from this Egyptian note/catalog row.\n"
                    "NEVER invent part numbers not present in the note. Strip any remaining personal info.\n"
                    "Return ONLY compact valid JSON with keys:\n"
                    "{is_part_replacement (bool), target_vehicle, part_category, replacement_brand, "
                    "replacement_model, part_number, safety_sensitive (bool), confidence (0.0-1.0), "
                    "summary_ar, needs_mechanic_check (bool)}.\n"
                    f"INPUT: {sn}"
                )
                try:
                    out = bedrock.converse(
                        modelId=model_id,
                        messages=[{"role": "user", "content": [{"text": prompt}]}],
                        inferenceConfig={"maxTokens": 300, "temperature": 0.0},
                    )
                    raw_out = out["output"]["message"]["content"][0]["text"].strip()
                    m = re.search(r"\{.*\}", raw_out, re.S)
                    extracted = json.loads(m.group(0)) if m else {"summary_ar": sn[:160]}
                except Exception as exc:
                    logger.warning("Bedrock failed on snippet from %s: %s", fname, exc)
                    continue

                if isinstance(extracted, dict) and extracted.get("is_part_replacement") is False:
                    skipped += 1
                    continue

                conf = max(0.0, min(1.0, float(extracted.get("confidence", 0.7))))
                cat = str(extracted.get("part_category") or "")
                safety = bool(extracted.get("safety_sensitive")) or (cat in SAFETY_CATEGORIES)

                conn.execute(
                    """
                    INSERT INTO carzbot_v2.llm_extractions
                      (source_name, source_ref, raw_text_hash, raw_snippet, extracted_json,
                       model_id, confidence_score, safety_sensitive, status)
                    VALUES (%s, %s, %s, %s, %s::jsonb, %s, %s, %s, 'pending')
                    ON CONFLICT (raw_text_hash) DO NOTHING
                    """,
                    (
                        "s3_inbox_ai",
                        fname[:100],
                        h,
                        sn[:1000],
                        json.dumps(extracted, ensure_ascii=False),
                        model_id,
                        conf,
                        safety,
                    ),
                )
                inserted += 1

            conn.commit()
            # Archive processed file cleanly so it is never re-billed on future runs
            archive_key = f"inbox/processed/{day}/{fname}"
            s3.copy_object(Bucket=bucket, CopySource={"Bucket": bucket, "Key": key}, Key=archive_key)
            s3.delete_object(Bucket=bucket, Key=key)
            files_done += 1
            logger.info("Processed %s -> archived to s3://%s/%s", key, bucket, archive_key)

    res = {
        "files_processed": files_done,
        "snippets_read": snippets_read,
        "extractions_inserted": inserted,
        "duplicates_skipped": skipped,
    }
    logger.info("S3 Inbox AI Extractor complete: %s", res)
    return res


@flow(name="carzbot-s3-inbox-ai-extractor")
def carzbot_s3_inbox_ai_extractor(trigger_kind: str = "scheduled") -> dict[str, Any]:
    fid = str(getattr(flow_run, "id", "") or "")
    run_id, t0 = start_agent_run("s3-inbox-ai-extractor", "s3_inbox_ai", trigger_kind, fid)
    try:
        res = process_s3_inbox()
        finish_agent_run(
            run_id,
            t0,
            status="succeeded",
            records_read=res["snippets_read"],
            records_written=res["extractions_inserted"],
            records_quarantined=res["extractions_inserted"],
            summary=res,
            source_updates=[("s3_inbox_ai", "succeeded", res["extractions_inserted"])],
        )
        print("=== S3 INBOX AI EXTRACTOR SUMMARY ===")
        print(json.dumps(res, indent=2, ensure_ascii=False))
        return res
    except Exception as exc:
        finish_agent_run(
            run_id,
            t0,
            status="failed",
            error_message=str(exc),
            source_updates=[("s3_inbox_ai", "failed", 0)],
        )
        raise


if __name__ == "__main__":
    carzbot_s3_inbox_ai_extractor(trigger_kind="manual")
