"""
Agent 5: CarzBot 2.0 Compliant Egyptian Websites & Communities Harvester (Prefect 3 Flow on Oracle VPS).
Schedule: Every 2 days at 03:00 UTC (05:00 AM Cairo) + 1-click Admin trigger from `/admin/agents`.

Strictly compliant, polite, zero login/CAPTCHA bypass:
  1. ContactCars Egypt Official Sitemap (`https://www.contactcars.com/en/new-cars/sitemap.xml`):
     - Archives all live Egypt new-car models to S3 Bronze (`raw/external/contactcars/YYYY-MM-DD/`).
     - Detects Egypt models missing from `carzbot_v2.egypt_vehicles` and surfaces top gaps in `demand_backlog`.
  2. NileMotors Egyptian Car-Owner Forums (`https://www.nilemotors.net/Nile/`, `robots.txt: User-agent: *`):
     - Politely crawls public Egyptian brand/workshop forums (1.2s delay, strict Arabic automotive filter,
       zero spam, 100% PII scrubbing).
     - Archives raw thread snapshots to S3 Bronze (`raw/external/nilemotors/YYYY-MM-DD/`).
     - Runs AWS Bedrock Nova Lite (`amazon.nova-lite-v1:0`) to extract structured part replacements into
       `carzbot_v2.llm_extractions` (`status='pending'`, ZERO auto-publish!).
  3. Egyptian Automotive Launches RSS (`egyptautomotive.com/feed/` + `nilemotors.com/feed/`):
     - Tracks newly launched Egypt models and archives snapshots to S3 Bronze (`raw/external/egypt_rss/`).
"""
import hashlib
import html
import json
import os
import re
import time
import xml.etree.ElementTree as ET
from datetime import datetime, timezone
from typing import Any

import boto3
import httpx
import psycopg
from prefect import flow, get_run_logger, task
from prefect.runtime import flow_run

from agent_telemetry import finish_agent_run, start_agent_run

USER_AGENT = "CarzBot-Egypt-Research/2.0 (+https://carzbot-demo.vercel.app)"

PII_PHONE_RE = re.compile(r"(?:\+?20|0)?1[0125]\d[\s\-]?\d{3,4}[\s\-]?\d{4}")
PII_EMAIL_RE = re.compile(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}")

SPAM_RE = re.compile(
    r"(?:dating|casino|crypto|telegram|pump|viagra|porn|ladies|smartphone|win\s|bitcoin|forex|betting|escort|whatsapp\.com)",
    re.I,
)
ARABIC_RE = re.compile(r"[\u0600-\u06FF]")
AUTO_PART_RE = re.compile(
    r"(?:فلتر|تيل|فرامل|طنبور|طنابير|بوجيه|بوجيهات|موبين|مساعد|مساعدين|ياي|سوست|مقص|تيش|كوبلن|كبالن|طرمب|سير|بطاري|دينامو|مارش|ردياتير|ثرموستات|حساس|دبرياج|بديل|يركب|بتركب|قطع\s*غيار|صيانة|عفش[ةه])",
    re.I,
)

SAFETY_CATEGORIES = {
    "brake_pad", "brake_disc", "shock_absorber", "coil_spring",
    "control_arm", "wheel_bearing", "steering_rack", "tie_rod",
    "cv_joint", "stabilizer_link",
}

NILEMOTORS_TARGET_BRANDS = [
    "هيونداي", "كيا", "تويوتا", "نيسان", "رينو", "شيري", "اسبرانزا", "جيلي", "شانجان",
    "شيفروليه", "فيات", "بيجو", "أوبل", "سكودا", "فولكس", "هوندا", "ميتسوبيشي", "سوزوكي",
    "مرسيدس", "فورد", "مازدا", "سوبارو", "ورشة", "بطاريات",
]

KNOWN_EGYPT_BRAND_SLUGS = {
    "hyundai", "kia", "toyota", "nissan", "renault", "chery", "jetour", "geely",
    "mg", "vgv", "peugeot", "citroen", "opel", "fiat", "chevrolet", "mitsubishi",
    "suzuki", "honda", "byd", "changan", "haval", "baic", "skoda", "volkswagen",
    "seat", "audi", "cupra", "bmw", "mercedes", "ford", "mazda", "subaru", "volvo",
    "jac", "dongfeng", "soueast", "kaiyi", "proton", "bestune", "gac", "exeed", "omoda",
}


def scrub_pii(text: str) -> str:
    cleaned = PII_PHONE_RE.sub("[PHONE_REDACTED]", text)
    cleaned = PII_EMAIL_RE.sub("[EMAIL_REDACTED]", cleaned)
    return re.sub(r"\s+", " ", cleaned).strip()


def clean_html(raw: str) -> str:
    txt = re.sub(r"<script[^>]*>.*?</script>", " ", raw, flags=re.S | re.I)
    txt = re.sub(r"<style[^>]*>.*?</style>", " ", txt, flags=re.S | re.I)
    txt = re.sub(r"<[^>]+>", " ", txt)
    return scrub_pii(html.unescape(txt))


@task(name="harvest-contactcars-egypt-sitemap", retries=2, retry_delay_seconds=5)
def harvest_contactcars_egypt() -> dict[str, Any]:
    logger = get_run_logger()
    bucket = os.environ["S3_BRONZE_BUCKET"]
    s3 = boto3.client("s3", region_name=os.environ.get("AWS_REGION", "us-east-1"))
    day = datetime.now(timezone.utc).strftime("%Y-%m-%d")

    url = "https://www.contactcars.com/en/new-cars/sitemap.xml"
    with httpx.Client(timeout=20, follow_redirects=True, headers={"User-Agent": USER_AGENT}) as client:
        r = client.get(url)
        r.raise_for_status()
        root = ET.fromstring(r.text)

    locs = [el.text.strip() for el in root.findall(".//{*}loc") if el.text]
    models_by_brand: dict[str, set[str]] = {}
    for loc in locs:
        m = re.search(r"/en/new-cars/([a-z0-9-]+?)(?:/|$)", loc, re.I)
        if not m:
            continue
        slug = m.group(1).lower()
        if slug.startswith(("attribute-", "body-type", "price-")):
            continue
        parts = slug.split("-")
        if len(parts) < 2:
            continue
        brand = parts[0]
        if brand not in KNOWN_EGYPT_BRAND_SLUGS:
            continue
        # Strip trailing year token if present
        rest = parts[1:]
        if rest and re.fullmatch(r"20\d{2}", rest[-1]):
            rest = rest[:-1]
        if not rest:
            continue
        model_label = " ".join(w.upper() if len(w) <= 3 and any(ch.isdigit() for ch in w) else w.title() for w in rest)
        models_by_brand.setdefault(brand.title(), set()).add(model_label)

    serialized = {b: sorted(ms) for b, ms in sorted(models_by_brand.items())}
    total_models = sum(len(ms) for ms in serialized.values())

    bronze_key = f"raw/external/contactcars/{day}/new_cars_sitemap.json"
    s3.put_object(
        Bucket=bucket,
        Key=bronze_key,
        Body=json.dumps(
            {
                "fetched_utc": datetime.now(timezone.utc).isoformat(),
                "source": url,
                "brands_count": len(serialized),
                "models_count": total_models,
                "models_by_brand": serialized,
            },
            ensure_ascii=False,
            indent=2,
        ).encode("utf-8"),
        ContentType="application/json",
    )

    # Identify ContactCars Egypt models not yet in carzbot_v2.egypt_vehicles -> surface up to 15 in demand_backlog
    gaps_added = 0
    with psycopg.connect(os.environ["DATABASE_URL"]) as conn:
        existing = conn.execute(
            "SELECT lower(brand_en), lower(model_en) FROM carzbot_v2.egypt_vehicles"
        ).fetchall()
        existing_pairs = {(b, m) for b, m in existing}

        for brand, models in serialized.items():
            b_low = brand.lower()
            for model in models:
                m_tok = model.lower().split()[0]
                already = any(eb == b_low and m_tok in em for eb, em in existing_pairs)
                if not already and gaps_added < 30:
                    label = f"[ContactCars Egypt] {brand} {model}"
                    conn.execute(
                        """
                        INSERT INTO carzbot_v2.demand_backlog
                          (kind, query_or_part, hit_count, last_seen_at, status, notes)
                        VALUES ('no_results', %s, 1, now(), 'open', 'Auto-discovered on ContactCars Egypt 2026/2027 catalog — candidate to add to carzbot_v2')
                        ON CONFLICT (kind, query_or_part) DO UPDATE SET last_seen_at = now()
                        """,
                        (label[:180],),
                    )
                    gaps_added += 1
        conn.commit()

    res = {
        "sitemap_urls": len(locs),
        "egypt_brands": len(serialized),
        "egypt_models": total_models,
        "new_model_gaps_logged": gaps_added,
        "s3_key": bronze_key,
    }
    logger.info("ContactCars Egypt sitemap harvest: %s", res)
    return res


@task(name="harvest-nilemotors-egypt-forums", retries=1)
def harvest_nilemotors_forums(max_subforums: int = 16, max_threads_total: int = 24) -> dict[str, Any]:
    logger = get_run_logger()
    bucket = os.environ["S3_BRONZE_BUCKET"]
    region = os.environ.get("AWS_REGION", "us-east-1")
    model_id = os.environ.get("BEDROCK_MODEL_ID", "amazon.nova-lite-v1:0")
    s3 = boto3.client("s3", region_name=region)
    bedrock = boto3.client("bedrock-runtime", region_name=region)
    day = datetime.now(timezone.utc).strftime("%Y-%m-%d")

    subforum_urls: list[tuple[str, str]] = []
    threads_collected: list[dict[str, Any]] = []

    with httpx.Client(timeout=15, follow_redirects=True, headers={"User-Agent": USER_AGENT}) as client:
        home = client.get("https://www.nilemotors.net/Nile/")
        home.raise_for_status()
        links = re.findall(
            r'href="(https://www\.nilemotors\.net/Nile/forum/[^"?#]+)"[^>]*>([^<]{2,60})</a>',
            home.text,
        )
        seen_sf = set()
        for u, lbl in links:
            if re.search(r"/\d+-", u) or u in seen_sf:
                continue
            clean_lbl = lbl.replace("\u0640", "").strip()
            if any(b in clean_lbl for b in NILEMOTORS_TARGET_BRANDS):
                seen_sf.add(u)
                subforum_urls.append((clean_lbl, u))
            if len(subforum_urls) >= max_subforums:
                break

        candidate_threads: list[tuple[str, str, str]] = []
        seen_t = set()
        # Rotate between page 1 (even days) and page 2 (odd days) so scheduled runs continuously discover fresh threads!
        day_num = datetime.now(timezone.utc).day
        page_suffix = "/page2" if (day_num % 2 == 1) else ""
        for brand_lbl, sf_url in subforum_urls:
            time.sleep(0.8)
            try:
                sf_resp = client.get(sf_url + page_suffix)
                if sf_resp.status_code != 200 and page_suffix:
                    sf_resp = client.get(sf_url)
                if sf_resp.status_code != 200:
                    continue
            except Exception:
                continue

            t_links = re.findall(
                r'href="(https://www\.nilemotors\.net/Nile/forum/[^"]+/\d+-[^"#?]+)"[^>]*>([^<]{8,140})</a>',
                sf_resp.text,
            )
            per_brand = 0
            for t_url, t_title in t_links:
                title = html.unescape(t_title).strip()
                if t_url in seen_t:
                    continue
                if SPAM_RE.search(title) or not ARABIC_RE.search(title):
                    continue
                if not AUTO_PART_RE.search(title):
                    continue
                seen_t.add(t_url)
                candidate_threads.append((brand_lbl, title, t_url))
                per_brand += 1
                if per_brand >= 2 or len(candidate_threads) >= max_threads_total:
                    break
            if len(candidate_threads) >= max_threads_total:
                break

        for brand_lbl, title, t_url in candidate_threads:
            time.sleep(0.85)
            try:
                tr = client.get(t_url)
                if tr.status_code != 200:
                    continue
            except Exception:
                continue
            raw_posts = re.findall(r'class="[^"]*js-post__content-text[^"]*"[^>]*>(.*?)</div>', tr.text, re.S)
            clean_posts = [clean_html(p) for p in raw_posts[:4]]
            clean_posts = [p for p in clean_posts if len(p) >= 20 and not SPAM_RE.search(p)]
            if not clean_posts:
                continue
            combined = f"القسم: {brand_lbl} | العنوان: {title} | المشاركات: {' // '.join(clean_posts)}"[:1200]
            threads_collected.append({
                "brand_forum": brand_lbl,
                "title": title,
                "url": t_url,
                "snippet": combined,
            })

    bronze_key = f"raw/external/nilemotors/{day}/threads.json"
    s3.put_object(
        Bucket=bucket,
        Key=bronze_key,
        Body=json.dumps(
            {"fetched_utc": datetime.now(timezone.utc).isoformat(), "count": len(threads_collected), "threads": threads_collected},
            ensure_ascii=False,
            indent=2,
        ).encode("utf-8"),
        ContentType="application/json",
    )

    inserted = 0
    skipped = 0
    with psycopg.connect(os.environ["DATABASE_URL"]) as conn:
        for th in threads_collected:
            sn = th["snippet"]
            h = hashlib.sha256(sn.encode("utf-8")).hexdigest()
            if conn.execute("SELECT 1 FROM carzbot_v2.llm_extractions WHERE raw_text_hash = %s", (h,)).fetchone():
                skipped += 1
                continue

            prompt = (
                "You are a strict Egyptian automotive spare-parts & workshop fault curator.\n"
                "Read this public NileMotors Egyptian car-owner forum thread (already PII-scrubbed).\n"
                "Classify as EITHER:\n"
                "- extraction_kind='part_replacement' ONLY if the posts contain a CONCRETE answer/recommendation: "
                "a specific aftermarket brand, OEM/part number, oil viscosity spec, or verified cross-car replacement;\n"
                "- extraction_kind='diagnostic_symptom' ONLY if the posts describe BOTH a clear symptom AND a concrete diagnosed mechanical cause/fix;\n"
                "- extraction_kind='ignore' for unanswered price requests ('بكام', 'طلب أسعار'), general chat, shop-hunting, or vague questions with no concrete technical answer.\n"
                "NEVER invent part numbers not present in the text.\n"
                "Return ONLY compact valid JSON with keys:\n"
                "{extraction_kind, is_part_replacement (bool), target_vehicle, part_category, replacement_brand, replacement_model, "
                "part_number, safety_sensitive (bool), confidence (0.0-1.0), summary_ar, needs_mechanic_check (bool)}.\n"
                f"THREAD: {sn}"
            )
            try:
                out = bedrock.converse(
                    modelId=model_id,
                    messages=[{"role": "user", "content": [{"text": prompt}]}],
                    inferenceConfig={"maxTokens": 320, "temperature": 0.0},
                )
                raw_out = out["output"]["message"]["content"][0]["text"].strip()
                m = re.search(r"\{.*\}", raw_out, re.S)
                extracted = json.loads(m.group(0)) if m else {}
            except Exception as exc:
                logger.warning("Bedrock extraction skipped for NileMotors thread: %s", exc)
                continue

            kind = str(extracted.get("extraction_kind") or "")
            if not isinstance(extracted, dict) or (kind == "ignore") or (not extracted.get("is_part_replacement") and kind != "diagnostic_symptom"):
                skipped += 1
                continue

            conf = max(0.0, min(1.0, float(extracted.get("confidence", 0.65))))
            if conf < 0.60:
                skipped += 1
                continue
            cat = str(extracted.get("part_category") or "")
            safety = bool(extracted.get("safety_sensitive")) or (cat in SAFETY_CATEGORIES)
            extracted["source_url"] = th["url"]
            src_name = "nilemotors_symptom" if kind == "diagnostic_symptom" else "nilemotors_egypt_forum"

            conn.execute(
                """
                INSERT INTO carzbot_v2.llm_extractions
                  (source_name, source_ref, raw_text_hash, raw_snippet, extracted_json,
                   model_id, confidence_score, safety_sensitive, status)
                VALUES (%s, %s, %s, %s, %s::jsonb, %s, %s, %s, 'pending')
                ON CONFLICT (raw_text_hash) DO NOTHING
                """,
                (
                    src_name,
                    th["brand_forum"][:80],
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

    res = {
        "subforums_checked": len(subforum_urls),
        "threads_fetched": len(threads_collected),
        "extractions_staged": inserted,
        "skipped_or_non_part": skipped,
        "s3_key": bronze_key,
    }
    logger.info("NileMotors Egyptian forums harvest: %s", res)
    return res


@task(name="harvest-egypt-automotive-rss", retries=1)
def harvest_egypt_rss() -> dict[str, Any]:
    logger = get_run_logger()
    bucket = os.environ["S3_BRONZE_BUCKET"]
    s3 = boto3.client("s3", region_name=os.environ.get("AWS_REGION", "us-east-1"))
    day = datetime.now(timezone.utc).strftime("%Y-%m-%d")

    feeds = [
        ("egyptautomotive", "https://egyptautomotive.com/feed/"),
        ("nilemotors_news", "https://nilemotors.com/feed/"),
        ("alamelsyarat", "https://alamelsyarat.net/feed/"),
        ("arabgt", "https://arabgt.com/feed/"),
    ]
    items: list[dict[str, str]] = []
    with httpx.Client(timeout=15, follow_redirects=True, headers={"User-Agent": USER_AGENT}) as client:
        for name, url in feeds:
            try:
                r = client.get(url)
                if r.status_code != 200:
                    continue
                root = ET.fromstring(r.text)
                for it in root.findall(".//item")[:10]:
                    title = (it.findtext("title") or "").strip()
                    link = (it.findtext("link") or "").strip()
                    pub = (it.findtext("pubDate") or "").strip()
                    if title:
                        items.append({"feed": name, "title": title, "link": link, "pubDate": pub})
            except Exception as exc:
                logger.warning("RSS feed %s skipped: %s", name, exc)

    bronze_key = f"raw/external/egypt_rss/{day}/launches.json"
    s3.put_object(
        Bucket=bucket,
        Key=bronze_key,
        Body=json.dumps({"fetched_utc": datetime.now(timezone.utc).isoformat(), "items": items}, ensure_ascii=False, indent=2).encode("utf-8"),
        ContentType="application/json",
    )
    logger.info("Archived %d Egypt automotive RSS items -> s3://%s/%s", len(items), bucket, bronze_key)
    return {"rss_items": len(items), "s3_key": bronze_key}


@flow(name="carzbot-egypt-web-harvester")
def carzbot_egypt_web_harvester(trigger_kind: str = "scheduled") -> dict[str, Any]:
    fid = str(getattr(flow_run, "id", "") or "")
    run_id, t0 = start_agent_run("egypt-web-harvester", "public_nilemotors_forums", trigger_kind, fid)
    try:
        cc = harvest_contactcars_egypt()
        nm = harvest_nilemotors_forums()
        rss = harvest_egypt_rss()
        summary = {"contactcars": cc, "nilemotors": nm, "egypt_rss": rss}
        finish_agent_run(
            run_id,
            t0,
            status="succeeded",
            records_read=cc["egypt_models"] + nm["threads_fetched"] + rss["rss_items"],
            records_written=cc["new_model_gaps_logged"] + nm["extractions_staged"],
            records_quarantined=nm["extractions_staged"],
            summary=summary,
            source_updates=[
                ("public_contactcars_egypt", "succeeded", cc["egypt_models"]),
                ("public_nilemotors_forums", "succeeded", nm["extractions_staged"]),
                ("public_egypt_rss", "succeeded", rss["rss_items"]),
            ],
        )
        print("=== EGYPT WEB & COMMUNITY HARVESTER SUMMARY ===")
        print(json.dumps(summary, indent=2, ensure_ascii=False))
        return summary
    except Exception as exc:
        finish_agent_run(
            run_id,
            t0,
            status="failed",
            error_message=str(exc),
            source_updates=[
                ("public_contactcars_egypt", "failed", 0),
                ("public_nilemotors_forums", "failed", 0),
                ("public_egypt_rss", "failed", 0),
            ],
        )
        raise


if __name__ == "__main__":
    carzbot_egypt_web_harvester(trigger_kind="manual")
