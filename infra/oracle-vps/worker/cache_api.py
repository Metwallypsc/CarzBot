"""
CarzBot Internal Bridge API (runs behind Caddy HTTPS on Oracle VPS).
Provides Vercel Next.js serverless functions with low-latency, authenticated HTTPS access to:
  1. Oracle Redis 7 KV Cache (/kv) & Distributed Rate Limiter (/ratelimit)
  2. Stage 4 Online AWS Bedrock Egyptian Slang & Symptom Understanding (/understand — cached 24h in Redis!)
  3. Compliant Community/Mechanic Tip PII-Scrubber & Extractor (/extract-tip -> carzbot_v2.llm_extractions)
"""
import hashlib
import json
import os
import re
from datetime import datetime, timezone
from typing import Any, Optional

import boto3
import httpx
import psycopg
import redis
from fastapi import FastAPI, Header, HTTPException
from pydantic import BaseModel, Field

INTERNAL_API_KEY = os.environ.get("CARZBOT_INTERNAL_API_KEY", "")
REDIS_HOST = os.environ.get("REDIS_HOST", "redis")
REDIS_PORT = int(os.environ.get("REDIS_PORT", "6379"))
REDIS_PASSWORD = os.environ.get("REDIS_PASSWORD", "")
AWS_REGION = os.environ.get("AWS_REGION", "us-east-1")
BEDROCK_MODEL_ID = os.environ.get("BEDROCK_MODEL_ID", "amazon.nova-lite-v1:0")
PREFECT_API_URL = os.environ.get("PREFECT_API_URL", "http://prefect-server:4200/api")

r = redis.Redis(
    host=REDIS_HOST,
    port=REDIS_PORT,
    password=REDIS_PASSWORD,
    decode_responses=True,
    socket_connect_timeout=2,
    socket_timeout=2,
)

_bedrock = None


def get_bedrock():
    global _bedrock
    if _bedrock is None:
        _bedrock = boto3.client("bedrock-runtime", region_name=AWS_REGION)
    return _bedrock


app = FastAPI(title="CarzBot Internal Bridge", docs_url=None, redoc_url=None, openapi_url=None)

ALLOWED_CATEGORIES = [
    "oil_filter", "air_filter", "cabin_filter", "fuel_filter",
    "spark_plug", "ignition_coil", "brake_pad", "brake_disc",
    "shock_absorber", "coil_spring", "stabilizer_link", "control_arm",
    "wheel_bearing", "steering_rack", "tie_rod", "cv_joint",
    "water_pump", "thermostat", "radiator", "condenser", "ac_compressor",
    "alternator", "starter_motor", "battery", "oxygen_sensor",
    "fuel_pump", "drive_belt", "timing_chain", "clutch_kit",
    "turbocharger", "wiper", "headlamp_bulb", "engine_mount",
]

SAFETY_CATEGORIES = {
    "brake_pad", "brake_disc", "shock_absorber", "coil_spring",
    "control_arm", "wheel_bearing", "steering_rack", "tie_rod",
    "cv_joint", "stabilizer_link",
}

EGYPTIAN_SLANG_GLOSSARY = """
Egyptian Automotive Slang Glossary:
- لفة / مع اللفة / كسر الدريكسيون = when turning / steering lock
- خشخشة / طقطقة / تزييقة / خبط في المطبات = grinding / clicking / creaking / clunking over bumps
- كبالن / كوبلن = CV joint (cv_joint)
- بطاحات = strut mounts / shock absorbers (shock_absorber)
- تيش / تيش ميزان = stabilizer link (stabilizer_link)
- مقصات / جلب مقصات = control arm (control_arm)
- تيل / تيل فرامل = brake pads (brake_pad)
- طنابير = brake discs (brake_disc)
- مساعدين = shock absorbers (shock_absorber)
- يايات / سوست = coil springs (coil_spring)
- بوجيهات = spark plugs (spark_plug)
- موبينة / مباين = ignition coil (ignition_coil)
- سلانسيه / تقطيع / تنتيش / العربية بتاكل بنزين = rough idle / misfire / high fuel consumption
- العربية بتسخن / الحرارة بتعلى = overheating (thermostat, water_pump, radiator)
- سير كاتينة / جنزير = timing chain/belt (timing_chain)
- سير مجموعة / سير دينامو = serpentine drive belt (drive_belt)
- دينامو = alternator (alternator)
- مارش = starter motor (starter_motor)
- طرمبة بنزين = fuel pump (fuel_pump)
- طرمبة مية = water pump (water_pump)
- رولمان بلي / بلي عجل = wheel bearing (wheel_bearing)
- كرسي موتور / قواعد موتور = engine mount (engine_mount)
"""

PII_PHONE_RE = re.compile(r"(?:\+?20|0)?1[0125]\d[\s\-]?\d{3,4}[\s\-]?\d{4}")
PII_EMAIL_RE = re.compile(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}")


def scrub_pii(text: str) -> str:
    cleaned = PII_PHONE_RE.sub("[PHONE_REDACTED]", text)
    cleaned = PII_EMAIL_RE.sub("[EMAIL_REDACTED]", cleaned)
    return cleaned.strip()


def _check_auth(x_carzbot_key: Optional[str]) -> None:
    if not INTERNAL_API_KEY or x_carzbot_key != INTERNAL_API_KEY:
        raise HTTPException(status_code=401, detail="Unauthorized")


class SetPayload(BaseModel):
    key: str
    value: Any
    ex: Optional[int] = 2592000


class RateLimitPayload(BaseModel):
    key: str
    limit: int = 30
    window_sec: int = 60


class UnderstandPayload(BaseModel):
    query: str = Field(..., min_length=3, max_length=300)


class ExtractTipPayload(BaseModel):
    vehicle: str = Field(..., min_length=2, max_length=120)
    part_name: str = Field(default="", max_length=120)
    note: str = Field(..., min_length=6, max_length=1000)
    contributor_role: str = Field(default="owner", max_length=40)


class TriggerAgentPayload(BaseModel):
    agent: str = Field(..., min_length=3, max_length=60)


class InboxUploadPayload(BaseModel):
    filename: str = Field(..., min_length=3, max_length=100)
    content: str = Field(..., min_length=12, max_length=80000)
    trigger_now: bool = Field(default=True)


ALLOWED_AGENT_DEPLOYMENTS: dict[str, str] = {
    "nightly-egypt-sync": "carzbot-bronze-to-silver-sync/nightly-egypt-sync",
    "daily-flywheel-and-backup": "carzbot-demand-flywheel-and-backup/daily-flywheel-and-backup",
    "inbox-ai-extractor": "carzbot-s3-inbox-ai-extractor/inbox-ai-extractor",
    "weekly-public-harvester": "carzbot-public-egypt-harvester/weekly-public-harvester",
    "egypt-web-harvester": "carzbot-egypt-web-harvester/egypt-web-harvester",
    "ai-enrichment-agent": "carzbot-ai-enrichment-agent/ai-enrichment-agent",
}


@app.get("/health")
def health():
    pong = r.ping()
    return {"ok": bool(pong), "service": "carzbot-bridge", "bedrock_model": BEDROCK_MODEL_ID}


@app.get("/kv")
def kv_get(key: str, x_carzbot_key: Optional[str] = Header(default=None)):
    _check_auth(x_carzbot_key)
    raw = r.get(key)
    if raw is None:
        return {"hit": False, "value": None}
    try:
        return {"hit": True, "value": json.loads(raw)}
    except Exception:
        return {"hit": True, "value": raw}


@app.post("/kv")
def kv_set(payload: SetPayload, x_carzbot_key: Optional[str] = Header(default=None)):
    _check_auth(x_carzbot_key)
    serialized = payload.value if isinstance(payload.value, str) else json.dumps(payload.value, ensure_ascii=False)
    r.set(payload.key, serialized, ex=payload.ex)
    return {"ok": True}


@app.post("/ratelimit")
def ratelimit(payload: RateLimitPayload, x_carzbot_key: Optional[str] = Header(default=None)):
    _check_auth(x_carzbot_key)
    pipe = r.pipeline()
    pipe.incr(payload.key)
    pipe.ttl(payload.key)
    count, ttl = pipe.execute()
    if count == 1 or ttl < 0:
        r.expire(payload.key, payload.window_sec)
        ttl = payload.window_sec
    allowed = int(count) <= payload.limit
    return {
        "allowed": allowed,
        "count": int(count),
        "limit": payload.limit,
        "remaining": max(0, payload.limit - int(count)),
        "reset_sec": int(ttl),
    }


@app.post("/understand")
def understand_slang(payload: UnderstandPayload, x_carzbot_key: Optional[str] = Header(default=None)):
    """Stage 4 Online AWS Bedrock Egyptian Slang/Symptom Classifier (24h cached in Redis, ZERO part-number hallucination)."""
    _check_auth(x_carzbot_key)
    q = scrub_pii(payload.query)
    cache_key = "slang:v1:" + hashlib.sha256(q.lower().encode("utf-8")).hexdigest()[:32]
    cached = r.get(cache_key)
    if cached:
        return {"cached": True, "result": json.loads(cached)}

    prompt = (
        f"{EGYPTIAN_SLANG_GLOSSARY}\n"
        f"Allowed part categories (ONLY choose from this exact list): {', '.join(ALLOWED_CATEGORIES)}\n"
        "You are an Egyptian automotive mechanic diagnostic assistant for CarzBot.\n"
        "Analyze the user's Arabic/English/Franco query. NEVER invent part numbers or OEM codes.\n"
        "Return ONLY valid JSON with these exact keys:\n"
        "{\n"
        '  "is_automotive": true|false,\n'
        '  "brand": "string or null (English canonical brand e.g. Hyundai, VGV, Jetour, Toyota, Chery, MG, Nissan, Geely, Kia, Skoda, Volkswagen)",\n'
        '  "model": "string or null (English model e.g. Elantra, U70 Pro, Dashing, Corolla, Tiggo 7, Sunny)",\n'
        '  "year": integer or null,\n'
        '  "symptomAr": "short crisp Egyptian Arabic symptom title",\n'
        '  "symptomEn": "short English symptom title",\n'
        '  "summaryAr": "1-sentence reassuring Egyptian Arabic explanation of what to check",\n'
        '  "summaryEn": "1-sentence English explanation",\n'
        '  "tipAr": "1 practical safety/inspection tip in Egyptian Arabic",\n'
        '  "tipEn": "1 practical safety/inspection tip in English",\n'
        '  "causes": [\n'
        '    {"category": "one of Allowed part categories", "titleAr": "Arabic part name", "titleEn": "English part name", "whyAr": "short Arabic reason", "whyEn": "short English reason", "searchAr": "Arabic search term", "searchEn": "English search term"}\n'
        "  ]\n"
        "}\n"
        "Return 2 to 4 likely causes.\n"
        f"USER QUERY: {q}"
    )

    resp = get_bedrock().converse(
        modelId=BEDROCK_MODEL_ID,
        messages=[{"role": "user", "content": [{"text": prompt}]}],
        inferenceConfig={"maxTokens": 550, "temperature": 0.0},
    )
    raw = resp["output"]["message"]["content"][0]["text"].strip()
    m = re.search(r"\{.*\}", raw, re.S)
    if not m:
        raise HTTPException(status_code=502, detail="Invalid model JSON")
    parsed = json.loads(m.group(0))

    # Strict category whitelist enforcement
    valid_causes = []
    for c in (parsed.get("causes") or [])[:4]:
        if isinstance(c, dict) and c.get("category") in ALLOWED_CATEGORIES:
            valid_causes.append({
                "category": c["category"],
                "titleAr": str(c.get("titleAr") or c["category"])[:80],
                "titleEn": str(c.get("titleEn") or c["category"])[:80],
                "whyAr": str(c.get("whyAr") or "")[:180],
                "whyEn": str(c.get("whyEn") or "")[:180],
                "searchAr": str(c.get("searchAr") or c.get("titleAr") or "")[:80],
                "searchEn": str(c.get("searchEn") or c.get("titleEn") or "")[:80],
            })
    parsed["causes"] = valid_causes
    r.set(cache_key, json.dumps(parsed, ensure_ascii=False), ex=86400)  # 24h TTL
    return {"cached": False, "result": parsed}


@app.post("/extract-tip")
def extract_community_tip(payload: ExtractTipPayload, x_carzbot_key: Optional[str] = Header(default=None)):
    """Compliant Mechanic/Owner tip intake: scrubs PII, structures via Bedrock Nova Lite, lands safely in carzbot_v2.llm_extractions (pending review)."""
    _check_auth(x_carzbot_key)
    safe_vehicle = scrub_pii(payload.vehicle)
    safe_part = scrub_pii(payload.part_name)
    safe_note = scrub_pii(payload.note)
    snippet = f"Vehicle: {safe_vehicle} | Part: {safe_part} | Role: {payload.contributor_role} | Note: {safe_note}"
    raw_hash = hashlib.sha256(snippet.encode("utf-8")).hexdigest()

    prompt = (
        f"{EGYPTIAN_SLANG_GLOSSARY}\n"
        f"Allowed categories: {', '.join(ALLOWED_CATEGORIES)}\n"
        "Extract structured automotive replacement data from this Egyptian mechanic/owner submission.\n"
        "Strip any remaining personal names, phone numbers, or plate numbers.\n"
        "Return ONLY compact valid JSON with keys:\n"
        "{target_vehicle, part_category, replacement_brand, replacement_model, part_number, "
        "safety_sensitive (bool), confidence (0.0-1.0), summary_ar, needs_mechanic_check (bool)}.\n"
        f"SUBMISSION: {snippet}"
    )

    resp = get_bedrock().converse(
        modelId=BEDROCK_MODEL_ID,
        messages=[{"role": "user", "content": [{"text": prompt}]}],
        inferenceConfig={"maxTokens": 300, "temperature": 0.0},
    )
    raw = resp["output"]["message"]["content"][0]["text"].strip()
    m = re.search(r"\{.*\}", raw, re.S)
    extracted = json.loads(m.group(0)) if m else {"summary_ar": safe_note[:160]}
    cat = str(extracted.get("part_category") or "")
    safety = bool(extracted.get("safety_sensitive")) or (cat in SAFETY_CATEGORIES)
    conf = max(0.0, min(1.0, float(extracted.get("confidence", 0.75))))

    db_url = os.environ.get("DATABASE_URL", "")
    if not db_url:
        raise HTTPException(status_code=503, detail="Database not configured")

    with psycopg.connect(db_url) as conn:
        row = conn.execute(
            """
            INSERT INTO carzbot_v2.llm_extractions
              (source_name, source_ref, raw_text_hash, raw_snippet, extracted_json,
               model_id, confidence_score, safety_sensitive, status)
            VALUES (%s, %s, %s, %s, %s::jsonb, %s, %s, %s, 'pending')
            ON CONFLICT (raw_text_hash) DO UPDATE SET raw_snippet = EXCLUDED.raw_snippet
            RETURNING id
            """,
            (
                f"in_app_{payload.contributor_role}",
                safe_vehicle[:80],
                raw_hash,
                snippet[:1000],
                json.dumps(extracted, ensure_ascii=False),
                BEDROCK_MODEL_ID,
                conf,
                safety,
            ),
        ).fetchone()
        conn.commit()
    return {"ok": True, "extraction_id": int(row[0]), "safety_sensitive": safety, "summary_ar": extracted.get("summary_ar", "")}


@app.post("/sync-typesense")
def trigger_typesense_sync(x_carzbot_key: Optional[str] = Header(default=None)):
    """Trigger an immediate on-demand Prefect 3 run of carzbot-bronze-to-silver-sync (swaps Typesense in ~15s)."""
    _check_auth(x_carzbot_key)
    lock_key = "carzbot:sync:cooldown"
    if r.get(lock_key):
        return {"ok": True, "status": "already_running", "message": "Sync already triggered within the last 30 seconds"}

    try:
        dep_resp = httpx.get(
            f"{PREFECT_API_URL}/deployments/name/carzbot-bronze-to-silver-sync/nightly-egypt-sync",
            timeout=8,
        )
        dep_resp.raise_for_status()
        dep_id = dep_resp.json()["id"]

        run_resp = httpx.post(
            f"{PREFECT_API_URL}/deployments/{dep_id}/create_flow_run",
            json={"name": "admin-ondemand-sync", "tags": ["admin-triggered"]},
            timeout=8,
        )
        run_resp.raise_for_status()
        run_data = run_resp.json()
        r.set(lock_key, run_data.get("id", "1"), ex=30)
        return {
            "ok": True,
            "status": "scheduled",
            "flow_run_id": run_data.get("id"),
            "flow_run_name": run_data.get("name"),
        }
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Prefect trigger failed: {exc}")


@app.post("/trigger-agent")
def trigger_named_agent(payload: TriggerAgentPayload, x_carzbot_key: Optional[str] = Header(default=None)):
    """Trigger any of the 4 whitelisted Prefect 3 Oracle agents on-demand from CarzBot Admin."""
    _check_auth(x_carzbot_key)
    dep_path = ALLOWED_AGENT_DEPLOYMENTS.get(payload.agent)
    if not dep_path:
        raise HTTPException(status_code=400, detail="Unknown agent name")

    lock_key = f"carzbot:agent:cooldown:{payload.agent}"
    if r.get(lock_key):
        return {"ok": True, "status": "already_running", "agent": payload.agent}

    try:
        dep_resp = httpx.get(f"{PREFECT_API_URL}/deployments/name/{dep_path}", timeout=8)
        dep_resp.raise_for_status()
        dep_id = dep_resp.json()["id"]

        run_resp = httpx.post(
            f"{PREFECT_API_URL}/deployments/{dep_id}/create_flow_run",
            json={
                "name": f"admin-{payload.agent}",
                "tags": ["admin-triggered", payload.agent],
                "parameters": {"trigger_kind": "admin_ui"},
            },
            timeout=8,
        )
        run_resp.raise_for_status()
        run_data = run_resp.json()
        r.set(lock_key, run_data.get("id", "1"), ex=25)
        return {
            "ok": True,
            "status": "scheduled",
            "agent": payload.agent,
            "flow_run_id": run_data.get("id"),
            "flow_run_name": run_data.get("name"),
        }
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Prefect trigger failed: {exc}")


@app.post("/inbox-upload")
def upload_to_s3_inbox(payload: InboxUploadPayload, x_carzbot_key: Optional[str] = Header(default=None)):
    """Drops an Admin-uploaded WhatsApp chat, mechanic note, or CSV cleanly into S3 Bronze inbox/ and runs Agent 3."""
    _check_auth(x_carzbot_key)
    bucket = os.environ.get("S3_BRONZE_BUCKET", "")
    if not bucket:
        raise HTTPException(status_code=503, detail="S3 Bronze bucket not configured")

    safe_name = re.sub(r"[^a-zA-Z0-9._-]+", "_", payload.filename.strip())[:70]
    if not any(safe_name.lower().endswith(ext) for ext in (".txt", ".md", ".csv", ".json")):
        safe_name = f"{safe_name}.txt"
    ts = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%SZ")
    s3_key = f"inbox/{ts}_{safe_name}"

    s3 = boto3.client("s3", region_name=AWS_REGION)
    s3.put_object(
        Bucket=bucket,
        Key=s3_key,
        Body=payload.content.encode("utf-8"),
        ContentType="text/plain; charset=utf-8",
    )

    triggered = None
    if payload.trigger_now:
        try:
            dep_resp = httpx.get(
                f"{PREFECT_API_URL}/deployments/name/{ALLOWED_AGENT_DEPLOYMENTS['inbox-ai-extractor']}",
                timeout=8,
            )
            dep_resp.raise_for_status()
            dep_id = dep_resp.json()["id"]
            run_resp = httpx.post(
                f"{PREFECT_API_URL}/deployments/{dep_id}/create_flow_run",
                json={
                    "name": f"inbox-upload-{ts}",
                    "tags": ["admin-inbox-upload"],
                    "parameters": {"trigger_kind": "admin_ui"},
                },
                timeout=8,
            )
            run_resp.raise_for_status()
            triggered = run_resp.json().get("id")
        except Exception:
            triggered = None

    return {"ok": True, "s3_key": s3_key, "flow_run_id": triggered}


@app.post("/telegram-webhook")
def telegram_community_webhook(
    update: dict[str, Any],
    x_telegram_bot_api_secret_token: Optional[str] = Header(default=None),
):
    """
    Official Telegram Bot API intake webhook (100% compliant, $0, zero ban risk).
    When TELEGRAM_WEBHOOK_SECRET is configured on Oracle VPS, Egyptian mechanics & car-club admins
    can forward WhatsApp/Facebook replacement tips directly to your official CarzBot Telegram Bot ->
    PII scrubbed -> Bedrock Nova Lite structured -> staged safely in carzbot_v2.llm_extractions!
    """
    expected = os.environ.get("TELEGRAM_WEBHOOK_SECRET", "").strip()
    if not expected or x_telegram_bot_api_secret_token != expected:
        raise HTTPException(status_code=401, detail="Telegram webhook not enabled or unauthorized")

    msg = update.get("message") or update.get("channel_post") or {}
    text = str(msg.get("text") or msg.get("caption") or "").strip()
    if len(text) < 12:
        return {"ok": True, "ignored": True}

    safe_text = scrub_pii(text)[:1000]
    raw_hash = hashlib.sha256(safe_text.encode("utf-8")).hexdigest()
    prompt = (
        f"{EGYPTIAN_SLANG_GLOSSARY}\n"
        f"Allowed categories: {', '.join(ALLOWED_CATEGORIES)}\n"
        "Extract structured automotive replacement data from this forwarded Egyptian car-club message.\n"
        "NEVER invent part numbers. Return ONLY compact valid JSON with keys:\n"
        "{is_part_replacement (bool), target_vehicle, part_category, replacement_brand, replacement_model, "
        "part_number, safety_sensitive (bool), confidence (0.0-1.0), summary_ar, needs_mechanic_check (bool)}.\n"
        f"MESSAGE: {safe_text}"
    )
    resp = get_bedrock().converse(
        modelId=BEDROCK_MODEL_ID,
        messages=[{"role": "user", "content": [{"text": prompt}]}],
        inferenceConfig={"maxTokens": 300, "temperature": 0.0},
    )
    raw = resp["output"]["message"]["content"][0]["text"].strip()
    m = re.search(r"\{.*\}", raw, re.S)
    extracted = json.loads(m.group(0)) if m else {"summary_ar": safe_text[:160]}
    if isinstance(extracted, dict) and extracted.get("is_part_replacement") is False:
        return {"ok": True, "skipped": True}

    cat = str(extracted.get("part_category") or "")
    safety = bool(extracted.get("safety_sensitive")) or (cat in SAFETY_CATEGORIES)
    conf = max(0.0, min(1.0, float(extracted.get("confidence", 0.7))))
    chat_title = str((msg.get("chat") or {}).get("title") or "telegram_community")[:80]

    db_url = os.environ.get("DATABASE_URL", "")
    if db_url:
        with psycopg.connect(db_url) as conn:
            conn.execute(
                """
                INSERT INTO carzbot_v2.llm_extractions
                  (source_name, source_ref, raw_text_hash, raw_snippet, extracted_json,
                   model_id, confidence_score, safety_sensitive, status)
                VALUES ('telegram_egypt_club', %s, %s, %s, %s::jsonb, %s, %s, %s, 'pending')
                ON CONFLICT (raw_text_hash) DO NOTHING
                """,
                (chat_title, raw_hash, safe_text, json.dumps(extracted, ensure_ascii=False), BEDROCK_MODEL_ID, conf, safety),
            )
            conn.commit()
    return {"ok": True, "staged": True}
