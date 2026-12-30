"""
Audits ALL active VGV factory catalog rows in Neon `carzbot_v2.part_groups` for shifted/mistranslated Arabic
titles (e.g. 'Water pump belt' -> 'مسمار سداسي', left/right swaps, 'بوزيه' typos, 'شنطة' for bumper, 'طاحونة' for flywheel),
re-translates them cleanly 1:1 keyed by exact part ID via AWS Bedrock Nova Lite (temperature=0.0),
updates Neon (staging first or prod), and cleans `s3://<S3_BRONZE_BUCKET>/silver/arabic_translations.json`.
"""
import json
import os
import re
import sys

import boto3
import psycopg

ARABIC_RE = re.compile(r"[\u0600-\u06FF]")
CYRILLIC_RE = re.compile(r"[\u0400-\u04FF]")

# High-precision semantic consistency rules: if English matches first regex, Arabic MUST match second regex
SEMANTIC_CHECKS = [
    (re.compile(r"\b(?:seat)\b(?!\s*belt)", re.I), re.compile(r"مقعد|كرسي|كنب|قاعدة")),
    (re.compile(r"\bseat\s*belt\b", re.I), re.compile(r"حزام.*أمان|أمان")),
    (re.compile(r"\bairbag\b", re.I), re.compile(r"وساد[ةه]|إيرباج|ايرباج|هوائي")),
    (re.compile(r"\bbumper\b", re.I), re.compile(r"إكصدام|اكصدام|صدام|مصد")),
    (re.compile(r"\bflywheel\b", re.I), re.compile(r"فولام|حداف|دولاب\s*الموازنة|فلاي\s*ويل")),
    (re.compile(r"\bspark\s*plug\b", re.I), re.compile(r"بوجيه|شمع[ةه]\s*إشعال")),
    (re.compile(r"\bwater\s*pump\b", re.I), re.compile(r"طرمب[ةه]|مضخ[ةه].*(?:مي|ماء)")),
    (re.compile(r"\bbelt\b", re.I), re.compile(r"سير|حزام")),
    (re.compile(r"\boxygen\s*sensor\b", re.I), re.compile(r"حساس.*(?:أكسجين|اكسجين|شكمان)")),
    (re.compile(r"\bcoolant\s*temperature\s*sensor\b", re.I), re.compile(r"حساس.*(?:حرار|تبريد|مي)")),
    (re.compile(r"\bturbocharger\b", re.I), re.compile(r"تيربو|شاحن")),
    (re.compile(r"\bmudguard\b", re.I), re.compile(r"كارتير|رفرف|دلاي[ةه]|واقي\s*طين|بطان[ةه]")),
    (re.compile(r"\bshock\s*absorber\b", re.I), re.compile(r"مساعد|ممتص")),
    (re.compile(r"\bheadlamp|headlight\b", re.I), re.compile(r"فانوس|مصباح|كشاف")),
    (re.compile(r"\bsteering\b", re.I), re.compile(r"دركسيون|دريكسيون|توجيه|مقود")),
    (re.compile(r"\bbrake\b", re.I), re.compile(r"فرامل|فرمل|مكابح|تيل|طنبور")),
    (re.compile(r"\bfilter\b", re.I), re.compile(r"فلتر|مصفا")),
    (re.compile(r"\bsensor\b", re.I), re.compile(r"حساس|مستشعر")),
    (re.compile(r"\bradiator\b", re.I), re.compile(r"ردياتير|رادياتير|مشع")),
    (re.compile(r"\bleft\b", re.I), re.compile(r"شمال|يسار|أيسر|اليسار|الشمال")),
    (re.compile(r"\bright\b", re.I), re.compile(r"يمين|أيمن|اليمين")),
]

BAD_ARABIC_RE = re.compile(r"(?:بوزيه|طاحونة|الهواء الجانبي للراكب|الهواء الشمالي|الهواء اليميني|غطاء صد خلفي|مجموعة دواسة المحرك|شنطة خلفية علوي)")


def needs_fix(en: str, ar: str) -> bool:
    if not en:
        return False
    if CYRILLIC_RE.search(ar) or not ARABIC_RE.search(ar):
        return True
    if BAD_ARABIC_RE.search(ar):
        return True
    # Catch obvious left/right swap
    if re.search(r"\bleft\b", en, re.I) and not re.search(r"\bright\b", en, re.I):
        if re.search(r"يمين|أيمن", ar) and not re.search(r"شمال|يسار|أيسر", ar):
            return True
    if re.search(r"\bright\b", en, re.I) and not re.search(r"\bleft\b", en, re.I):
        if re.search(r"شمال|يسار|أيسر", ar) and not re.search(r"يمين|أيمن", ar):
            return True
    for en_rx, ar_rx in SEMANTIC_CHECKS:
        if en_rx.search(en) and not ar_rx.search(ar):
            return True
    return False


def main():
    db_url = os.environ["DATABASE_URL"].strip()
    update_s3 = os.environ.get("UPDATE_S3_CACHE", "0") == "1"
    region = os.environ.get("AWS_REGION", "us-east-1")
    model_id = os.environ.get("BEDROCK_MODEL_ID", "amazon.nova-lite-v1:0")
    bedrock = boto3.client("bedrock-runtime", region_name=region)

    with psycopg.connect(db_url) as conn:
        rows = conn.execute(
            """
            SELECT id, name_en, name_ar
            FROM carzbot_v2.part_groups
            WHERE active = TRUE AND family_slug = 'vgv' AND source_kind = 'vgv_factory'
            ORDER BY id
            """
        ).fetchall()

    to_fix = [(pid, en, ar) for pid, en, ar in rows if needs_fix(en or "", ar or "")]
    print(f"Scanned {len(rows)} active VGV factory rows -> {len(to_fix)} require clean 1:1 re-translation")
    if not to_fix:
        return

    fixed_map: dict[str, str] = {}
    en_to_ar_clean: dict[str, str] = {}

    batch_size = 30
    for i in range(0, len(to_fix), batch_size):
        batch = to_fix[i : i + batch_size]
        payload = {pid: en for pid, en, _ in batch}
        prompt = (
            "Translate each automotive spare-part English name into accurate, natural Egyptian Arabic mechanic terminology.\n"
            "STRICT RULES:\n"
            "- Bumper = إكصدام (NEVER شنطة)\n"
            "- Flywheel = فولام / حدافة المحرك (NEVER طاحونة or دواسة)\n"
            "- Spark plug = بوجيه إشعال (NEVER بوزيه)\n"
            "- Airbag = وسادة هوائية (إيرباج) (NEVER الهواء الشمالي)\n"
            "- Shock absorber dust cover = كاوتشة / غطاء تراب مساعد (NEVER غطاء صد)\n"
            "- Left = شمال (يسار), Right = يمين — NEVER swap Left and Right!\n"
            "- Return ONLY a valid JSON object with the EXACT same keys (part IDs) mapped to the Arabic translation WITHOUT part numbers.\n"
            f"INPUT JSON:\n{json.dumps(payload, ensure_ascii=False)}"
        )
        resp = bedrock.converse(
            modelId=model_id,
            messages=[{"role": "user", "content": [{"text": prompt}]}],
            inferenceConfig={"maxTokens": 1800, "temperature": 0.0},
        )
        raw = resp["output"]["message"]["content"][0]["text"].strip()
        m = re.search(r"\{.*\}", raw, re.S)
        if not m:
            continue
        translated = json.loads(m.group(0))
        for pid, en, _ in batch:
            ar_clean = str(translated.get(pid) or "").strip()
            if ar_clean and ARABIC_RE.search(ar_clean) and not CYRILLIC_RE.search(ar_clean):
                pn = pid.replace("vgv:catalog-", "")
                fixed_map[pid] = f"{ar_clean} ({pn})"
                en_to_ar_clean[en.strip().lower()] = ar_clean

    with psycopg.connect(db_url) as conn:
        for pid, new_ar in fixed_map.items():
            conn.execute(
                "UPDATE carzbot_v2.part_groups SET name_ar = %s, updated_at = now() WHERE id = %s",
                (new_ar[:180], pid),
            )
        conn.commit()
    print(f"Updated {len(fixed_map)} VGV Arabic titles in Neon.")

    if update_s3 and en_to_ar_clean:
        bucket = os.environ["S3_BRONZE_BUCKET"]
        s3 = boto3.client("s3", region_name=region)
        key = "silver/arabic_translations.json"
        cache = {}
        try:
            cache = json.loads(s3.get_object(Bucket=bucket, Key=key)["Body"].read().decode("utf-8"))
        except Exception:
            cache = {}
        cache.update(en_to_ar_clean)
        s3.put_object(
            Bucket=bucket,
            Key=key,
            Body=json.dumps(cache, ensure_ascii=False, indent=2).encode("utf-8"),
            ContentType="application/json",
        )
        print(f"Updated s3://{bucket}/{key} with {len(en_to_ar_clean)} repaired keys (total={len(cache)}).")


if __name__ == "__main__":
    main()
