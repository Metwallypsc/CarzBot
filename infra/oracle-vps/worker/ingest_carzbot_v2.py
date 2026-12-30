"""
CarzBot 2.0 Medallion Pipeline (Prefect 3 Flow running on Oracle VPS).
Flow: AWS S3 Bronze -> Egypt-Only Gatekeeper -> Neon Postgres (carzbot_v2) -> Typesense 27.1 (carzbot_parts_live)
      + AWS Bedrock (amazon.nova-lite-v1:0) Egyptian Automotive Slang Extractor -> carzbot_v2.llm_extractions.
Supports human curated_overrides (pin_top, suppress, edit_arabic) that survive every nightly run.
"""
import gzip
import hashlib
import json
import os
import re
import sqlite3
import time
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import boto3
import httpx
import psycopg
from prefect import flow, get_run_logger, task
from prefect.runtime import flow_run

from agent_telemetry import finish_agent_run, start_agent_run

CACHE_DIR = Path("/cache/bronze")
CACHE_DIR.mkdir(parents=True, exist_ok=True)

FAMILY_SLUGS = [
    "hyundai-kia",
    "chery-jetour",
    "geely",
    "toyota-lexus",
    "vag",
    "nissan-renault",
    "mg-saic",
    "vgv",
    "stellantis",
    "changan-gwm",
    "mitsubishi-suzuki",
    "honda",
    "chevrolet",
    "fiat",
]

# Top Egypt market vehicle popularity boost (0-100)
EGYPT_MODEL_POPULARITY: list[tuple[str, int]] = [
    ("elantra", 99), ("sunny", 99), ("corolla", 99), ("cerato", 98), ("tucson", 98),
    ("sportage", 98), ("accent", 97), ("verna", 96), ("arrizo 5", 96), ("tiggo 7", 96),
    ("tiggo 3", 95), ("tiggo 4", 94), ("tiggo 8", 94), ("mg 5", 96), ("mg zs", 96),
    ("mg hs", 94), ("mg 6", 93), ("rx5", 93), ("octavia", 96), ("passat", 92),
    ("golf", 92), ("tiguan", 92), ("jetta", 91), ("ibiza", 92), ("leon", 91),
    ("qashqai", 95), ("sentra", 94), ("juke", 90), ("logan", 94), ("sandero", 93),
    ("duster", 93), ("megane", 91), ("emgrand", 93), ("coolray", 94), ("gx3", 92),
    ("x70", 95), ("dashing", 95), ("u70 pro", 96), ("u75 plus", 96), ("u70", 94),
    ("vx7", 90), ("bolden", 88), ("yaris", 93), ("camry", 91), ("rav4", 90),
    ("fortuner", 92), ("hilux", 92), ("chr", 89), ("c-hr", 89), ("rio", 93),
    ("picanto", 93), ("ceed", 90), ("seltos", 91), ("xceed", 90), ("ix35", 95),
    ("i10", 93), ("i20", 91), ("i30", 91), ("creta", 92), ("bayon", 89),
    ("a3", 90), ("a4", 89), ("q3", 89), ("q5", 89), ("kodiaq", 92), ("karoq", 90),
    ("superb", 90), ("rapid", 90), ("fabia", 89), ("ateca", 89), ("arona", 89),
    ("tarraco", 88), ("formentor", 88), ("a516", 90), ("a113", 88), ("envy", 91),
    ("omoda", 90), ("exeed", 88), ("monjaro", 88), ("starray", 88), ("okavango", 88),
    # Stellantis Egypt (Peugeot / Citroën / Opel)
    ("301", 96), ("elysee", 95), ("c-elysee", 95), ("3008", 96), ("5008", 94),
    ("2008", 93), ("508", 92), ("408", 90), ("c5 aircross", 94), ("c4", 92),
    ("c3", 90), ("grandland", 92), ("crossland", 92), ("mokka", 90), ("corsa", 92), ("astra", 93),
    # BYD / Changan / Haval / BAIC
    ("f3", 97), ("l3", 94), ("song plus", 92), ("atto 3", 91), ("seal", 89),
    ("cs55", 93), ("cs35", 92), ("cs75", 91), ("alsvin", 92), ("eado", 90), ("uni-t", 91),
    ("jolion", 94), ("h6", 93), ("h9", 89), ("x55", 91), ("x7", 89), ("u5", 90),
    # Mitsubishi / Suzuki
    ("lancer", 98), ("xpander", 96), ("eclipse cross", 94), ("attrage", 91), ("outlander", 90),
    ("swift", 96), ("dzire", 95), ("baleno", 93), ("ciaz", 94), ("ertiga", 93),
    ("fronx", 92), ("vitara", 90), ("jimny", 89),
    # Honda
    ("civic", 96), ("city", 93), ("cr-v", 92), ("crv", 92), ("hr-v", 90), ("hrv", 90),
    ("accord", 91), ("jazz", 89), ("odyssey", 87),
    # Chevrolet Egypt
    ("lanos", 98), ("aveo", 98), ("optra", 97), ("cruze", 95), ("captiva", 95),
    ("malibu", 91), ("equinox", 89), ("sonic", 90), ("spark", 91), ("n300", 95), ("nubira", 93),
    # Fiat / Alfa Romeo Egypt
    ("tipo", 98), ("punto", 95), ("linea", 93), ("500x", 92), ("500", 92),
    ("doblo", 92), ("fiorino", 89), ("panda", 89), ("bravo", 89), ("giulietta", 88), ("giulia", 88),
]

# Arabic brand & model search aliases for fast, exact Egyptian Arabic matching in Typesense
ARABIC_BRAND_ALIASES: dict[str, list[str]] = {
    "hyundai": ["هيونداي", "هونداي"],
    "kia": ["كيا"],
    "toyota": ["تويوتا"],
    "lexus": ["لكزس"],
    "nissan": ["نيسان"],
    "renault": ["رينو"],
    "chery": ["شيري", "شيرى"],
    "speranza": ["اسبرانزا", "سبيرانزا"],
    "jetour": ["جيتور"],
    "omoda": ["اومودا"],
    "exeed": ["اكسيد"],
    "geely": ["جيلي", "جيلى"],
    "mg": ["ام جي", "إم جي", "MG"],
    "vgv": ["في جي في", "فى جى فى", "VGV", "سينوتراك"],
    "sinotruk": ["سينوتراك", "في جي في"],
    "volkswagen": ["فولكس", "فولكس فاجن", "VW"],
    "vw": ["فولكس", "فولكس فاجن"],
    "skoda": ["سكودا"],
    "seat": ["سيات"],
    "audi": ["اودي", "أودي"],
    "cupra": ["كوبرا"],
    "peugeot": ["بيجو"],
    "citroen": ["سيتروين", "ستروين"],
    "citroën": ["سيتروين", "ستروين"],
    "opel": ["اوبل", "أوبل"],
    "mitsubishi": ["ميتسوبيشي", "متسوبيشي"],
    "chevrolet": ["شيفروليه", "شفروليه"],
    "daewoo": ["دايو"],
    "fiat": ["فيات"],
    "alfa romeo": ["الفا روميو", "ألفا روميو"],
    "suzuki": ["سوزوكي"],
    "honda": ["هوندا"],
    "acura": ["اكورا"],
    "byd": ["بي واي دي", "BYD"],
    "changan": ["شانجان"],
    "haval": ["هافال"],
    "baic": ["بايك"],
}

ARABIC_MODEL_ALIASES: list[tuple[str, list[str]]] = [
    ("elantra", ["النترا", "إلنترا"]),
    ("tucson", ["توسان"]),
    ("accent", ["اكسنت", "أكسنت"]),
    ("verna", ["فيرنا"]),
    ("ix35", ["اي اكس 35"]),
    ("cerato", ["سيراتو", "سراتو"]),
    ("sportage", ["سبورتاج"]),
    ("rio", ["ريو"]),
    ("picanto", ["بيكانتو"]),
    ("corolla", ["كورولا", "كرولا"]),
    ("yaris", ["يارس", "ياريس"]),
    ("camry", ["كامري"]),
    ("fortuner", ["فورتشنر"]),
    ("hilux", ["هايلكس"]),
    ("rav4", ["راف 4"]),
    ("sunny", ["صني", "صنى"]),
    ("qashqai", ["قشقاي", "قشقاى"]),
    ("sentra", ["سنترا"]),
    ("juke", ["جوك"]),
    ("logan", ["لوجان"]),
    ("sandero", ["سانديرو"]),
    ("duster", ["داستر"]),
    ("megane", ["ميجان"]),
    ("arrizo", ["اريزو", "أريزو"]),
    ("tiggo", ["تيجو", "تيغو"]),
    ("dashing", ["داشينج", "داشنج"]),
    ("x70", ["اكس 70", "X70"]),
    ("emgrand", ["امجراند", "إمجراند"]),
    ("coolray", ["كولراي", "كول راي"]),
    ("gx3", ["جي اكس 3"]),
    ("octavia", ["اوكتافيا", "أوكتافيا"]),
    ("golf", ["جولف"]),
    ("passat", ["باسات"]),
    ("tiguan", ["تيجوان"]),
    ("jetta", ["جيتا"]),
    ("ibiza", ["ابيزا", "إبيزا"]),
    ("leon", ["ليون"]),
    ("kodiaq", ["كودياك"]),
    ("superb", ["سوبيرب"]),
    ("u70", ["يو 70", "U70"]),
    ("u75", ["يو 75", "U75"]),
    ("vx7", ["في اكس 7", "VX7"]),
    ("zs", ["زد اس", "ZS"]),
    ("hs", ["اتش اس", "HS"]),
    ("rx5", ["ار اكس 5", "RX5"]),
    ("mg 5", ["ام جي 5", "MG5"]),
    ("mg 6", ["ام جي 6", "MG6"]),
    # Stellantis
    ("301", ["301", "بيجو 301"]),
    ("3008", ["3008", "بيجو 3008"]),
    ("5008", ["5008", "بيجو 5008"]),
    ("2008", ["2008", "بيجو 2008"]),
    ("508", ["508", "بيجو 508"]),
    ("408", ["408"]),
    ("elysee", ["سي اليزيه", "سي إليزيه", "اليزيه"]),
    ("c5", ["سي 5", "سي 5 ايركروس"]),
    ("c4", ["سي 4"]),
    ("c3", ["سي 3"]),
    ("grandland", ["جراند لاند"]),
    ("crossland", ["كروسلاند"]),
    ("mokka", ["موكا"]),
    ("corsa", ["كورسا"]),
    ("astra", ["استرا", "أسترا"]),
    # BYD / Changan / Haval / BAIC
    ("f3", ["F3", "اف 3", "بي واي دي F3"]),
    ("l3", ["L3", "ال 3"]),
    ("song plus", ["سونج بلس"]),
    ("cs55", ["CS55", "سي اس 55"]),
    ("cs35", ["CS35", "سي اس 35"]),
    ("cs75", ["CS75", "سي اس 75"]),
    ("alsvin", ["السفن", "ألسفن"]),
    ("eado", ["ايدو", "إيدو"]),
    ("jolion", ["جوليون"]),
    ("h6", ["اتش 6", "H6"]),
    ("h9", ["اتش 9", "H9"]),
    ("x55", ["اكس 55", "X55"]),
    ("u5", ["يو 5 بلس"]),
    # Mitsubishi / Suzuki
    ("lancer", ["لانسر", "لانسر شارك", "لانسر بومة"]),
    ("xpander", ["اكسباندر", "إكسباندر"]),
    ("eclipse", ["اكليبس كروس", "إكليبس"]),
    ("attrage", ["اتراج", "أتراج"]),
    ("outlander", ["اوتلاندر"]),
    ("swift", ["سويفت"]),
    ("dzire", ["ديزاير"]),
    ("baleno", ["بالينو"]),
    ("ciaz", ["سياز"]),
    ("ertiga", ["ارتيجا", "إرتيجا"]),
    ("fronx", ["فرونكس"]),
    ("vitara", ["فيتارا", "جراند فيتارا"]),
    ("jimny", ["جيمني"]),
    # Honda
    ("civic", ["سيفيك"]),
    ("city", ["سيتي"]),
    ("cr-v", ["سي ار في", "CR-V"]),
    ("hr-v", ["اتش ار في", "HR-V"]),
    ("accord", ["اكورد", "أكورد"]),
    ("jazz", ["جاز"]),
    ("odyssey", ["اوديسي"]),
    # Chevrolet
    ("lanos", ["لانوس"]),
    ("aveo", ["افيو", "أفيو"]),
    ("optra", ["اوبترا", "أوبترا", "نيو اوبترا"]),
    ("cruze", ["كروز"]),
    ("captiva", ["كابتيفا"]),
    ("malibu", ["ماليبو"]),
    ("spark", ["سبارك"]),
    ("n300", ["ان 300", "N300"]),
    ("nubira", ["نوبيرا"]),
    # Fiat / Alfa
    ("tipo", ["تيبو"]),
    ("punto", ["بونتو", "جراند بونتو"]),
    ("linea", ["لينيا"]),
    ("500x", ["500X", "فيات 500X"]),
    ("doblo", ["دوبلو"]),
    ("bravo", ["برافو"]),
    ("giulietta", ["جولييتا"]),
    ("giulia", ["جوليا"]),
]

EGYPT_BRAND_SCORE: dict[str, int] = {
    "hyundai": 96, "kia": 95, "toyota": 96, "nissan": 95, "chery": 94,
    "mg": 94, "vgv": 95, "jetour": 93, "skoda": 92, "volkswagen": 92,
    "vw": 92, "renault": 92, "geely": 91, "seat": 89, "audi": 88,
    "speranza": 89, "mitsubishi": 94, "chevrolet": 91, "suzuki": 94,
    "honda": 91, "acura": 85, "peugeot": 93, "citroen": 91, "citroën": 91,
    "opel": 91, "fiat": 89, "byd": 93, "changan": 91, "haval": 91,
    "baic": 88, "omoda": 88, "exeed": 86, "cupra": 86, "lexus": 85,
    "genesis": 84, "sinotruk": 90,
    "bmw": 94, "mini": 88, "mercedes-benz": 95, "mercedes": 95,
    "ford": 93, "mazda": 92, "subaru": 91, "dacia": 90,
}

BRAND_TO_FAMILY: dict[str, str] = {
    "vgv": "vgv", "sinotruk": "vgv",
    "hyundai": "hyundai-kia", "kia": "hyundai-kia", "genesis": "hyundai-kia",
    "chery": "chery-jetour", "speranza": "chery-jetour", "jetour": "chery-jetour",
    "omoda": "chery-jetour", "exeed": "chery-jetour",
    "geely": "geely",
    "toyota": "toyota-lexus", "lexus": "toyota-lexus",
    "volkswagen": "vag", "vw": "vag", "skoda": "vag", "seat": "vag", "audi": "vag", "cupra": "vag",
    "nissan": "nissan-renault", "renault": "nissan-renault", "dacia": "nissan-renault", "infiniti": "nissan-renault",
    "mg": "mg-saic", "roewe": "mg-saic", "maxus": "mg-saic",
    "peugeot": "stellantis", "citroen": "stellantis", "citroën": "stellantis", "opel": "stellantis",
    "byd": "changan-gwm", "changan": "changan-gwm", "haval": "changan-gwm", "baic": "changan-gwm",
    "ora": "changan-gwm", "tank": "changan-gwm", "great wall": "changan-gwm",
    "mitsubishi": "mitsubishi-suzuki", "suzuki": "mitsubishi-suzuki",
    "honda": "honda", "acura": "honda",
    "chevrolet": "chevrolet", "daewoo": "chevrolet",
    "fiat": "fiat", "alfa romeo": "fiat",
    "bmw": "bmw-mini", "mini": "bmw-mini",
    "mercedes-benz": "mercedes", "mercedes": "mercedes",
    "ford": "ford",
    "mazda": "mazda-subaru", "subaru": "mazda-subaru",
}

KNOWN_AFTERMARKET_BRANDS: list[tuple[str, str, str, int]] = [
    ("mann-filter", "MANN-FILTER", "مان ألماني", 98),
    ("mann ", "MANN-FILTER", "مان ألماني", 98),
    ("bosch", "BOSCH", "بوش ألماني", 97),
    ("ngk", "NGK", "إن جي كيه ياباني", 96),
    ("denso", "DENSO", "دينسو ياباني", 96),
    ("mahle", "MAHLE", "ماهلي ألماني", 96),
    ("knecht", "KNECHT", "كنيشت ألماني", 95),
    ("brembo", "Brembo", "بريمبو إيطالي", 95),
    ("kyb", "KYB", "كايابا ياباني", 95),
    ("trw", "TRW", "تي آر دبليو", 94),
    ("sangsin", "Sangsin Hi-Q", "سانجسين كوري", 94),
    ("hi-q", "Sangsin Hi-Q", "سانجسين كوري", 94),
    ("skf", "SKF", "إس كيه إف", 93),
    ("gates", "Gates", "جيتس", 93),
    ("valeo", "Valeo", "فاليو", 93),
    ("filtron", "FILTRON", "فلترون", 91),
    ("wix", "WIX", "ويكس", 91),
    ("hengst", "Hengst", "هينجست", 91),
    ("purflux", "Purflux", "بيرفلكس", 90),
    ("sachs", "SACHS", "زاكس", 92),
    ("osram", "OSRAM", "أوسرام", 91),
    ("philips", "Philips", "فيليبس", 91),
    ("varta", "VARTA", "فارتا", 91),
    ("sakura", "Sakura", "ساكورا", 88),
    ("masuma", "Masuma", "ماسوما", 86),
]

SAFETY_CATEGORIES = {
    "brake_pad", "brake_disc", "brake_caliper", "brake_hose", "brake_line",
    "brake_master_cylinder", "brakes", "shock_absorber", "coil_spring",
    "control_arm", "wheel_bearing", "wheel_hub", "steering_rack", "steering",
    "tie_rod", "cv_joint", "stabilizer_link", "suspension", "abs_sensor",
    "airbag_safety", "airbag", "seatbelt", "fuel_pump", "fuel_filter",
    "fuel_system", "timing_belt", "timing_chain", "drive_belt", "tyre",
    "clutch_kit",
}

NON_EGYPT_KYB_RE = re.compile(
    r"\b(tdi|jtd|jtdm|hdi|bluehdi|buehdi|dci|crdi|cdti|i-ctdi|i-dtec|ddis|di-d|tdci|sdi|dti|d4d|d-4d|multijet|diesel|bi[\s-]?fuel|lpg|cng|"
    r"estate|touring|tourer|turnier|variant|avant|sportwagon|sportback|wagon|break|sw\b|combi|kombi|st\b|"
    r"4x4|4wd|awd|quattro|4motion|4matic|"
    r"cabrio|cabriolet|convertible|roadster|spider|pluriel|cc\b|"
    r"van\b|box\b|cargo|kasten|panel|pickup|pick-up|sprinter|transporter|crafter|caddy|berlingo|partner|kangoo|doblo cargo|jumpy|jumper|boxer|ducato|master|trafic|movano|vivaro|combo)\b|at\s+11th\s+position",
    re.I,
)

# Phase 4 + 4D: Egypt's passenger-car fleet is 99%+ petrol/hybrid/EV. Filter European passenger-car diesel trims
# AND raw European diesel engine codes (1ND-TV, D4FB, K9K, DV6, DW10, BKD, CAYC, CLHA, N16A1, etc.)
# out of Bronze catalogs while preserving Egypt commercial diesel pickups & vans.
NON_EGYPT_PASSENGER_DIESEL_RE = re.compile(
    r"\b(?:tdi|bluetdi|gtd|crdi|hdi|bluehdi|buehdi|dci|cdti|multijet|jtd|jtdm|tdci|sdi|dti|d-?4d|di-d|i-ctdi|i-dtec|ddis|diesel|2\.0\s*td|"
    r"1nd-?tv|1ad-?ftv|2ad-?ftv|1cd-?ftv|d4fb|d4fd|d4ea|d4fa|d4hb|k9k|m9r|r9m|dv6|dw10|"
    r"bkd|bxe|bls|cayc|cffb|clha|crlb|ddya|199a[23]|188a[89]|4n13|4n14|n16a1|n22a|n22b)\b",
    re.I,
)
NON_EGYPT_LPG_CNG_RE = re.compile(
    r"\b(?:lpg|cng|bi[\s-]?fuel|bifuel|gpl|natural\s*power|ecofuel|tgi|g-?tec|g-?tron|multifuel)\b",
    re.I,
)
NON_EGYPT_EU_BODY_RE = re.compile(
    r"\b(?:suv\s*van|van|estate|combi|kombi|avant|variant|cabriolet|cabrio|convertible|sportwagon|pick-?up|tourer|touring|break|sw|kasten|box|cargo|allroad|alltrack|roadster|spider|pluriel|sportsvan)\b",
    re.I,
)
COMMERCIAL_DIESEL_KEEP_RE = re.compile(
    r"\b(?:hilux|hiace|land\s*cruiser|prado|fortuner|doblo|fiorino|ducato|boxer|jumper|partner|berlingo|kangoo|l200|triton|navara|d-?max|sprinter|crafter|transporter|caddy|master|trafic|movano|vivaro)\b",
    re.I,
)
DENSO_DIESEL_MPN_RE = re.compile(r"^(?:DCRI|DCRP|DCRS|DG)", re.I)
VGV_RUSSIAN_RE = re.compile(r"(?:[\u0400-\u04FF]|glonass|russian|russia)", re.I)
KYB_SCRAPED_FOOTNOTE_MPNS = {
    "3247031", "3257002", "3348341", "3358081", "3358082",
    "3434201", "3444592", "3480311", "3491373", "5533652",
}


def is_non_egypt_passenger_diesel(model: str, engine_spec: str) -> bool:
    blob = f"{model or ''} {engine_spec or ''}"
    return bool(NON_EGYPT_PASSENGER_DIESEL_RE.search(blob)) and not bool(COMMERCIAL_DIESEL_KEEP_RE.search(blob))


def is_non_egypt_fitment(model: str, engine_spec: str) -> bool:
    blob = f"{model or ''} {engine_spec or ''}"
    if is_non_egypt_passenger_diesel(model, engine_spec):
        return True
    if NON_EGYPT_LPG_CNG_RE.search(blob):
        return True
    if NON_EGYPT_EU_BODY_RE.search(model or "") and not COMMERCIAL_DIESEL_KEEP_RE.search(model or ""):
        return True
    return False

EGYPTIAN_SLANG_GLOSSARY = """
Egyptian Automotive Slang Glossary:
- لفة / مع اللفة = when turning / steering lock
- خشخشة / طقطقة = grinding / rattling / clicking noise
- كبالن / كوبلن = CV joint / axle shaft (cv_joint)
- بطاحات = strut mounts / shock top mounts (shock_absorber)
- تيش / تيش ميزان = sway bar / stabilizer link (stabilizer_link)
- مقصات / جلب مقصات = lower control arms / bushings (control_arm)
- تيل / تيل فرامل = brake pads (brake_pad)
- طنابير = brake discs / rotors (brake_disc)
- مساعدين = shock absorbers / struts (shock_absorber)
- يايات / سوست = coil springs (coil_spring)
- بوجيهات = spark plugs (spark_plug)
- موبينة / مباين = ignition coil (ignition_coil)
- سير كاتينة / جنزير = timing belt / timing chain (timing_chain)
- سير مجموعة / سير دينامو = serpentine / drive belt (drive_belt)
- دينامو = alternator (alternator)
- مارش = starter motor (starter_motor)
- طرمبة بنزين = fuel pump (fuel_pump)
- طرمبة مية = water pump (water_pump)
- رولمان بلي / بلي عجل = wheel bearing (wheel_bearing)
- فلتر زيت = oil filter (oil_filter)
- فلتر هواء = air filter (air_filter)
- فلتر تكييف / كابينة = cabin filter (cabin_filter)
- فلتر بنزين = fuel filter (fuel_filter)
"""

AR_CAT_LABELS: dict[str, str] = {
    "oil_filter": "فلتر زيت",
    "air_filter": "فلتر هواء",
    "cabin_filter": "فلتر تكييف",
    "fuel_filter": "فلتر بنزين",
    "spark_plug": "بوجيهات",
    "ignition_coil": "موبينة إشعال",
    "brake_pad": "تيل فرامل",
    "brake_disc": "طنابير فرامل",
    "shock_absorber": "مساعدين",
    "coil_spring": "يايات (سوست)",
    "stabilizer_link": "تيش ميزان",
    "control_arm": "مقصات",
    "wheel_bearing": "بلي عجل",
    "alternator": "دينامو",
    "starter_motor": "مارش",
    "ac_compressor": "كمبريسور تكييف",
    "condenser": "سربنتينة تكييف",
    "radiator": "ردياتير",
    "water_pump": "طرمبة مية",
    "thermostat": "ثرموستات",
    "oxygen_sensor": "حساس شكمان",
    "fuel_pump": "طرمبة بنزين",
    "wiper": "مساحات زجاج",
    "headlamp_bulb": "لمبة فانوس",
    "clutch_kit": "طقم دبرياج",
    "cv_joint": "كوبلن",
    "drive_belt": "سير مجموعة",
    "turbocharger": "تيربو",
    "engine_assembly": "قطعة موتور أصلية",
}


def norm_mpn(raw: str) -> str:
    return re.sub(r"[^A-Z0-9]", "", (raw or "").upper())


def parse_years(text: str) -> tuple[int | None, int | None]:
    nums = [int(x) for x in re.findall(r"(?:19|20)\d{2}", text or "")]
    if not nums:
        return None, None
    y1 = min(nums)
    y2 = 2027 if re.search(r"present|\+|9999", text or "", re.I) else max(nums)
    return y1, y2


def model_popularity(brand: str, model: str) -> int:
    m_low = (model or "").lower()
    for token, score in EGYPT_MODEL_POPULARITY:
        if token in m_low:
            return score
    b_low = (brand or "").lower().strip()
    return EGYPT_BRAND_SCORE.get(b_low, 45)


def part_brand_rank(brand: str, kind: str) -> int:
    b_low = (brand or "").lower()
    for needle, _label, _ar, sc in KNOWN_AFTERMARKET_BRANDS:
        if needle.strip() in b_low:
            return sc
    return 88 if kind == "oem" else 65


def detect_catalog_product_brand(prod: str) -> tuple[str, str, str, str, int]:
    """Return (prefix, brand_en, brand_ar, mpn, rank) from a registry product string."""
    p = (prod or "").strip()
    p_low = p.lower()
    for needle, brand_en, brand_ar, rank in KNOWN_AFTERMARKET_BRANDS:
        if needle in p_low:
            prefix = re.sub(r"[^a-z]", "", brand_en.lower().split()[0]) or "cat"
            # Strip brand prefix + trailing category words to extract clean MPN
            rest = re.sub(rf"^{re.escape(brand_en)}\s*", "", p, flags=re.I)
            rest = re.sub(r"\b(Oil|Air|Cabin|Fuel|Spark|Ignition|Brake|Filter|Plug|Pad|Disc|Shock|Absorber|Coil|Wiper|Kit|Element|Spin-on)\b.*$", "", rest, flags=re.I).strip()
            mpn = rest[:28].strip(" -—:") if rest else p[:28]
            return prefix, brand_en, brand_ar, mpn, rank
    return "cat", "Aftermarket", "بديل معتمد", p[:28], 75


def parse_kyb_year_strict(yraw: str) -> tuple[int | None, int | None, str | None]:
    """Zero-guessing KYB year parser: preserves open-ended '6.10 -' as (2010, None, '2010–present'); drops corrupted/pre-2002."""
    s = re.sub(r"\s+", " ", (yraw or "").strip())
    if not s or s.count("-") != 1:
        return None, None, None

    def to_year(tok: str) -> int | None:
        t = tok.strip()
        if not t:
            return None
        m4 = re.fullmatch(r"(19\d{2}|20\d{2})", t)
        if m4:
            return int(m4.group(1))
        m_my = re.fullmatch(r"(?:\d{1,2}\.)?(\d{2})", t)
        if m_my:
            yy = int(m_my.group(1))
            return (2000 + yy) if yy <= 27 else (1900 + yy)
        return None

    left, right = [p.strip() for p in s.split("-", 1)]
    y1 = to_year(left)
    if y1 is None or y1 < 2002:
        return None, None, None
    if right == "":
        return y1, None, f"{y1}–present"
    y2 = to_year(right)
    if y2 is None or y2 < y1 or y2 < 2002:
        return None, None, None
    return y1, y2, f"{y1}–{y2}"


def clean_kyb_model_label(mraw: str) -> str:
    s = re.split(r"[\(\/,]|Exc\.|Incl\.", mraw or "", flags=re.I)[0].strip()
    tokens = s.split()
    cleaned = [t for i, t in enumerate(tokens) if not (i > 0 and re.fullmatch(r"[_A-Z]|u|p|7", t) and t not in ("I", "V", "X"))]
    return " ".join(cleaned).strip(" -")[:60]


def infer_category(text: str) -> tuple[str, str]:
    t = (text or "").lower()
    if re.search(r"\b(?:bkr\d|lzkr\d|lkr\d|ilzkr|ik\d{2}|kh\d{2}|k16|k20|fr7|zfr\d)\b", t):
        return ("ignition", "spark_plug")
    rules = [
        ("airbag", ("safety_restraints", "airbag_safety")),
        ("seatbelt", ("safety_restraints", "airbag_safety")),
        ("seat belt", ("safety_restraints", "airbag_safety")),
        ("oil filter", ("filters", "oil_filter")),
        ("cabin", ("filters", "cabin_filter")),
        ("pollen", ("filters", "cabin_filter")),
        ("interior air", ("filters", "cabin_filter")),
        ("air filter", ("filters", "air_filter")),
        ("fuel filter", ("filters", "fuel_filter")),
        ("glow plug", ("ignition", "glow_plug")),
        ("spark plug", ("ignition", "spark_plug")),
        ("ignition coil", ("ignition", "ignition_coil")),
        ("brake pad", ("brakes", "brake_pad")),
        ("brake lining", ("brakes", "brake_pad")),
        ("brake disc", ("brakes", "brake_disc")),
        ("brake rotor", ("brakes", "brake_disc")),
        ("brake line", ("brakes", "brake_line")),
        ("brake hose", ("brakes", "brake_line")),
        ("caliper", ("brakes", "brakes")),
        ("steering", ("suspension_steering", "steering")),
        ("shock", ("suspension_steering", "shock_absorber")),
        ("strut", ("suspension_steering", "shock_absorber")),
        ("coil spring", ("suspension_steering", "coil_spring")),
        ("stabilizer", ("suspension_steering", "stabilizer_link")),
        ("control arm", ("suspension_steering", "control_arm")),
        ("bearing", ("suspension_steering", "wheel_bearing")),
        ("wheel hub", ("suspension_steering", "wheel_hub")),
        ("mass air flow", ("electrical", "maf_sensor")),
        ("air mass sensor", ("electrical", "maf_sensor")),
        ("exhaust gas temperature", ("fuel_exhaust", "exhaust_sensor")),
        ("egr valve", ("fuel_exhaust", "egr_valve")),
        ("injector", ("fuel_exhaust", "fuel_injector")),
        ("high-pressure pump", ("fuel_exhaust", "fuel_pump")),
        ("alternator", ("electrical", "alternator")),
        ("starter", ("electrical", "starter_motor")),
        ("compressor", ("cooling_ac", "ac_compressor")),
        ("condenser", ("cooling_ac", "condenser")),
        ("radiator", ("cooling_ac", "radiator")),
        ("water pump", ("cooling_ac", "water_pump")),
        ("thermostat", ("cooling_ac", "thermostat")),
        ("fan, engine cooling", ("cooling_ac", "cooling_fan")),
        ("interior blower", ("cooling_ac", "cabin_blower")),
        ("charge air cooler", ("cooling_ac", "intercooler")),
        ("expansion valve", ("cooling_ac", "ac_component")),
        ("dryer, air conditioning", ("cooling_ac", "ac_component")),
        ("pressure switch", ("cooling_ac", "ac_component")),
        ("lambda", ("fuel_exhaust", "oxygen_sensor")),
        ("oxygen", ("fuel_exhaust", "oxygen_sensor")),
        ("fuel pump", ("fuel_exhaust", "fuel_pump")),
        ("fuel line", ("fuel_exhaust", "fuel_system")),
        ("wiper", ("wipers_lighting", "wiper")),
        ("headlamp", ("wipers_lighting", "headlamp_bulb")),
        ("clutch", ("drivetrain", "clutch_kit")),
        ("transmission", ("drivetrain", "transmission")),
        ("drive shaft", ("drivetrain", "cv_joint")),
        ("timing", ("engine", "timing_chain")),
        ("belt", ("engine", "drive_belt")),
        ("turbo", ("engine", "turbocharger")),
        ("sensor", ("electrical", "engine_sensor")),
    ]
    for needle, pair in rules:
        if needle in t:
            return pair
    return ("engine", "engine_assembly")


def build_arabic_vehicle_aliases(
    vehicles_en: list[str],
    brands_en: list[str],
    db_brand_aliases: dict[str, list[str]] | None = None,
    db_model_aliases: list[tuple[str, list[str]]] | None = None,
) -> list[str]:
    brand_map = db_brand_aliases if db_brand_aliases else ARABIC_BRAND_ALIASES
    model_map = db_model_aliases if db_model_aliases else ARABIC_MODEL_ALIASES
    out: set[str] = set()
    for b in brands_en:
        for ar in brand_map.get(b.lower().strip(), []):
            out.add(ar)
    for v in vehicles_en:
        v_low = v.lower()
        for tok, ars in model_map:
            if tok in v_low:
                for ar in ars:
                    out.add(ar)
        # Emit combined "brand_ar model_ar" pairs for high-precision Arabic queries
        parts = v_low.split()
        b_ars = brand_map.get(parts[0], []) if parts else []
        for tok, m_ars in model_map:
            if tok in v_low and b_ars:
                out.add(f"{b_ars[0]} {m_ars[0]}")
    return sorted(out)[:50]


@task(name="download-s3-bronze", retries=2)
def download_s3_bronze() -> dict[str, Path]:
    logger = get_run_logger()
    bucket = os.environ["S3_BRONZE_BUCKET"]
    s3 = boto3.client("s3", region_name=os.environ.get("AWS_REGION", "us-east-1"))

    keys = [f"raw/master_families/{slug}.json" for slug in FAMILY_SLUGS] + [
        "raw/master_families/vgv-official-index.json",
        "raw/master_families/vgv-owner-reports.json",
        "raw/registries/final_verified_registry.json.gz",
        "raw/sqlite/denso_parts.sqlite",
        "raw/sqlite/kyb_shock.sqlite",
        "raw/sqlite/kyb_spring.sqlite",
    ]
    paths: dict[str, Path] = {}
    for key in keys:
        local = CACHE_DIR / key.replace("/", "__")
        s3.download_file(bucket, key, str(local))
        paths[key] = local

    # Optional permanent Bedrock Arabic translation dictionary cache (zero-cost reuse across nightly runs!)
    ar_cache_key = "silver/arabic_translations.json"
    ar_local = CACHE_DIR / ar_cache_key.replace("/", "__")
    try:
        s3.download_file(bucket, ar_cache_key, str(ar_local))
        paths[ar_cache_key] = ar_local
        logger.info("Loaded cached Arabic translations from s3://%s/%s", bucket, ar_cache_key)
    except Exception:
        logger.info("No cached silver/arabic_translations.json yet — using default Arabic category labels")

    logger.info("Downloaded %d Bronze artifacts from s3://%s", len(paths), bucket)
    return paths


def _family_region(slug: str) -> str:
    if slug in ("vgv", "chery-jetour", "geely", "mg-saic", "changan-gwm"):
        return "Chinese"
    if slug in ("vag", "stellantis", "fiat", "bmw-mini", "mercedes"):
        return "European"
    if slug in ("chevrolet", "ford"):
        return "American"
    return "Japanese_Korean"


def _load_ar_cache(paths: dict[str, Path]) -> dict[str, str]:
    p = paths.get("silver/arabic_translations.json")
    if p and p.exists():
        try:
            data = json.loads(p.read_text(encoding="utf-8"))
            if isinstance(data, dict):
                return {str(k).strip().lower(): str(v).strip() for k, v in data.items() if v}
        except Exception:
            pass
    return {}


@task(name="load-egypt-master-families")
def load_egypt_master_families(paths: dict[str, Path]) -> dict[str, Any]:
    logger = get_run_logger()
    vehicle_rows = []
    part_group_rows = []
    part_number_rows = []
    fitment_rows = []
    egypt_model_tokens: set[tuple[str, str]] = set()
    vehicle_id_by_slug: dict[str, str] = {}

    for slug in FAMILY_SLUGS:
        fam = json.loads(paths[f"raw/master_families/{slug}.json"].read_text(encoding="utf-8"))
        fam_brand = fam["family"].get("brand", slug.upper())

        for m in fam.get("models", []):
            brand_en = m.get("brand") or fam_brand
            raw_m = m["name"]
            m_strip = re.sub(rf"^{re.escape(brand_en)}\s+", "", raw_m, flags=re.I).strip()
            model_en = raw_m if (brand_en.upper() == "MG" and re.match(r"^[3456](\s|$)", m_strip)) else (m_strip or raw_m)
            m_slug = m["slug"]
            vid = f"{slug}:{m_slug}"
            vehicle_id_by_slug[m_slug] = vid
            y1, y2 = parse_years(m.get("years", ""))
            pop = model_popularity(brand_en, model_en)
            powertrain = "ev" if "ev" in m_slug.lower() else ("hybrid" if "hybrid" in model_en.lower() else "ice")
            photo = (m.get("photo") or {}).get("src", "") if isinstance(m.get("photo"), dict) else ""
            engines = [str(e) for e in (m.get("engines") or []) if e]
            # Strict Egypt-Only Gate: non-Egypt Russian VGV trims stay indexed for OEM lookup but sold_in_egypt=FALSE
            sold_eg = m_slug not in {"u70-plus", "tx7", "f16", "bolden-s6", "bolden-s7", "bolden-s9"}
            vehicle_rows.append((
                vid, slug, brand_en, m.get("brandAr", ""), model_en, m.get("nameAr", ""),
                m_slug, "", m.get("years", ""), y1, y2, engines, powertrain, pop, photo, True, sold_eg,
            ))
            clean_m = re.sub(r"^(?:Sinotruk|Volkswagen|VW|Skoda|SEAT|Audi|CUPRA|Hyundai|Kia|Genesis|Chery|Speranza|Jetour|OMODA|EXEED|Geely|Toyota|Lexus|Nissan|Renault|MG|VGV|Peugeot|Citroën|Citroen|Opel|BYD|Changan|Haval|BAIC|Mitsubishi|Suzuki|Honda|Acura|Chevrolet|Daewoo|Fiat|Alfa\s+Romeo)\s+", "", model_en, flags=re.I)
            clean_m = re.sub(r"\([^)]*\)", "", clean_m).strip().lower()
            first_tok = clean_m.split()[0] if clean_m else ""
            b_norm = "volkswagen" if brand_en.lower().strip() == "vw" else ("citroen" if brand_en.lower().strip() == "citroën" else brand_en.lower().strip())
            if len(first_tok) >= 2:
                egypt_model_tokens.add((b_norm, first_tok))
                if b_norm == "citroen":
                    egypt_model_tokens.add(("citroën", first_tok))

        for p in fam.get("parts", []):
            pid = p["id"]
            cat = p.get("category", "engine_assembly")
            part_group_rows.append((
                pid, slug, p.get("system", "engine"), cat,
                p.get("photoCategory") or cat, p.get("nameEn", ""), p.get("nameAr", ""),
                p.get("position", ""), p.get("specs", ""), p.get("warnings", ""),
                bool(p.get("safetySensitive") or cat in SAFETY_CATEGORIES),
                p.get("bestTier", "shared_oe_cross_ref"), "master_family",
            ))

            for oem in p.get("oemNumbers", []):
                mn = norm_mpn(oem)
                if mn:
                    part_number_rows.append((
                        pid, fam_brand, oem, mn, "oem", p.get("bestTier", "vgv_regional_oem"),
                        95, "", "OEM factory reference",
                    ))
            for rep in p.get("replacements", []):
                mn = norm_mpn(rep.get("mpn", ""))
                if mn:
                    rb = rep.get("brand", "Aftermarket")
                    part_number_rows.append((
                        pid, rb, rep.get("mpn", ""), mn, "aftermarket",
                        rep.get("tier", "manufacturer_catalog"),
                        part_brand_rank(rb, "aftermarket"),
                        rep.get("sourceUrl", ""), rep.get("notes", ""),
                    ))

            for m_slug in p.get("vgvModels", []):
                vid = vehicle_id_by_slug.get(m_slug)
                m_obj = next((x for x in fam.get("models", []) if x["slug"] == m_slug), None)
                b_en = (m_obj.get("brand") if m_obj else None) or fam_brand
                m_en = m_obj["name"] if m_obj else m_slug
                yrs = m_obj.get("years", "") if m_obj else ""
                y1, y2 = parse_years(yrs)
                fitment_rows.append((
                    pid, vid, b_en, m_en, yrs, y1, y2,
                    " / ".join(p.get("engineCodes") or []),
                    _family_region(slug),
                    (p.get("oemNumbers") or [""])[0], p.get("bestTier", "vgv_regional_oem"),
                    True, "native", model_popularity(b_en, m_en), "", "Native Egypt family vehicle",
                ))

            for d in p.get("donors", []):
                db = d.get("brand", "")
                dm = d.get("model", "")
                yrs = d.get("years", "")
                y1, y2 = parse_years(yrs)
                is_eg = db.lower().strip() in EGYPT_BRAND_SCORE
                score = model_popularity(db, dm) if is_eg else 35
                fitment_rows.append((
                    pid, None, db, dm, yrs, y1, y2, d.get("engine", ""),
                    d.get("region", "Japanese_Korean"), d.get("sharedNumber", ""),
                    d.get("tier", "shared_oe_cross_ref"), is_eg, "donor", score,
                    d.get("sourceUrl", ""), d.get("notes", ""),
                ))

    # Load official VGV factory OEM index entries — strictly excluding Russian/Cyrillic/GLONASS hardware & labels
    ar_cache = _load_ar_cache(paths)
    vgv_idx = json.loads(paths["raw/master_families/vgv-official-index.json"].read_text(encoding="utf-8"))
    for entry in vgv_idx:
        k = entry["k"]
        pn = entry["pn"]
        name_en = entry.get("nameEn") or f"VGV Genuine Part {pn}"
        block = entry.get("block") or ""
        if VGV_RUSSIAN_RE.search(f"{name_en} {block}"):
            continue
        sys_slug, cat = infer_category(f"{name_en} {block}")
        ar_cat = AR_CAT_LABELS.get(cat, "قطعة VGV أصلية")
        translated = ar_cache.get(name_en.strip().lower())
        name_ar = f"{translated} ({pn})" if (translated and not VGV_RUSSIAN_RE.search(translated)) else f"{ar_cat} — {name_en} ({pn})"
        is_non_safety_fastener = bool(re.search(r"\b(label|sticker|mark|decal|bolt|screw|nut|clip|washer|cap|cover|badge|emblem|trim|wrench|jack)\b", name_en, re.I))
        pid = f"vgv:catalog-{k}"
        part_group_rows.append((
            pid, "vgv", sys_slug, cat, cat, name_en, name_ar,
            block, f"Official VGV Factory Catalog · Diagram: {block}", "",
            (cat in SAFETY_CATEGORIES) and not is_non_safety_fastener, "vgv_regional_oem", "vgv_factory",
        ))
        part_number_rows.append((
            pid, "VGV / Sinotruk Genuine", pn, k, "oem", "vgv_regional_oem", 94,
            "https://vgvmotor.ru/parts/catalog/", "Official VGV U70 PRO / U75 PLUS Factory Catalog",
        ))
        for ms in entry.get("models", []):
            vid = vehicle_id_by_slug.get(ms)
            lbl = "U70 Pro" if ms == "u70-pro" else ("U75 Plus" if ms == "u75-plus" else ms)
            fitment_rows.append((
                pid, vid, "VGV", lbl, "2021–2026", 2021, 2026, "", "Chinese",
                pn, "vgv_regional_oem", True, "native", 96,
                "https://vgvmotor.ru/parts/catalog/", "Official VGV Factory Part",
            ))

    # Strip duplicated leading brand prefixes (e.g. brand="Nissan", model="Nissan Sunny" -> "Sunny")
    cleaned_fit_rows = []
    for row in fitment_rows:
        b_en, m_en = str(row[2] or "").strip(), str(row[3] or "").strip()
        if b_en and b_en.lower() != "mg" and m_en.lower().startswith(b_en.lower() + " "):
            stripped = m_en[len(b_en):].strip()
            if len(stripped) >= 2:
                row = (*row[:3], stripped, *row[4:])
        cleaned_fit_rows.append(row)
    fitment_rows = cleaned_fit_rows

    with psycopg.connect(os.environ["DATABASE_URL"]) as conn:
        with conn.cursor() as cur:
            # Snapshot already-curated/quarantined part_group IDs so nightly sync NEVER re-inserts
            # stripped unverified secondary codes, bad cross-model donors, or overwrites Phase 1 categories!
            locked_pg_ids = {
                r[0]
                for r in cur.execute(
                    "SELECT id FROM carzbot_v2.part_groups WHERE active = FALSE OR COALESCE(source_proof, '') <> ''"
                ).fetchall()
            }
            fresh_pg_rows = [r for r in part_group_rows if r[0] not in locked_pg_ids]
            fresh_pn_rows = [r for r in part_number_rows if r[0] not in locked_pg_ids]
            fresh_fit_rows = [r for r in fitment_rows if r[0] not in locked_pg_ids]

            cur.executemany(
                """
                INSERT INTO carzbot_v2.egypt_vehicles
                  (id, family_slug, brand_en, brand_ar, model_en, model_ar, model_slug,
                   generation_code, years_label, year_from, year_to, engine_codes,
                   powertrain, egypt_popularity, photo_url, active, sold_in_egypt, updated_at)
                VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s, now())
                ON CONFLICT (id) DO UPDATE SET
                  model_en = EXCLUDED.model_en,
                  egypt_popularity = EXCLUDED.egypt_popularity,
                  years_label = EXCLUDED.years_label,
                  sold_in_egypt = EXCLUDED.sold_in_egypt,
                  updated_at = now()
                  -- Preserves Phase 1 active/hidden family gate and exact 1:1 photo_url hygiene
                """,
                vehicle_rows,
            )
            if fresh_pg_rows:
                cur.executemany(
                    """
                    INSERT INTO carzbot_v2.part_groups
                      (id, family_slug, system_slug, category, photo_category, name_en, name_ar,
                       position, specs, warnings, safety_sensitive, best_tier, source_kind, updated_at)
                    VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s, now())
                    ON CONFLICT (id) DO UPDATE SET
                      name_en = EXCLUDED.name_en,
                      name_ar = EXCLUDED.name_ar,
                      specs = EXCLUDED.specs,
                      warnings = EXCLUDED.warnings,
                      safety_sensitive = carzbot_v2.part_groups.safety_sensitive OR EXCLUDED.safety_sensitive,
                      updated_at = now()
                      -- Preserves Phase 1 quarantine governance, source_proof, and reclassified system_slug/category
                    """,
                    fresh_pg_rows,
                )
            if fresh_pn_rows:
                cur.executemany(
                    """
                    INSERT INTO carzbot_v2.part_numbers
                      (part_group_id, brand, mpn, mpn_norm, kind, confidence_tier, brand_rank, source_url, notes)
                    VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s)
                    ON CONFLICT (part_group_id, brand, mpn_norm, kind) DO NOTHING
                    """,
                    fresh_pn_rows,
                )
            if fresh_fit_rows:
                cur.executemany(
                    """
                    INSERT INTO carzbot_v2.vehicle_fitments
                      (part_group_id, vehicle_id, brand_en, model_en, years_label, year_from, year_to,
                       engine_spec, region, shared_number, confidence_tier, is_egypt_market,
                       fitment_role, egypt_rank_score, source_url, notes)
                    VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s)
                    ON CONFLICT (part_group_id, brand_en, model_en, years_label, fitment_role) DO UPDATE SET
                      egypt_rank_score = GREATEST(carzbot_v2.vehicle_fitments.egypt_rank_score, EXCLUDED.egypt_rank_score)
                    """,
                    fresh_fit_rows,
                )
        conn.commit()

    # Also load ALL dynamic Egypt vehicles from Neon `carzbot_v2.egypt_vehicles` into the Gatekeeper
    # so dynamically added families (BMW, Mercedes, Ford, Mazda, Subaru, EVs) automatically unlock S3 Bronze parts!
    try:
        with psycopg.connect(os.environ["DATABASE_URL"]) as dconn:
            for b_en, m_en in dconn.execute(
                "SELECT brand_en, model_en FROM carzbot_v2.egypt_vehicles WHERE active = TRUE AND sold_in_egypt = TRUE"
            ).fetchall():
                b_raw = (b_en or "").strip().lower()
                b_n = "volkswagen" if b_raw == "vw" else ("citroen" if b_raw == "citroën" else b_raw)
                cm = re.sub(
                    r"^(?:BMW|MINI|Mercedes-Benz|Mercedes|Ford|Mazda|Subaru|Sinotruk|Volkswagen|VW|Skoda|SEAT|Audi|CUPRA|Hyundai|Kia|Genesis|Chery|Speranza|Jetour|OMODA|EXEED|Geely|Toyota|Lexus|Nissan|Renault|MG|VGV|Peugeot|Citroën|Citroen|Opel|BYD|Changan|Haval|BAIC|Mitsubishi|Suzuki|Honda|Acura|Chevrolet|Daewoo|Fiat|Alfa\s+Romeo)\s+",
                    "",
                    m_en or "",
                    flags=re.I,
                )
                cm = re.sub(r"\([^)]*\)", "", cm).strip().lower()
                tok = cm.split()[0] if cm else ""
                if len(tok) >= 1 and b_n:
                    egypt_model_tokens.add((b_n, tok))
                    # Add Mercedes & BMW class/series numeric/alpha tokens for KYB catalog matching
                    if b_n == "mercedes-benz":
                        egypt_model_tokens.add(("mercedes", tok))
                        if "c-class" in (m_en or "").lower():
                            egypt_model_tokens.add(("mercedes-benz", "c-class"))
                            egypt_model_tokens.add(("mercedes-benz", "c class"))
                        if "e-class" in (m_en or "").lower():
                            egypt_model_tokens.add(("mercedes-benz", "e-class"))
                        if "a-class" in (m_en or "").lower():
                            egypt_model_tokens.add(("mercedes-benz", "a-class"))
                    if b_n == "bmw" and tok in ("3", "1", "5"):
                        egypt_model_tokens.add(("bmw", f"{tok} series"))
                        egypt_model_tokens.add(("bmw", f"{tok}-series"))
                    if b_n == "mazda" and tok == "3":
                        egypt_model_tokens.add(("mazda", "mazda 3"))
                        egypt_model_tokens.add(("mazda", "3"))
    except Exception:
        pass

    stats = {
        "egypt_vehicles": len(vehicle_rows),
        "master_and_vgv_groups": len(part_group_rows),
        "part_numbers": len(part_number_rows),
        "fitments": len(fitment_rows),
        "gatekeeper_tokens": len(egypt_model_tokens),
    }
    logger.info("Loaded Master Families + VGV Official Index: %s", stats)
    return {"stats": stats, "gatekeeper": list(egypt_model_tokens)}


@task(name="ingest-egypt-filtered-bronze-catalogs")
def ingest_egypt_filtered_bronze_catalogs(paths: dict[str, Path], gatekeeper_list: list[tuple[str, str]]) -> dict[str, int]:
    logger = get_run_logger()
    gatekeeper = set((b, m) for b, m in gatekeeper_list)

    def passes_egypt_gate(make_raw: str, model_raw: str, year_end: int | None) -> tuple[bool, str]:
        if year_end is not None and year_end < 2002:
            return False, ""
        raw_b = (make_raw or "").strip().lower()
        # Normalize official registry vendor prefixes (unlocks +3,200 VW/Kia/Dacia rows!)
        if raw_b.startswith("vw") or "volkswagen" in raw_b:
            b = "volkswagen"
        elif raw_b.startswith("kia"):
            b = "kia"
        elif raw_b.startswith("dacia"):
            b = "dacia"
        elif raw_b in ("citroën", "citroen"):
            b = "citroen"
        elif raw_b.startswith("mercedes"):
            b = "mercedes-benz"
        else:
            b = raw_b
        if b not in BRAND_TO_FAMILY:
            return False, ""
        m_low = (model_raw or "").strip().lower()
        for gb, gm in gatekeeper:
            if gb == b:
                if len(gm) >= 2 and gm in m_low:
                    return True, BRAND_TO_FAMILY[b]
                if len(gm) == 1 and re.search(rf"(?:^|\b){re.escape(gm)}(?:\b|\s|-)", m_low):
                    return True, BRAND_TO_FAMILY[b]
        return False, ""

    ar_cache = _load_ar_cache(paths)

    pg_rows: dict[str, tuple] = {}
    pn_rows: list[tuple] = []
    fit_rows: list[tuple] = []

    # 1. Verified Catalog Registry (final_verified_registry.json.gz) — accurate brand detection (MANN/NGK/BOSCH/etc.)
    fvr = json.loads(gzip.decompress(paths["raw/registries/final_verified_registry.json.gz"].read_bytes()).decode("utf-8"))
    reg_kept = 0
    for row in fvr:
        make = (row.get("make") or "").strip()
        model = (row.get("model") or "").strip()
        # Reject corrupted Arabic-part-name-as-model rows that previously created `cat_catalog` pollution
        if re.search(r"[\u0600-\u06FF]", model):
            continue
        y1, y2 = parse_years(f"{row.get('start_year','')} {row.get('end_year','')}")
        if y1 is not None and y1 < 2002:
            continue
        eng_spec = f"{row.get('variant','')} {row.get('engine_code','')}".strip()
        if is_non_egypt_fitment(model, eng_spec):
            continue
        ok, fam_slug = passes_egypt_gate(make, model, y2 or y1)
        if not ok:
            continue
        prod = (row.get("product") or "").strip()
        prefix, brand_en, brand_ar, mpn, brank = detect_catalog_product_brand(prod)
        if prefix == "cat":
            continue
        mn = norm_mpn(mpn)
        if not mn:
            continue
        sys_slug, cat = infer_category(prod)
        pid = f"{prefix}:{mn}"
        src_kind = f"{prefix}_catalog"
        if pid not in pg_rows:
            ar_cat = AR_CAT_LABELS.get(cat, "قطعة غيار")
            pg_rows[pid] = (
                pid, fam_slug, sys_slug, cat, cat,
                f"{brand_en} {mpn} ({cat.replace('_', ' ').title()})",
                f"{ar_cat} {brand_ar} {brand_en} {mpn}",
                "", f"Verified {brand_en} Official Catalog · {prod}", "",
                cat in SAFETY_CATEGORIES, "manufacturer_catalog", src_kind,
            )
            pn_rows.append((pid, brand_en, mpn, mn, "aftermarket", "manufacturer_catalog", brank, row.get("source_url", ""), f"{brand_en} official catalog"))
        yrs = f"{y1 or ''}–{y2 if y2 and y2 < 2027 else 'present'}" if y1 else ""
        fit_rows.append((
            pid, None, make.title(), model.title(), yrs, y1, y2,
            f"{row.get('variant','')} {row.get('engine_code','')}".strip(),
            _family_region(fam_slug),
            mpn, "manufacturer_catalog", True, "donor", model_popularity(make, model),
            row.get("source_url", ""), f"{brand_en} Egypt-filtered application",
        ))
        reg_kept += 1

    # 2. DENSO Europe Catalog (denso_parts.sqlite) — STRICTLY active parts (status = 'Normal'), drops discontinued!
    dcon = sqlite3.connect(str(paths["raw/sqlite/denso_parts.sqlite"]))
    d_rows = dcon.execute(
        """
        SELECT p.tid, p.name, p.title, v.maker, v.model, v.name, v.engine, v.start_year, v.end_year
        FROM fitments f
        JOIN parts p ON p.tid = f.tid
        JOIN vehicles v ON v.ktype = f.ktype
        WHERE COALESCE(p.status, 'Normal') = 'Normal'
        """
    ).fetchall()
    denso_kept = 0
    for tid, mpn, title, maker, model, vname, eng, y1, y2 in d_rows:
        if y1 is not None and y1 < 2002:
            continue
        mn = norm_mpn(mpn or "")
        if not mn or DENSO_DIESEL_MPN_RE.match(mn):
            continue
        if re.search(r"glow plug|common rail|high-pressure pump|pressure control valve", title or "", re.I):
            continue
        if is_non_egypt_fitment(model or "", f"{vname or ''} {eng or ''}"):
            continue
        ok, fam_slug = passes_egypt_gate(maker or "", model or "", y2 or y1)
        if not ok:
            continue
        sys_slug, cat = infer_category(f"{title or ''} {mpn or ''}")
        pid = f"denso:{mn}"
        if pid not in pg_rows:
            title_clean = (title or "").strip()
            ar_cat = ar_cache.get(title_clean.lower()) or AR_CAT_LABELS.get(cat) or title_clean or "قطعة دينسو"
            pg_rows[pid] = (
                pid, fam_slug, sys_slug, cat, cat,
                f"DENSO {mpn} — {title}",
                f"{ar_cat} دينسو DENSO {mpn}",
                "", f"Verified DENSO Europe E-Catalog · {title}", "",
                cat in SAFETY_CATEGORIES, "manufacturer_catalog", "denso_catalog",
            )
            pn_rows.append((pid, "DENSO", mpn, mn, "aftermarket", "manufacturer_catalog", 96, "https://www.denso-am.eu/catalog", f"DENSO {title}"))
        yrs = f"{y1 or ''}–{y2 or 'present'}" if y1 else ""
        fit_rows.append((
            pid, None, (maker or "").title(), (model or "").title(), yrs, y1, y2,
            f"{vname or ''} {eng or ''}".strip()[:80],
            _family_region(fam_slug),
            mpn, "manufacturer_catalog", True, "donor", model_popularity(maker or "", model or ""),
            "https://www.denso-am.eu/catalog", "DENSO Europe Egypt-filtered application",
        ))
        denso_kept += 1

    kept_denso_mpns = {pid.split(":", 1)[1]: pid for pid in pg_rows if pid.startswith("denso:")}
    if kept_denso_mpns:
        ref_rows = dcon.execute(
            "SELECT p.name, r.maker, r.number FROM refs r JOIN parts p ON p.tid = r.tid"
        ).fetchall()
        for d_mpn, oe_maker, oe_num in ref_rows:
            if (oe_maker or "").strip().lower() not in EGYPT_BRAND_SCORE:
                continue
            d_norm = norm_mpn(d_mpn or "")
            if d_norm in kept_denso_mpns:
                oe_norm = norm_mpn(oe_num or "")
                if oe_norm:
                    pn_rows.append((
                        kept_denso_mpns[d_norm], (oe_maker or "OEM").strip().title(), oe_num.strip(), oe_norm,
                        "oem", "shared_oe_cross_ref", 92, "https://www.denso-am.eu/catalog",
                        "DENSO verified Egypt-brand OEM cross-reference",
                    ))
    dcon.close()

    # 3. KYB 2022 Shock Absorbers (kyb_shock.sqlite) — safety_sensitive=TRUE
    kcon = sqlite3.connect(str(paths["raw/sqlite/kyb_shock.sqlite"]))
    k_rows = kcon.execute("SELECT brand, model_raw, year_raw, position, part_number, url FROM fitments").fetchall()
    kyb_kept = 0
    for brand, mraw, yraw, pos, mpn, url in k_rows:
        if NON_EGYPT_KYB_RE.search(mraw or ""):
            continue
        y1, y2, yrs = parse_kyb_year_strict(yraw or "")
        if y1 is None or yrs is None:
            continue
        short_model = clean_kyb_model_label(mraw or "")
        ok, fam_slug = passes_egypt_gate(brand or "", short_model, y2 or y1)
        if not ok:
            continue
        mn = norm_mpn(mpn or "")
        if not mn or mn in KYB_SCRAPED_FOOTNOTE_MPNS:
            continue
        if is_non_egypt_fitment(short_model, mraw or ""):
            continue
        pid = f"kyb:{mn}"
        pos_ar = "أمامي" if (pos or "").lower() == "front" else ("خلفي" if (pos or "").lower() == "rear" else "")
        if pid not in pg_rows:
            pg_rows[pid] = (
                pid, fam_slug, "suspension_steering", "shock_absorber", "shock_absorber",
                f"KYB {mpn} Shock Absorber ({(pos or '').title()})",
                f"مساعدين كايابا ياباني {pos_ar} KYB {mpn}".strip(),
                (pos or "").title(), "Official KYB Europe 2022 Shock Absorber Catalog",
                "قطعة أمان وعفشة: تأكد من رقم الشاسيه أو طابق المساعد القديم مع الفني قبل التركيب.",
                True, "manufacturer_catalog", "kyb_catalog",
            )
            pn_rows.append((pid, "KYB", mpn, mn, "aftermarket", "manufacturer_catalog", 95, url or "", "KYB 2022 official catalog"))
        fit_rows.append((
            pid, None, (brand or "").title(), short_model, yrs, y1, y2, "",
            _family_region(fam_slug),
            mpn, "manufacturer_catalog", True, "donor", model_popularity(brand or "", short_model),
            url or "", f"KYB 2022 {(pos or '').title()} shock fitment",
        ))
        kyb_kept += 1
    kcon.close()

    # 4. KYB 2022 Coil Springs (kyb_spring.sqlite, 9,540 raw rows) — strictly Egypt-filtered, safety_sensitive=TRUE
    scon = sqlite3.connect(str(paths["raw/sqlite/kyb_spring.sqlite"]))
    s_rows = scon.execute("SELECT brand, model_raw, year_raw, position, part_number, url FROM fitments").fetchall()
    kyb_spring_kept = 0
    for brand, mraw, yraw, pos, mpn, url in s_rows:
        if NON_EGYPT_KYB_RE.search(mraw or ""):
            continue
        y1, y2, yrs = parse_kyb_year_strict(yraw or "")
        if y1 is None or yrs is None:
            continue
        short_model = clean_kyb_model_label(mraw or "")
        ok, fam_slug = passes_egypt_gate(brand or "", short_model, y2 or y1)
        if not ok:
            continue
        mn = norm_mpn(mpn or "")
        if not mn:
            continue
        pid = f"kyb-spring:{mn}"
        pos_ar = "أمامي" if (pos or "").lower() == "front" else ("خلفي" if (pos or "").lower() == "rear" else "")
        if pid not in pg_rows:
            pg_rows[pid] = (
                pid, fam_slug, "suspension_steering", "coil_spring", "shock_absorber",
                f"KYB {mpn} Coil Spring ({(pos or '').title()})",
                f"يايات (سوست) كايابا ياباني {pos_ar} KYB {mpn}".strip(),
                (pos or "").title(), "Official KYB Europe 2022 Coil Spring Catalog",
                "قطعة أمان وعفشة: تأكد من رقم الشاسيه أو طابق السوستة القديمة مع الفني قبل التركيب.",
                True, "manufacturer_catalog", "kyb_catalog",
            )
            pn_rows.append((pid, "KYB", mpn, mn, "aftermarket", "manufacturer_catalog", 95, url or "", "KYB 2022 coil spring official catalog"))
        fit_rows.append((
            pid, None, (brand or "").title(), short_model, yrs, y1, y2, "",
            _family_region(fam_slug),
            mpn, "manufacturer_catalog", True, "donor", model_popularity(brand or "", short_model),
            url or "", f"KYB 2022 {(pos or '').title()} coil spring fitment",
        ))
        kyb_spring_kept += 1
    scon.close()

    unique_pn = list({(r[0], r[1], r[3], r[4]): r for r in pn_rows}.values())
    unique_fit = list({(r[0], r[2], r[3], r[4], r[12]): r for r in fit_rows}.values())

    with psycopg.connect(os.environ["DATABASE_URL"]) as conn:
        with conn.cursor() as cur:
            # Remove any mis-prefixed mann:NGK* rows from prior run before upserting clean brand prefixes
            cur.execute("DELETE FROM carzbot_v2.part_groups WHERE id LIKE 'mann:NGK%' OR id LIKE 'mann:BOSCH%' OR id LIKE 'mann:DENSO%'")

            # CRITICAL GUARD: Snapshot already-curated/quarantined part_group IDs so nightly Bronze sync NEVER
            # re-inserts old '2014–present' (year_to=2027) Corolla CU1919/DCF805A rows, old '2004–present' Sportage
            # KYB rows, Arabic model_en titles, or overwrites cleaned name_en/category on locked part_groups!
            locked_pg_ids = {
                r[0]
                for r in cur.execute(
                    "SELECT id FROM carzbot_v2.part_groups WHERE active = FALSE OR COALESCE(source_proof, '') <> ''"
                ).fetchall()
            }
            fresh_pg_rows = [v for k, v in pg_rows.items() if k not in locked_pg_ids]
            fresh_pn_rows = [r for r in unique_pn if r[0] not in locked_pg_ids]
            fresh_fit_rows = [
                r for r in unique_fit
                if r[0] not in locked_pg_ids and not re.search(r"[\u0600-\u06FF]", str(r[3] or ""))
            ]

            if fresh_pg_rows:
                cur.executemany(
                    """
                    INSERT INTO carzbot_v2.part_groups
                      (id, family_slug, system_slug, category, photo_category, name_en, name_ar,
                       position, specs, warnings, safety_sensitive, best_tier, source_kind, updated_at)
                    VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s, now())
                    ON CONFLICT (id) DO UPDATE SET
                      name_en = EXCLUDED.name_en,
                      name_ar = EXCLUDED.name_ar,
                      category = EXCLUDED.category,
                      system_slug = EXCLUDED.system_slug,
                      source_kind = EXCLUDED.source_kind,
                      safety_sensitive = carzbot_v2.part_groups.safety_sensitive OR EXCLUDED.safety_sensitive,
                      updated_at = now()
                      -- Preserves Phase 1 quarantine governance (active, verification_status, quarantine_reason, source_proof)
                    """,
                    fresh_pg_rows,
                )
            if fresh_pn_rows:
                cur.executemany(
                    """
                    INSERT INTO carzbot_v2.part_numbers
                      (part_group_id, brand, mpn, mpn_norm, kind, confidence_tier, brand_rank, source_url, notes)
                    VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s)
                    ON CONFLICT (part_group_id, brand, mpn_norm, kind) DO NOTHING
                    """,
                    fresh_pn_rows,
                )
            if fresh_fit_rows:
                cur.executemany(
                    """
                    INSERT INTO carzbot_v2.vehicle_fitments
                      (part_group_id, vehicle_id, brand_en, model_en, years_label, year_from, year_to,
                       engine_spec, region, shared_number, confidence_tier, is_egypt_market,
                       fitment_role, egypt_rank_score, source_url, notes)
                    VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s)
                    ON CONFLICT (part_group_id, brand_en, model_en, years_label, fitment_role) DO NOTHING
                    """,
                    fresh_fit_rows,
                )
        conn.commit()

    res = {
        "bronze_part_groups": len(fresh_pg_rows),
        "bronze_part_numbers": len(fresh_pn_rows),
        "bronze_fitments": len(fresh_fit_rows),
        "locked_skipped": len(locked_pg_ids),
        "registry_kept": reg_kept,
        "denso_kept": denso_kept,
        "kyb_shock_kept": kyb_kept,
        "kyb_spring_kept": kyb_spring_kept,
    }
    logger.info("Ingested Egypt-filtered Bronze catalogs: %s", res)
    return res


@task(name="sync-typesense-zero-downtime")
def sync_typesense_live_index() -> dict[str, Any]:
    logger = get_run_logger()
    ts_url = "http://typesense:8108"
    ts_headers = {"X-TYPESENSE-API-KEY": os.environ["TYPESENSE_API_KEY"]}
    coll_name = f"carzbot_parts_{int(time.time())}"

    schema = {
        "name": coll_name,
        "fields": [
            {"name": "id", "type": "string"},
            {"name": "family_slug", "type": "string", "facet": True},
            {"name": "system_slug", "type": "string", "facet": True},
            {"name": "category", "type": "string", "facet": True},
            {"name": "photo_category", "type": "string"},
            {"name": "source_kind", "type": "string", "facet": True},
            {"name": "best_tier", "type": "string"},
            {"name": "name_ar", "type": "string", "locale": "ar"},
            {"name": "name_en", "type": "string"},
            {"name": "specs", "type": "string"},
            {"name": "warnings", "type": "string"},
            {"name": "oem_numbers", "type": "string[]"},
            {"name": "aftermarket_mpns", "type": "string[]"},
            {"name": "part_brands", "type": "string[]", "facet": True},
            {"name": "vehicles", "type": "string[]"},
            {"name": "vehicles_ar", "type": "string[]", "locale": "ar"},
            {"name": "vehicle_brands", "type": "string[]", "facet": True},
            {"name": "top_donors_json", "type": "string", "index": False},
            {"name": "top_reps_json", "type": "string", "index": False},
            {"name": "safety_sensitive", "type": "bool", "facet": True},
            {"name": "egypt_top_score", "type": "int32"},
        ],
        "default_sorting_field": "egypt_top_score",
    }

    r = httpx.post(f"{ts_url}/collections", headers=ts_headers, json=schema, timeout=15)
    r.raise_for_status()

    # Register native Typesense multi-way Egyptian Arabic <-> English automotive & brand synonyms!
    ts_synonyms: dict[str, list[str]] = {
        "syn_oil_filter": ["فلتر زيت", "فلتر الزيت", "oil filter", "oil_filter"],
        "syn_air_filter": ["فلتر هواء", "فلتر هوا", "air filter", "air_filter"],
        "syn_cabin_filter": ["فلتر تكييف", "فلتر مكيف", "فلتر صالون", "cabin filter", "pollen filter"],
        "syn_fuel_filter": ["فلتر بنزين", "فلتر وقود", "fuel filter"],
        "syn_spark_plug": ["بوجيهات", "بوجيه", "بواجي", "spark plug", "spark plugs"],
        "syn_ignition_coil": ["موبينة", "مباين", "بوبينة", "كويل", "ignition coil"],
        "syn_brake_pad": ["تيل فرامل", "تيل", "brake pad", "brake pads"],
        "syn_brake_disc": ["طنابير", "طنبورة", "brake disc", "brake rotor"],
        "syn_shock": ["مساعدين", "مساعد", "بطاحات", "shock absorber", "strut"],
        "syn_control_arm": ["مقصات", "مقص", "جلب مقصات", "control arm"],
        "syn_stab_link": ["تيش ميزان", "تياش ميزان", "مسمار ميزان", "stabilizer link"],
        "syn_bearing": ["رمان بلي", "بلي عجل", "صرة عجل", "wheel bearing"],
        "syn_alternator": ["دينامو", "مولد شحن", "alternator"],
        "syn_starter": ["مارش", "بادئ حركة", "starter", "starter motor"],
        "syn_water_pump": ["طرمبة مية", "طرمبة مياه", "طلمبة مية", "water pump"],
        "syn_thermostat": ["ثرموستات", "ترموستات", "كوعة مية", "thermostat"],
        "syn_radiator": ["ردياتير", "رادياتير", "radiator"],
        "syn_cv_joint": ["كوبلن", "كبالن", "كوبلن خارجي", "cv joint"],
        "syn_clutch": ["دبرياج", "طقم دبرياج", "ديسك واسطوانة", "clutch kit", "clutch"],
        "syn_timing": ["سير كاتينة", "كاتينة", "طقم كاتينة", "timing belt", "timing chain"],
        "syn_dsg_cvt": ["فلتر فتيس", "فلتر زيت فتيس", "زيت فتيس", "transmission filter", "dsg", "cvt"],
        "syn_condenser": ["سربنتينة تكييف", "مكثف تكييف", "كوندنسر", "condenser"],
        "syn_compressor": ["كمبريسور تكييف", "كمبروسر", "ac compressor"],
        "syn_fuel_pump": ["طرمبة بنزين", "طلمبة بنزين", "fuel pump"],
        "syn_o2_sensor": ["حساس شكمان", "حساس اكسجين", "oxygen sensor", "lambda"],
        "syn_clutch": ["دبرياج", "طقم دبرياج", "clutch kit"],
        "syn_wiper": ["مساحات", "مساحات زجاج", "wiper"],
        "syn_belt": ["سير مجموعة", "سير كاتينة", "drive belt", "timing belt"],
        "syn_chevrolet": ["شيفروليه", "شفروليه", "chevrolet"],
        "syn_fiat": ["فيات", "fiat"],
        "syn_peugeot": ["بيجو", "peugeot"],
        "syn_citroen": ["سيتروين", "ستروين", "citroen"],
        "syn_opel": ["اوبل", "أوبل", "opel"],
        "syn_honda": ["هوندا", "honda"],
        "syn_mitsubishi": ["ميتسوبيشي", "متسوبيشي", "mitsubishi"],
        "syn_suzuki": ["سوزوكي", "suzuki"],
        "syn_byd": ["بي واي دي", "byd"],
        "syn_changan": ["شانجان", "changan"],
        "syn_haval": ["هافال", "haval"],
        "syn_hyundai": ["هيونداي", "هونداي", "hyundai"],
        "syn_kia": ["كيا", "kia"],
        "syn_toyota": ["تويوتا", "toyota"],
        "syn_nissan": ["نيسان", "nissan"],
        "syn_renault": ["رينو", "renault"],
        "syn_geely": ["جيلي", "geely"],
        "syn_chery": ["شيري", "chery"],
        "syn_jetour": ["جيتور", "jetour"],
        "syn_mg": ["ام جي", "إم جي", "mg"],
        "syn_vw": ["فولكس", "فولكس فاجن", "volkswagen", "vw"],
        "syn_skoda": ["سكودا", "skoda"],
    }

    # Merge live dynamic aliases & synonym groups from Neon `carzbot_v2.vehicle_aliases` (zero code deploy needed!)
    db_brand_aliases: dict[str, list[str]] = {k: list(v) for k, v in ARABIC_BRAND_ALIASES.items()}
    db_model_dict: dict[str, list[str]] = {k: list(v) for k, v in ARABIC_MODEL_ALIASES}
    try:
        with psycopg.connect(os.environ["DATABASE_URL"]) as aconn:
            for akind, ckey, aval in aconn.execute(
                "SELECT alias_kind, canonical_key, alias_value FROM carzbot_v2.vehicle_aliases WHERE active = TRUE"
            ).fetchall():
                k_low = str(ckey).strip().lower()
                v_clean = str(aval).strip()
                if not k_low or not v_clean:
                    continue
                if akind == "brand":
                    db_brand_aliases.setdefault(k_low, [])
                    if v_clean not in db_brand_aliases[k_low]:
                        db_brand_aliases[k_low].append(v_clean)
                elif akind == "model":
                    db_model_dict.setdefault(k_low, [])
                    if v_clean not in db_model_dict[k_low]:
                        db_model_dict[k_low].append(v_clean)
                elif akind == "synonym_group":
                    syn_key = re.sub(r"[^a-z0-9_]", "_", k_low)[:60]
                    ts_synonyms.setdefault(syn_key, [])
                    if v_clean not in ts_synonyms[syn_key]:
                        ts_synonyms[syn_key].append(v_clean)
    except Exception as exc:
        logger.warning("Dynamic vehicle_aliases load skipped (using built-in defaults): %s", exc)
    db_model_aliases = list(db_model_dict.items())

    for syn_id, words in ts_synonyms.items():
        if len(words) < 2:
            continue
        httpx.put(
            f"{ts_url}/collections/{coll_name}/synonyms/{syn_id}",
            headers=ts_headers,
            json={"synonyms": words},
            timeout=10,
        ).raise_for_status()

    docs = []
    with psycopg.connect(os.environ["DATABASE_URL"]) as conn:
        # Load active human curated_overrides so they ALWAYS win over automated ETL!
        overrides: dict[str, list[tuple[str, dict]]] = {}
        for pg_id, otype, payload in conn.execute(
            "SELECT part_group_id, override_type, payload FROM carzbot_v2.curated_overrides WHERE active = TRUE"
        ).fetchall():
            overrides.setdefault(pg_id, []).append((otype, payload or {}))

        # Preload top 10 Egypt-ranked fitments with BRAND DIVERSITY CAP (first 5 rows = 5 distinct Egypt brands!)
        raw_fits: dict[str, list[dict]] = {}
        for pg_id, b, m, yrs, reg, sh, tier, score, role in conn.execute(
            """
            SELECT part_group_id, brand_en, model_en, years_label, region, shared_number,
                   confidence_tier, egypt_rank_score, fitment_role
            FROM carzbot_v2.vehicle_fitments
            WHERE is_egypt_market = TRUE
            ORDER BY part_group_id, egypt_rank_score DESC, fitment_role ASC
            """
        ).fetchall():
            lst = raw_fits.setdefault(pg_id, [])
            if len(lst) < 25:
                lst.append({
                    "brand": b, "model": m, "years": yrs or "—",
                    "region": reg, "sharedNumber": sh, "tier": tier,
                    "score": int(score), "role": role,
                })

        fit_map: dict[str, list[dict]] = {}
        for pg_id, items in raw_fits.items():
            diverse: list[dict] = []
            overflow: list[dict] = []
            seen_brands: set[str] = set()
            for item in items:
                bk = item["brand"].lower().strip()
                if len(diverse) < 5 and bk not in seen_brands:
                    seen_brands.add(bk)
                    diverse.append(item)
                else:
                    overflow.append(item)
            fit_map[pg_id] = (diverse + overflow)[:10]

        rep_map: dict[str, list[dict]] = {}
        for pg_id, b, mpn, kind, tier, url, notes in conn.execute(
            """
            SELECT part_group_id, brand, mpn, kind, confidence_tier, source_url, notes
            FROM carzbot_v2.part_numbers
            ORDER BY part_group_id, brand_rank DESC, kind ASC
            """
        ).fetchall():
            lst = rep_map.setdefault(pg_id, [])
            if len(lst) < 8:
                lst.append({
                    "brand": b, "mpn": mpn, "kind": kind,
                    "tier": tier, "sourceUrl": url, "notes": notes,
                })

        rows = conn.execute(
            """
            SELECT
              pg.id, pg.family_slug, pg.system_slug, pg.category, pg.photo_category,
              pg.source_kind, pg.best_tier, pg.name_ar, pg.name_en, pg.specs, pg.warnings,
              pg.safety_sensitive,
              COALESCE(array_agg(DISTINCT pn.mpn) FILTER (WHERE pn.kind = 'oem'), '{}') AS oems,
              COALESCE(array_agg(DISTINCT pn.mpn) FILTER (WHERE pn.kind = 'aftermarket'), '{}') AS mpns,
              COALESCE(array_agg(DISTINCT pn.brand), '{}') AS pbrands,
              COALESCE(array_agg(DISTINCT (vf.brand_en || ' ' || vf.model_en)) FILTER (WHERE vf.is_egypt_market), '{}') AS vehs,
              COALESCE(array_agg(DISTINCT vf.brand_en) FILTER (WHERE vf.is_egypt_market), '{}') AS vbrands,
              COALESCE(MAX(vf.egypt_rank_score), 50) AS top_score
            FROM carzbot_v2.part_groups pg
            JOIN carzbot_v2.families f ON f.slug = pg.family_slug
            LEFT JOIN carzbot_v2.part_numbers pn ON pn.part_group_id = pg.id
            LEFT JOIN carzbot_v2.vehicle_fitments vf ON vf.part_group_id = pg.id
            WHERE pg.active = TRUE AND f.active = TRUE
            GROUP BY pg.id
            """
        ).fetchall()

        suppressed_count = 0
        for row in rows:
            (pid, fslug, sslug, cat, pcat, skind, btier, nar, nen, specs, warn, safety,
             oems, mpns, pbrands, vehs, vbrands, top_score) = row

            ovs = overrides.get(pid, [])
            if any(ot == "suppress" for ot, _ in ovs):
                suppressed_count += 1
                continue

            pin_boost = 0
            for ot, pl in ovs:
                if ot == "pin_top":
                    pin_boost = 60
                elif ot == "edit_arabic" and pl.get("name_ar"):
                    nar = str(pl["name_ar"])

            boost = 35 if skind == "phase4_egypt_core" else (25 if skind in ("master_family", "admin_manual") else (20 if skind == "llm_approved" else (8 if skind in ("mann_catalog", "ngk_catalog", "bosch_catalog") else 0)))
            vehs_clean = [x for x in (vehs or []) if x][:40]
            vbrands_clean = [x for x in (vbrands or []) if x][:20]
            vehs_ar = build_arabic_vehicle_aliases(vehs_clean, vbrands_clean, db_brand_aliases, db_model_aliases)

            docs.append({
                "id": pid,
                "family_slug": fslug,
                "system_slug": sslug,
                "category": cat,
                "photo_category": pcat or cat,
                "source_kind": skind,
                "best_tier": btier or "shared_oe_cross_ref",
                "name_ar": nar or "",
                "name_en": nen or "",
                "specs": specs or "",
                "warnings": warn or "",
                "oem_numbers": [x for x in (oems or []) if x][:30],
                "aftermarket_mpns": [x for x in (mpns or []) if x][:30],
                "part_brands": [x for x in (pbrands or []) if x][:20],
                "vehicles": vehs_clean,
                "vehicles_ar": vehs_ar,
                "vehicle_brands": vbrands_clean,
                "top_donors_json": json.dumps(fit_map.get(pid, []), ensure_ascii=False),
                "top_reps_json": json.dumps(rep_map.get(pid, []), ensure_ascii=False),
                "safety_sensitive": bool(safety),
                "egypt_top_score": int(top_score) + boost + pin_boost,
            })

    chunk_size = 500
    imported = 0
    for i in range(0, len(docs), chunk_size):
        payload = "\n".join(json.dumps(d, ensure_ascii=False) for d in docs[i:i + chunk_size])
        imp = httpx.post(
            f"{ts_url}/collections/{coll_name}/documents/import?action=upsert",
            headers={**ts_headers, "Content-Type": "text/plain"},
            content=payload.encode("utf-8"),
            timeout=60,
        )
        imp.raise_for_status()
        imported += len(docs[i:i + chunk_size])

    alias = httpx.put(
        f"{ts_url}/aliases/carzbot_parts_live",
        headers=ts_headers,
        json={"collection_name": coll_name},
        timeout=15,
    )
    alias.raise_for_status()

    all_colls = httpx.get(f"{ts_url}/collections", headers=ts_headers, timeout=15).json()
    dropped = []
    for c in all_colls:
        cname = c.get("name", "")
        if cname.startswith("carzbot_parts_") and cname != coll_name:
            httpx.delete(f"{ts_url}/collections/{cname}", headers=ts_headers, timeout=15)
            dropped.append(cname)

    logger.info(
        "Typesense live alias 'carzbot_parts_live' -> %s (%d docs, suppressed=%d, dropped=%s)",
        coll_name, imported, suppressed_count, dropped,
    )
    return {"collection": coll_name, "indexed_docs": imported, "suppressed": suppressed_count, "dropped": dropped}


@task(name="automotive-safety-and-hygiene-gate")
def run_quality_gate() -> dict[str, Any]:
    """
    HARD-FAILING 9-Check Automotive Safety & Hygiene Gate.
    Halts Typesense live alias swap immediately if ANY safety, diesel, body-style,
    generation-bleed, KYB-footnote, VGV-Russian, provenance, or PII invariant is > 0!
    """
    logger = get_run_logger()
    with psycopg.connect(os.environ["DATABASE_URL"]) as conn:
        checks = conn.execute(
            """
            SELECT
              -- 1. Active DENSO diesel-only parts (DCRI/DCRP/DCRS/DG glow plugs / common rail)
              (SELECT count(*)::int FROM carzbot_v2.part_groups
                 WHERE active = TRUE AND (
                   id ~* '^denso:(dcri|dcrp|dcrs|dg)'
                   OR category = 'glow_plug'
                   OR name_en ~* '(glow plug|common rail|high-pressure pump|pressure control valve)'
                 )) AS denso_diesel_active,

              -- 2. Active passenger-car diesel OR LPG/CNG fitments (preserving commercial pickups/vans)
              (SELECT count(*)::int FROM carzbot_v2.vehicle_fitments vf
                 JOIN carzbot_v2.part_groups pg ON pg.id = vf.part_group_id
                 WHERE pg.active = TRUE AND (
                   (
                     (vf.model_en || ' ' || COALESCE(vf.engine_spec, '')) ~* '\\m(tdi|bluetdi|gtd|2\\.0\\s*td|crdi|hdi|bluehdi|buehdi|dci|cdti|d-?4d|diesel|jtd|jtdm|multijet|tdci|sdi|dti|di-d|i-ctdi|i-dtec|ddis)\\M'
                     AND NOT ((vf.model_en || ' ' || COALESCE(vf.engine_spec, '')) ~* '\\m(hilux|hiace|land\\s*cruiser|prado|fortuner|doblo|fiorino|ducato|boxer|jumper|partner|berlingo|kangoo|l200|triton|navara|d-?max|sprinter|crafter|transporter|caddy|master|trafic|movano|vivaro)\\M')
                   )
                   OR (vf.model_en || ' ' || COALESCE(vf.engine_spec, '')) ~* '\\m(lpg|cng|bi[\\s-]?fuel|bifuel|gpl|natural\\s*power|ecofuel|tgi|g-?tec|g-?tron|multifuel)\\M'
                 )) AS diesel_or_lpg_fits,

              -- 3. Active non-Egypt European body styles on passenger cars
              (SELECT count(*)::int FROM carzbot_v2.vehicle_fitments vf
                 JOIN carzbot_v2.part_groups pg ON pg.id = vf.part_group_id
                 WHERE pg.active = TRUE
                   AND vf.model_en ~* '\\m(suv\\s*van|van|estate|combi|kombi|avant|variant|cabriolet|cabrio|convertible|sportwagon|pick-?up|tourer|touring|break|sw|kasten|box|cargo|allroad|alltrack|sportsvan|megane\\s*cc)\\M'
                   AND NOT (vf.model_en ~* '\\m(hilux|hiace|doblo|fiorino|ducato|boxer|jumper|partner|berlingo|kangoo|l200|n300|bolden|vx7)\\M')
                 ) AS eu_body_style_fits,

              -- 4. Active scraped-footnote 7-digit KYB codes OR misparsed cross-brand models
              (SELECT count(*)::int FROM carzbot_v2.part_groups pg
                 WHERE pg.active = TRUE AND (
                   EXISTS (
                     SELECT 1 FROM carzbot_v2.part_numbers pn
                     WHERE pn.part_group_id = pg.id
                       AND pn.brand ILIKE 'kyb%%'
                       AND pn.mpn_norm IN ('3247031','3257002','3348341','3358081','3358082','3434201','3444592','3480311','3491373','5533652')
                   )
                   OR EXISTS (
                     SELECT 1 FROM carzbot_v2.vehicle_fitments vf
                     WHERE vf.part_group_id = pg.id
                       AND (
                         (vf.brand_en ILIKE 'skoda' AND vf.model_en ~* 'fortwo|toledo')
                         OR (pg.family_slug = 'hyundai-kia' AND vf.brand_en ILIKE 'renault' AND vf.model_en ~* 'twingo')
                       )
                   )
                 )) AS bad_kyb_or_misparsed,

              -- 5. Active spin-on oil filters linked to cartridge-housing engines (Tucson NX4 2021+, Sportage NQ5 2022+)
              --    OR MANN W 610/3 linked to ANY Hyundai/Kia vehicle
              (SELECT count(*)::int FROM carzbot_v2.vehicle_fitments vf
                 JOIN carzbot_v2.part_groups pg ON pg.id = vf.part_group_id
                 WHERE pg.active = TRUE AND pg.category = 'oil_filter' AND (
                   (
                     EXISTS (
                       SELECT 1 FROM carzbot_v2.part_numbers pn
                       WHERE pn.part_group_id = pg.id AND pn.mpn_norm IN ('W81180','W6103','W6107','2630035504','2630035505','MD360935')
                     )
                     AND (
                       (vf.brand_en ILIKE 'hyundai' AND vf.model_en ~* 'tucson' AND (vf.model_en ~* 'nx4' OR COALESCE(vf.year_to, 9999) >= 2022))
                       OR (vf.brand_en ILIKE 'kia' AND vf.model_en ~* 'sportage' AND (vf.model_en ~* 'nq5' OR COALESCE(vf.year_to, 9999) >= 2022))
                     )
                   )
                   OR (
                     EXISTS (
                       SELECT 1 FROM carzbot_v2.part_numbers pn
                       WHERE pn.part_group_id = pg.id AND pn.mpn_norm = 'W6103'
                     )
                     AND lower(vf.brand_en) IN ('hyundai', 'kia')
                   )
                 )) AS oil_filter_housing_hazard,

              -- 6. Active pre-2016 bounded generations with open-ended year_to IS NULL / >= 2021 / present / +
              (SELECT count(*)::int FROM carzbot_v2.vehicle_fitments vf
                 JOIN carzbot_v2.part_groups pg ON pg.id = vf.part_group_id
                 WHERE pg.active = TRUE
                   AND (vf.year_to IS NULL OR vf.year_to >= 2021 OR vf.years_label ~* 'present|\\+')
                   AND (
                     (vf.brand_en ILIKE 'kia' AND vf.model_en ~* 'sportage.*\\m(sl|iii)\\M')
                     OR (vf.brand_en ILIKE 'hyundai' AND vf.model_en ~* '(tucson.*\\m(lm|tl)\\M|\\mix35\\M)')
                     OR (vf.brand_en ILIKE 'skoda' AND vf.model_en ~* 'octavia.*\\m(a5|ii|1z|a7|iii|5e)\\M')
                     OR (vf.brand_en ILIKE 'toyota' AND vf.model_en ~* 'corolla.*\\m(e120|e140|e150|e170|e180)\\M')
                     OR (vf.brand_en ILIKE 'nissan' AND vf.model_en ~* 'sunny.*\\m(n16|b15)\\M')
                     OR (vf.brand_en ILIKE 'hyundai' AND vf.model_en ~* 'elantra.*\\m(md|ud|v)\\M')
                     OR (vf.brand_en ILIKE 'kia' AND vf.model_en ~* 'cerato.*\\m(td|yd|k3|ii|iii)\\M')
                     OR (vf.brand_en ILIKE 'mitsubishi' AND vf.model_en ~* 'lancer.*\\m(cs|cy|vii|viii|shark|puma|booma)\\M')
                   )) AS generation_bleed_fits,

              -- 7. Active VGV Russian/Cyrillic/GLONASS rows OR safety_sensitive=TRUE on non-safety stickers/bolts/clips
              (SELECT count(*)::int FROM carzbot_v2.part_groups pg
                 WHERE pg.active = TRUE AND (
                   pg.name_en ~ '[А-Яа-яЁё]' OR pg.name_ar ~ '[А-Яа-яЁё]' OR COALESCE(pg.specs, '') ~ '[А-Яа-яЁё]'
                   OR pg.name_en ~* '(glonass|russian)'
                   OR (pg.family_slug = 'vgv' AND pg.safety_sensitive = TRUE AND pg.name_en ~* '\\m(label|sticker|mark|decal|e-clip|hollow bolt|blanking cap|trim cover|wrench|jack)\\M')
                 )) AS vgv_russian_or_misflagged_safety,

              -- 8. Active part_groups missing verified_primary or source_proof
              (SELECT count(*)::int FROM carzbot_v2.part_groups pg
                 WHERE pg.active = TRUE AND (
                   pg.verification_status <> 'verified_primary'
                   OR COALESCE(trim(pg.source_proof), '') = ''
                 )) AS unverified_or_unproven,

              -- 9. Active PII phone or email leaks
              (SELECT count(*)::int FROM carzbot_v2.part_groups pg
                 WHERE pg.active = TRUE AND (
                   pg.name_ar ~ '01[0125][0-9]{8}' OR COALESCE(pg.specs, '') ~ '01[0125][0-9]{8}'
                   OR COALESCE(pg.warnings, '') ~ '01[0125][0-9]{8}'
                   OR pg.name_ar ~ '[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,}'
                   OR COALESCE(pg.specs, '') ~ '[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,}'
                 )) AS pii_leaks,

              -- 10. Active Agent 6 transitive auto-links (must remain 0 forever)
              (SELECT count(*)::int FROM carzbot_v2.vehicle_fitments vf
                 JOIN carzbot_v2.part_groups pg ON pg.id = vf.part_group_id
                 WHERE pg.active = TRUE AND vf.notes ILIKE '%%Auto-linked bidirectional cross-ref%%') AS agent6_links,

              -- Operational floor metrics
              (SELECT count(*)::int FROM carzbot_v2.families WHERE active = TRUE) AS active_families,
              (SELECT count(*)::int FROM carzbot_v2.egypt_vehicles WHERE active = TRUE) AS active_vehicles,
              (SELECT count(*)::int FROM carzbot_v2.part_groups WHERE active = TRUE) AS active_part_groups
            """
        ).fetchone()

    report = {
        "denso_diesel_active": checks[0],
        "diesel_or_lpg_fits": checks[1],
        "eu_body_style_fits": checks[2],
        "bad_kyb_or_misparsed": checks[3],
        "oil_filter_housing_hazard": checks[4],
        "generation_bleed_fits": checks[5],
        "vgv_russian_or_misflagged_safety": checks[6],
        "unverified_or_unproven": checks[7],
        "pii_leaks": checks[8],
        "agent6_links": checks[9],
        "active_families": checks[10],
        "active_vehicles": checks[11],
        "active_part_groups": checks[12],
    }

    zero_tolerance = [
        "denso_diesel_active",
        "diesel_or_lpg_fits",
        "eu_body_style_fits",
        "bad_kyb_or_misparsed",
        "oil_filter_housing_hazard",
        "generation_bleed_fits",
        "vgv_russian_or_misflagged_safety",
        "unverified_or_unproven",
        "pii_leaks",
        "agent6_links",
    ]
    failures = {k: report[k] for k in zero_tolerance if report[k] > 0}
    if failures:
        raise RuntimeError(f"HARD QUALITY GATE BLOCKED TYPESENSE SWAP — non-zero safety/hygiene defects: {failures}")

    assert report["active_families"] >= 14, f"Quality Gate FAIL: active families dropped ({report['active_families']})"
    assert report["active_vehicles"] >= 180, f"Quality Gate FAIL: active vehicles dropped ({report['active_vehicles']})"
    assert report["active_part_groups"] >= 2000, f"Quality Gate FAIL: active part_groups dropped ({report['active_part_groups']})"
    logger.info("Hard 9-Check Automotive Safety & Hygiene Gate PASSED 100%%: %s", report)
    return report


@flow(name="carzbot-bronze-to-silver-sync")
def carzbot_bronze_to_silver_sync(trigger_kind: str = "scheduled") -> dict[str, Any]:
    fid = str(getattr(flow_run, "id", "") or "")
    run_id, t0 = start_agent_run("nightly-egypt-sync", "bronze_master_families", trigger_kind, fid)
    try:
        paths = download_s3_bronze()
        master = load_egypt_master_families(paths)
        bronze = ingest_egypt_filtered_bronze_catalogs(paths, master["gatekeeper"])
        gate = run_quality_gate()
        ts = sync_typesense_live_index()
        summary = {
            "completed_at_utc": datetime.now(timezone.utc).isoformat(),
            "master": master["stats"],
            "bronze_egypt_filtered": bronze,
            "quality_gate": gate,
            "typesense": ts,
        }
        finish_agent_run(
            run_id,
            t0,
            status="succeeded",
            records_read=master["stats"]["fitments"] + bronze["bronze_fitments"],
            records_written=ts["indexed_docs"],
            records_quarantined=0,
            summary=summary,
            source_updates=[
                ("bronze_master_families", "succeeded", master["stats"]["egypt_vehicles"]),
                ("bronze_vgv_factory", "succeeded", master["stats"]["master_and_vgv_groups"]),
                ("bronze_verified_registry", "succeeded", bronze["registry_kept"]),
                ("bronze_denso_eu", "succeeded", bronze["denso_kept"]),
                ("bronze_kyb_shocks_springs", "succeeded", bronze["kyb_shock_kept"] + bronze["kyb_spring_kept"]),
            ],
        )
        print("=== CARZBOT 2.0 PIPELINE SUMMARY ===")
        print(json.dumps(summary, indent=2, ensure_ascii=False))
        return summary
    except Exception as exc:
        finish_agent_run(
            run_id,
            t0,
            status="failed",
            error_message=str(exc),
            source_updates=[("bronze_master_families", "failed", 0)],
        )
        raise


if __name__ == "__main__":
    carzbot_bronze_to_silver_sync(trigger_kind="manual")
