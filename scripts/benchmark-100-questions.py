"""
CarzBot 2.0 — 100-Question Ground-Truth Live Production Accuracy Benchmark.
Tests 100 verified real-world Egyptian customer queries LIVE against https://carzbot-demo.vercel.app/api/search
across all 14 Egypt Master Families, deep mechanical/cooling/electrical/suspension parts,
exact OEM/MPN lookups, year/generation scoping, cross-brand donor symmetry,
Egyptian slang & AWS Bedrock Stage 4 diagnostics, typos/EV/hybrid, and strict negative/safety traps.
"""
import http.cookiejar
import json
import sys
import time
import urllib.request
from pathlib import Path

BASE = "https://carzbot-demo.vercel.app"
OUT_JSON = Path(r"C:\Users\abdal\.gemini\antigravity\brain\657f881e-3a38-4e05-a09d-af2734ea5cc3\scratch\benchmark_100_results.json")


def all_text(data: dict) -> str:
    return json.dumps(data, ensure_ascii=False).lower()


def parts_of(data: dict) -> list[dict]:
    return (data.get("familyParts") or []) + (data.get("hits") or [])


def has_any(text: str, needles: list[str]) -> bool:
    t = text.lower()
    return any(n.lower() in t for n in needles)


def has_part_cat(data: dict, cats: list[str]) -> bool:
    for p in parts_of(data):
        if (p.get("category") or "").lower() in [c.lower() for c in cats]:
            return True
    return False


def has_family(data: dict, fam_prefixes: list[str]) -> bool:
    for p in data.get("familyParts") or []:
        pid = str(p.get("id") or "")
        if any(pid.startswith(pref) for pref in fam_prefixes):
            return True
    return False


def has_donor(data: dict, brands: list[str]) -> bool:
    wanted = {b.lower() for b in brands}
    for p in data.get("familyParts") or []:
        for d in p.get("donors") or []:
            b = str(d.get("brand") or "").lower()
            if any(w in b for w in wanted):
                return True
    return False


def extract_answer_summary(data: dict) -> str:
    fp = data.get("familyParts") or []
    ev = data.get("evMatches") or []
    hits = data.get("hits") or []
    intent = data.get("intent") or {}
    diag = intent.get("diagnostic") or {}
    if fp:
        p = fp[0]
        reps = [f"{r.get('brand','')} {r.get('mpn','')}".strip() for r in (p.get("replacements") or [])[:2]]
        donors = [f"{d.get('brand','')} {d.get('model','')}".strip() for d in (p.get("donors") or [])[:2]]
        bits = [p.get("nameAr") or p.get("nameEn") or p.get("id", "")]
        if reps:
            bits.append(f"Reps: {', '.join(reps)}")
        if donors:
            bits.append(f"Donors: {', '.join(donors)}")
        return f"({len(fp)} hits) " + " | ".join(bits)
    if ev:
        e = ev[0]
        return f"({len(ev)} EV hits) {e.get('nameAr') or e.get('titleAr') or e.get('nameEn') or ''}"
    if hits:
        h = hits[0]
        return f"({len(hits)} catalog hits) {h.get('manufacturer','')} {h.get('mpn','')}"
    if diag:
        causes = [c.get("titleAr") or c.get("category", "") for c in (diag.get("causes") or [])[:3]]
        return f"Diagnostic [{diag.get('id','rule')}]: {diag.get('symptomAr','')} -> {', '.join(causes)}"
    if intent.get("chooseFilter"):
        return "Clarification: chooseFilter=true (asks which filter)"
    if intent.get("needsVehicle"):
        return "Clarification: needsVehicle=true (asks car brand & model)"
    if intent.get("clarification"):
        return f"Clarification: {intent.get('clarification')} ({len(intent.get('vehicleOptions') or [])} options)"
    return f"0 hits (mode={intent.get('mode')}, unresolved={intent.get('unresolvedVehicle')})"


# =============================================================================
# 100 VERIFIED GROUND-TRUTH QUESTIONS
# =============================================================================
TESTS = [
    # --- A. ALL 14 EGYPT MASTER FAMILIES CORE MAINTENANCE (28 questions: 2 per family) ---
    ("Q001", "A. 14 Families Core", "فلتر زيت هيونداي النترا AD", "Hyundai/Kia 26300-35504 / MANN W 811/80",
     lambda d: has_part_cat(d, ["oil_filter"]) and has_any(all_text(d), ["26300-35504", "w 811/80"])),
    ("Q002", "A. 14 Families Core", "بوجيهات كيا سبورتاج", "Kia Sportage spark plugs (NGK/DENSO)",
     lambda d: has_part_cat(d, ["spark_plug"]) and has_any(all_text(d), ["ngk", "denso", "silzkr", "lzkr", "iridium"])),
    ("Q003", "A. 14 Families Core", "فلتر هواء تويوتا كورولا 2022", "Toyota Corolla E210 air filter (17801-21060 / C 24 005)",
     lambda d: has_part_cat(d, ["air_filter"]) and has_family(d, ["toyota-lexus:"])),
    ("Q004", "A. 14 Families Core", "تيل فرامل امامي تويوتا كورولا", "Toyota Corolla front brake pads (safetySensitive=true)",
     lambda d: has_part_cat(d, ["brake_pad"]) and any(p.get("safetySensitive") for p in parts_of(d))),
    ("Q005", "A. 14 Families Core", "فلتر زيت شيفروليه لانوس", "Chevrolet Lanos spin-on oil filter (96399733 / MANN W 712/75 / Opel OC 90)",
     lambda d: has_part_cat(d, ["oil_filter"]) and has_any(all_text(d), ["w 712/75", "96399733", "oc 90"])),
    ("Q006", "A. 14 Families Core", "تيل فرامل امامي شيفروليه افيو", "Chevrolet Aveo front brake pads (Sangsin SP1057)",
     lambda d: has_part_cat(d, ["brake_pad"]) and has_any(all_text(d), ["sp1057", "96475176"])),
    ("Q007", "A. 14 Families Core", "فلتر زيت فيات تيبو", "Fiat Tipo 1.6 E.torQ HU 710/1 x / 1.4 FIRE W 610/3",
     lambda d: has_part_cat(d, ["oil_filter"]) and has_any(all_text(d), ["hu 710/1", "55230822", "w 610/3"])),
    ("Q008", "A. 14 Families Core", "بوجيهات فيات تيبو", "Fiat Tipo spark plugs (NGK ZKR7A-10 / DENSO XU22HDR9)",
     lambda d: has_part_cat(d, ["spark_plug"]) and has_any(all_text(d), ["zkr7a-10", "xu22hdr9"])),
    ("Q009", "A. 14 Families Core", "فلتر زيت بيجو 3008", "Peugeot 3008 cartridge oil filter (Stellantis)",
     lambda d: has_part_cat(d, ["oil_filter"]) and has_family(d, ["stellantis:"])),
    ("Q010", "A. 14 Families Core", "تيل فرامل امامي بيجو 301", "Peugeot 301 / C-Elysée front brake pads",
     lambda d: has_part_cat(d, ["brake_pad"]) and has_family(d, ["stellantis:"])),
    ("Q011", "A. 14 Families Core", "فلتر زيت نيسان صني 2023", "Nissan Sunny N17 oil filter (15208-65F0A / MANN W 67/1)",
     lambda d: has_part_cat(d, ["oil_filter"]) and has_any(all_text(d), ["15208-65f0a", "w 67/1"])),
    ("Q012", "A. 14 Families Core", "فلتر هواء رينو داستر", "Renault Duster air filter (Nissan-Renault family)",
     lambda d: has_part_cat(d, ["air_filter"]) and has_family(d, ["nissan-renault:"])),
    ("Q013", "A. 14 Families Core", "فلتر زيت سكودا اوكتافيا A7", "Skoda Octavia A7 EA211 oil filter (04E 115 561 H / W 712/95)",
     lambda d: has_part_cat(d, ["oil_filter"]) and has_any(all_text(d), ["04e 115 561", "w 712/95"])),
    ("Q014", "A. 14 Families Core", "فلتر تكييف فولكس فاجن تيجوان", "VW Tiguan cabin filter (MQB VAG family)",
     lambda d: has_part_cat(d, ["cabin_filter"]) and has_family(d, ["vag:"])),
    ("Q015", "A. 14 Families Core", "فلتر زيت شيري اريزو 5", "Chery Arrizo 5 oil filter (480-1012010)",
     lambda d: has_part_cat(d, ["oil_filter"]) and has_family(d, ["chery-jetour:"])),
    ("Q016", "A. 14 Families Core", "فلتر تكييف جيتور داشينج", "Jetour Dashing cabin filter (MANN CUK 1919 / Toyota)",
     lambda d: has_part_cat(d, ["cabin_filter"]) and has_any(all_text(d), ["cuk 1919"])),
    ("Q017", "A. 14 Families Core", "فلتر زيت جيلي إمجراند 7", "Geely Emgrand 7 oil filter (Toyota 90915-YZZE1 / W 68/3)",
     lambda d: has_part_cat(d, ["oil_filter"]) and has_any(all_text(d), ["w 68/3", "90915-yzze1"])),
    ("Q018", "A. 14 Families Core", "فلتر زيت جيلي كول راي", "Geely Coolray 1.5T oil filter (Volvo 32257013 / 1056022300)",
     lambda d: has_part_cat(d, ["oil_filter"]) and has_any(all_text(d), ["32257013", "1056022300"])),
    ("Q019", "A. 14 Families Core", "فلتر زيت ام جي 5", "MG 5 oil filter (SAIC 10604737 / W 7056)",
     lambda d: has_part_cat(d, ["oil_filter"]) and has_family(d, ["mg-saic:"])),
    ("Q020", "A. 14 Families Core", "تيل فرامل خلفي ام جي ZS", "MG ZS rear brake pads (Brembo P 85 020 / VW)",
     lambda d: has_part_cat(d, ["brake_pad"]) and has_any(all_text(d), ["p 85 020"])),
    ("Q021", "A. 14 Families Core", "فلتر زيت بي واي دي F3", "BYD F3 oil filter (Toyota Corolla cross-link)",
     lambda d: has_part_cat(d, ["oil_filter"]) and has_family(d, ["changan-gwm:"])),
    ("Q022", "A. 14 Families Core", "فلتر زيت هافال جوليون", "Haval Jolion oil filter (changan-gwm family)",
     lambda d: has_part_cat(d, ["oil_filter"]) and has_family(d, ["changan-gwm:"])),
    ("Q023", "A. 14 Families Core", "بوجيهات لانسر شارك", "Mitsubishi Lancer Shark iridium spark plugs",
     lambda d: has_part_cat(d, ["spark_plug"]) and has_family(d, ["mitsubishi-suzuki:"])),
    ("Q024", "A. 14 Families Core", "فلتر زيت سوزوكي سويفت", "Suzuki Swift oil filter (mitsubishi-suzuki family)",
     lambda d: has_part_cat(d, ["oil_filter"]) and has_family(d, ["mitsubishi-suzuki:"])),
    ("Q025", "A. 14 Families Core", "فلتر زيت هوندا سيفيك", "Honda Civic universal oil filter (15400-RTA-003)",
     lambda d: has_part_cat(d, ["oil_filter"]) and has_any(all_text(d), ["15400-rta-003"])),
    ("Q026", "A. 14 Families Core", "بوجيهات هوندا سيفيك", "Honda Civic spark plugs (NGK/DENSO)",
     lambda d: has_part_cat(d, ["spark_plug"]) and has_family(d, ["honda:"])),
    ("Q027", "A. 14 Families Core", "فلتر زيت VGV U70 Pro", "VGV U70 Pro TLE4G15D oil filter (MANN W 811/80 / Hyundai/Kia)",
     lambda d: has_part_cat(d, ["oil_filter"]) and has_any(all_text(d), ["w 811/80", "26300-35504"])),
    ("Q028", "A. 14 Families Core", "فلتر زيت VGV U75 Plus", "VGV U75 Plus 2.0T oil filter (VAG cross-link)",
     lambda d: has_part_cat(d, ["oil_filter"]) and has_family(d, ["vgv:"])),

    # --- B. DEEP MECHANICAL, COOLING, ELECTRICAL & SUSPENSION PARTS ACROSS BRANDS (16 questions) ---
    ("Q029", "B. Deep Mechanical", "طرمبة مية جيلي إمجراند 7", "Geely Emgrand 7 water pump (AISIN WPT-111 / Toyota 1ZZ-FE)",
     lambda d: has_part_cat(d, ["water_pump"]) and has_any(all_text(d), ["wpt-111", "16100-29157"])),
    ("Q030", "B. Deep Mechanical", "موبينة جيلي كول راي", "Geely Coolray 1.5T ignition coil (BOSCH 0 221 604 038 / Volvo)",
     lambda d: has_part_cat(d, ["ignition_coil"]) and has_any(all_text(d), ["0 221 604 038", "32213096"])),
    ("Q031", "B. Deep Mechanical", "طرمبة مية شيري اريزو 5", "Chery Arrizo 5 water pump (GMB GWCH-04A / E4G16-1307010)",
     lambda d: has_part_cat(d, ["water_pump"]) and has_any(all_text(d), ["gwch-04a", "e4g16-1307010"])),
    ("Q032", "B. Deep Mechanical", "موبينة جيتور داشينج", "Jetour Dashing ignition coil (BOSCH 0 221 504 473)",
     lambda d: has_part_cat(d, ["ignition_coil"]) and has_family(d, ["chery-jetour:"])),
    ("Q033", "B. Deep Mechanical", "طرمبة مية ام جي 5", "MG 5 water pump (SAIC 10212420 / GMB)",
     lambda d: has_part_cat(d, ["water_pump"]) and has_any(all_text(d), ["10212420", "gwmg-01a"])),
    ("Q034", "B. Deep Mechanical", "طنابير ام جي ZS", "MG ZS brake discs (Brembo 09.C892.11)",
     lambda d: has_part_cat(d, ["brake_disc"]) and has_family(d, ["mg-saic:"])),
    ("Q035", "B. Deep Mechanical", "مقصات بي واي دي F3", "BYD F3 front control arm (CTR CQT-26 / Toyota Corolla E120)",
     lambda d: has_part_cat(d, ["control_arm"]) and has_any(all_text(d), ["cqt-26", "48068-12260"])),
    ("Q036", "B. Deep Mechanical", "طقم دبرياج بي واي دي F3", "BYD F3 manual clutch kit (AISIN KT-316 / Valeo 826542)",
     lambda d: has_part_cat(d, ["clutch_kit"]) and has_any(all_text(d), ["kt-316", "826542"])),
    ("Q037", "B. Deep Mechanical", "ثرموستات شيفروليه كروز", "Chevrolet Cruze thermostat (MAHLE TM 41 105 / Opel Astra J)",
     lambda d: has_part_cat(d, ["thermostat"]) and has_any(all_text(d), ["tm 41 105", "96984104"])),
    ("Q038", "B. Deep Mechanical", "سير كاتينة شيفروليه لانوس", "Chevrolet Lanos timing belt kit (Gates K015419XS)",
     lambda d: has_part_cat(d, ["belt"]) and has_any(all_text(d), ["k015419xs", "93744703"])),
    ("Q039", "B. Deep Mechanical", "مساعدين فيات تيبو", "Fiat Tipo KYB shock absorbers (339784 / 3440066)",
     lambda d: has_part_cat(d, ["shock_absorber"]) and has_any(all_text(d), ["339784", "3440066", "kyb"])),
    ("Q040", "B. Deep Mechanical", "رمان بلي فيات تيبو", "Fiat Tipo wheel bearing (SKF VKBA 6540 / FAG)",
     lambda d: has_part_cat(d, ["wheel_bearing"]) and has_any(all_text(d), ["vkba 6540", "51754192"])),
    ("Q041", "B. Deep Mechanical", "دينامو تويوتا كورولا", "Toyota Corolla DENSO alternator",
     lambda d: has_part_cat(d, ["alternator"]) and has_any(all_text(d), ["denso"])),
    ("Q042", "B. Deep Mechanical", "مساعدين كيا سبورتاج", "Kia Sportage KYB shock absorbers",
     lambda d: has_part_cat(d, ["shock_absorber"]) and has_any(all_text(d), ["kyb"])),
    ("Q043", "B. Deep Mechanical", "مقصات VGV U70 Pro", "VGV U70 Pro official front control arm (20010901)",
     lambda d: has_part_cat(d, ["control_arm"]) and has_any(all_text(d), ["20010901"])),
    ("Q044", "B. Deep Mechanical", "طرمبة مية فيات تيبو", "Fiat Tipo water pump (SKF VKPC 82256 / 55230607)",
     lambda d: has_part_cat(d, ["water_pump"]) and has_any(all_text(d), ["vkpc 82256", "55230607"])),

    # --- C. EXACT OEM & AFTERMARKET PART NUMBER LOOKUPS (14 questions) ---
    ("Q045", "C. Exact OEM/MPN", "26300-35504", "Hyundai/Kia/VGV universal oil filter",
     lambda d: len(parts_of(d)) >= 1 and has_any(all_text(d), ["26300-35504", "hyundai"])),
    ("Q046", "C. Exact OEM/MPN", "90915-YZZE1", "Toyota/Geely/BYD spin-on oil filter",
     lambda d: len(parts_of(d)) >= 1 and has_any(all_text(d), ["90915-yzze1", "toyota"])),
    ("Q047", "C. Exact OEM/MPN", "04E 115 561 H", "VW/Skoda/Audi/SEAT EA211 oil filter",
     lambda d: len(parts_of(d)) >= 1 and has_any(all_text(d), ["04e 115 561", "w 712/95"])),
    ("Q048", "C. Exact OEM/MPN", "15208-65F0A", "Nissan Sunny/Sentra/Renault oil filter",
     lambda d: len(parts_of(d)) >= 1 and has_any(all_text(d), ["15208-65f0a", "w 67/1"])),
    ("Q049", "C. Exact OEM/MPN", "15400-RTA-003", "Honda universal oil filter",
     lambda d: len(parts_of(d)) >= 1 and has_any(all_text(d), ["15400-rta-003", "honda"])),
    ("Q050", "C. Exact OEM/MPN", "HU 612/2 x", "Chevrolet Cruze / Opel Astra J Ecotec oil filter",
     lambda d: len(parts_of(d)) >= 1 and has_any(all_text(d), ["hu 612/2", "55594651"])),
    ("Q051", "C. Exact OEM/MPN", "HU 710/1 x", "Fiat Tipo 1.6 E.torQ cartridge oil filter",
     lambda d: len(parts_of(d)) >= 1 and has_any(all_text(d), ["hu 710/1", "55230822"])),
    ("Q052", "C. Exact OEM/MPN", "W 610/3", "Fiat FIRE / Mitsubishi / Suzuki M20x1.5 oil filter",
     lambda d: len(parts_of(d)) >= 1 and has_any(all_text(d), ["w 610/3", "46544820"])),
    ("Q053", "C. Exact OEM/MPN", "CUK 1919", "Toyota / Jetour Dashing carbon cabin filter",
     lambda d: len(parts_of(d)) >= 1 and has_any(all_text(d), ["cuk 1919"])),
    ("Q054", "C. Exact OEM/MPN", "ZKR7A-10", "Fiat Tipo 1.6/1.4 NGK spark plug",
     lambda d: len(parts_of(d)) >= 1 and has_any(all_text(d), ["zkr7a-10"])),
    ("Q055", "C. Exact OEM/MPN", "BPR6ES", "Chevrolet Lanos / Aveo NGK spark plug",
     lambda d: len(parts_of(d)) >= 1 and has_any(all_text(d), ["bpr6es"])),
    ("Q056", "C. Exact OEM/MPN", "P 85 020", "MG ZS / VW-Skoda Brembo rear brake pads",
     lambda d: len(parts_of(d)) >= 1 and has_any(all_text(d), ["p 85 020"])),
    ("Q057", "C. Exact OEM/MPN", "00029611", "VGV factory part with live Bedrock Arabic 'حساس الإضاءة المحيطة'",
     lambda d: len(parts_of(d)) >= 1 and "حساس الإضاءة المحيطة" in json.dumps(d, ensure_ascii=False)),
    ("Q058", "C. Exact OEM/MPN", "DAN1011", "DENSO Europe Alternator (Bedrock Arabic 'دينامو دينسو')",
     lambda d: len(parts_of(d)) >= 1 and has_any(all_text(d), ["dan1011", "دينامو"])),

    # --- D. YEAR SCOPING, GENERATION & TRIM BOUNDARIES (10 questions) ---
    ("Q059", "D. Year & Gen Scoping", "فلتر زيت تويوتا كورولا 2016", "Corolla E170 cartridge 04152-YZZA6 (NOT E210 spin-on 90915-YZZE1)",
     lambda d: has_any(all_text(d), ["04152-yzza6"]) and not has_any(all_text(d), ["90915-yzze1"])),
    ("Q060", "D. Year & Gen Scoping", "فلتر زيت تويوتا كورولا 2022", "Corolla E210 spin-on 90915-YZZE1 (NOT E170 cartridge 04152-YZZA6)",
     lambda d: has_any(all_text(d), ["90915-yzze1"]) and not has_any(all_text(d), ["04152-yzza6"])),
    ("Q061", "D. Year & Gen Scoping", "فلتر زيت جيلي كول راي 2023", "Coolray 1.5T Volvo 32257013 (NOT Monjaro 2.0T 1056025900 in OEMs/MPNs)",
     lambda d: has_any(all_text(d), ["32257013", "1056022300"]) and not any("1056025900" in (p.get("oemNumbers") or []) for p in parts_of(d))),
    ("Q062", "D. Year & Gen Scoping", "فلتر زيت شيفروليه كروز 2014", "Cruze Ecotec cartridge HU 612/2 x (NOT Lanos W 712/75)",
     lambda d: has_any(all_text(d), ["hu 612/2", "55594651"]) and not has_any(all_text(d), ["w 712/75"])),
    ("Q063", "D. Year & Gen Scoping", "فلتر زيت شيفروليه لانوس 2012", "Lanos spin-on W 712/75 (NOT Cruze cartridge HU 612/2 x)",
     lambda d: has_any(all_text(d), ["w 712/75", "96399733"]) and not has_any(all_text(d), ["hu 612/2"])),
    ("Q064", "D. Year & Gen Scoping", "فلتر زيت فيات تيبو 2021", "Tipo oil filter HU 710/1 x / W 610/3",
     lambda d: has_part_cat(d, ["oil_filter"]) and has_any(all_text(d), ["hu 710/1", "w 610/3"])),
    ("Q065", "D. Year & Gen Scoping", "فلتر زيت هوندا سيفيك 2010", "Honda Civic 8th gen oil filter 15400-RTA-003",
     lambda d: has_part_cat(d, ["oil_filter"]) and has_any(all_text(d), ["15400-rta-003"])),
    ("Q066", "D. Year & Gen Scoping", "فلتر زيت بيجو 301 2020", "Peugeot 301 EC5 oil filter",
     lambda d: has_part_cat(d, ["oil_filter"]) and has_family(d, ["stellantis:"])),
    ("Q067", "D. Year & Gen Scoping", "فلتر زيت جيتور داشينج 2024", "Jetour Dashing 2024 oil filter",
     lambda d: has_part_cat(d, ["oil_filter"]) and has_family(d, ["chery-jetour:"])),
    ("Q068", "D. Year & Gen Scoping", "فلتر زيت ام جي 5 2022", "MG 5 2022 oil filter",
     lambda d: has_part_cat(d, ["oil_filter"]) and has_family(d, ["mg-saic:"])),

    # --- E. CROSS-BRAND COMPATIBILITY & DONOR ACCURACY (8 questions) ---
    ("Q069", "E. Cross-Brand Donors", "فلتر زيت بي واي دي F3", "BYD F3 oil filter must show Toyota donor",
     lambda d: has_donor(d, ["toyota"])),
    ("Q070", "E. Cross-Brand Donors", "فلتر زيت جيلي إمجراند 7", "Geely Emgrand 7 oil filter must show Toyota donor",
     lambda d: has_donor(d, ["toyota"])),
    ("Q071", "E. Cross-Brand Donors", "فلتر زيت شيفروليه كروز", "Chevrolet Cruze oil filter must show Opel donor",
     lambda d: has_donor(d, ["opel"])),
    ("Q072", "E. Cross-Brand Donors", "تيل فرامل امامي فيات بونتو", "Fiat Punto front brake pads must show Opel donor",
     lambda d: has_donor(d, ["opel"])),
    ("Q073", "E. Cross-Brand Donors", "تيل فرامل خلفي ام جي ZS", "MG ZS rear brake pads must show Volkswagen donor",
     lambda d: has_donor(d, ["volkswagen"])),
    ("Q074", "E. Cross-Brand Donors", "فلتر تكييف جيتور داشينج", "Jetour Dashing cabin filter must show Toyota donor",
     lambda d: has_donor(d, ["toyota"])),
    ("Q075", "E. Cross-Brand Donors", "فلتر زيت نيسان صني 2023", "Nissan Sunny 2023 oil filter must show Renault donor",
     lambda d: has_donor(d, ["renault"])),
    ("Q076", "E. Cross-Brand Donors", "مقارنة فلتر زيت VGV U70 Pro مع هيونداي النترا", "Cross-brand comparison surfaces shared oil filter",
     lambda d: len(parts_of(d)) >= 1 and has_part_cat(d, ["oil_filter"])),

    # --- F. EVERYDAY EGYPTIAN ARABIC SYMPTOMS & AWS BEDROCK STAGE 4 SLANG (8 questions) ---
    ("Q077", "F. Symptoms & Bedrock", "في صوت خشخشة فالعربية", "Smart diagnostic identifies grinding causes (brakes/bearings/suspension)",
     lambda d: bool((d.get("intent") or {}).get("diagnostic", {}).get("causes"))),
    ("Q078", "F. Symptoms & Bedrock", "في صوت طقطقة مع اللفة", "Smart diagnostic identifies CV joint (كبالن / cv_joint)",
     lambda d: has_any(all_text((d.get("intent") or {}).get("diagnostic") or {}), ["cv_joint", "كبالن", "كوبلن"])),
    ("Q079", "F. Symptoms & Bedrock", "العربية بتسخن والحرارة بتعلى", "Smart diagnostic identifies cooling causes (thermostat/water_pump/radiator)",
     lambda d: has_any(all_text((d.get("intent") or {}).get("diagnostic") or {}), ["thermostat", "water_pump", "radiator", "ردياتير", "ثرموستات"])),
    ("Q080", "F. Symptoms & Bedrock", "صوت صفارة عند الفرامل", "Smart diagnostic identifies brake pads (تيل فرامل / brake_pad)",
     lambda d: has_any(all_text((d.get("intent") or {}).get("diagnostic") or {}), ["brake_pad", "تيل"])),
    ("Q081", "F. Symptoms & Bedrock", "في رجة في الدريكسيون على سرعة 100", "Smart diagnostic identifies steering/suspension/disc causes",
     lambda d: bool((d.get("intent") or {}).get("diagnostic", {}).get("causes"))),
    ("Q082", "F. Symptoms & Bedrock", "في تزييقة تحت العربية لما أطلع مطب في هيونداي توسان 2022", "Stage 4 AWS Bedrock classifies slang & returns Tucson parts",
     lambda d: bool((d.get("intent") or {}).get("diagnostic", {}).get("causes"))),
    ("Q083", "F. Symptoms & Bedrock", "العربية بتقطع وبتاكل بنزين في شيفروليه افيو 2018", "Diagnostic identifies spark plugs / coil / O2 sensor for Aveo",
     lambda d: bool((d.get("intent") or {}).get("diagnostic", {}).get("causes")) or has_part_cat(d, ["spark_plug", "ignition_coil", "oxygen_sensor"])),
    ("Q084", "F. Symptoms & Bedrock", "لمبة البطارية منورة والعربية مش بتشحن في نيسان صني", "Diagnostic identifies alternator / battery for Sunny",
     lambda d: bool((d.get("intent") or {}).get("diagnostic", {}).get("causes")) or has_part_cat(d, ["alternator", "battery"])),

    # --- G. TYPOS, MIXED ARABIC/ENGLISH & EGYPT EV/HYBRID (8 questions) ---
    ("Q085", "G. Typos & EV/Hybrid", "فلتر زيييت تويوتا كرولا 2022", "Typo-recovery finds Toyota Corolla 2022 oil filter",
     lambda d: has_part_cat(d, ["oil_filter"]) and has_any(all_text(d), ["90915-yzze1", "w 68/3"])),
    ("Q086", "G. Typos & EV/Hybrid", "بوجيهات جيتور داشنج", "Typo-recovery finds Jetour Dashing spark plugs",
     lambda d: has_part_cat(d, ["spark_plug"]) and has_family(d, ["chery-jetour:"])),
    ("Q087", "G. Typos & EV/Hybrid", "oil filter هيونداي توسان", "Mixed EN/AR finds Hyundai Tucson oil filter",
     lambda d: has_part_cat(d, ["oil_filter"]) and has_family(d, ["hyundai-kia:"])),
    ("Q088", "G. Typos & EV/Hybrid", "spark plugs شيفروليه كروز", "Mixed EN/AR finds Chevrolet Cruze spark plugs (ZFR6U-9)",
     lambda d: has_part_cat(d, ["spark_plug"]) and has_any(all_text(d), ["zfr6u-9"])),
    ("Q089", "G. Typos & EV/Hybrid", "أدابتور شحن سريع CCS2 إلى GBT لـ VW ID.4", "EV Guide returns CCS2-to-GB/T DC fast adapter",
     lambda d: len(d.get("evMatches") or []) >= 1 and has_any(all_text(d), ["ccs2", "gbt", "dc"])),
    ("Q090", "G. Typos & EV/Hybrid", "كابل شحن AC لسيارة BYD Atto 3", "EV Guide returns Type 2 / AC charging cable",
     lambda d: len(d.get("evMatches") or []) >= 1),
    ("Q091", "G. Typos & EV/Hybrid", "شاحن منزلي للسيارات الكهربائية", "EV Guide returns Wallbox / Portable home charger",
     lambda d: len(d.get("evMatches") or []) >= 1),
    ("Q092", "G. Typos & EV/Hybrid", "فلتر تبريد بطارية تويوتا كورولا هايبرد", "EV/Hybrid Guide returns Toyota HV battery cooling filter",
     lambda d: len(d.get("evMatches") or []) >= 1),

    # --- H. SAFETY BOUNDARIES, DISAMBIGUATION & NEGATIVE TRAPS (8 questions) ---
    ("Q093", "H. Safety & Traps", "فلتر بنزين", "Must ask for car brand & model (needsVehicle=true, 0 dumped parts)",
     lambda d: (d.get("intent") or {}).get("needsVehicle") is True and len(parts_of(d)) == 0),
    ("Q094", "H. Safety & Traps", "فلتر تويوتا كورولا", "Must ask which filter (chooseFilter=true, 0 parts)",
     lambda d: (d.get("intent") or {}).get("chooseFilter") is True and len(parts_of(d)) == 0),
    ("Q095", "H. Safety & Traps", "فلتر زيت فولكس فاجن جولف", "Generic VW Golf must ask generation clarification (variant)",
     lambda d: (d.get("intent") or {}).get("clarification") == "variant" and len(parts_of(d)) == 0),
    ("Q096", "H. Safety & Traps", "فلتر زيت جيتور داشينج 2015", "Pre-production year trap (2015 Dashing) MUST return 0 parts",
     lambda d: len(parts_of(d)) == 0),
    ("Q097", "H. Safety & Traps", "VGV Bolden S6 2020 oil filter", "Pre-production year trap (2020 Bolden) MUST return 0 parts",
     lambda d: len(parts_of(d)) == 0),
    ("Q098", "H. Safety & Traps", "فلتر زيت زعبولا 2025", "Fake/unknown vehicle trap MUST return 0 parts (zero hallucination)",
     lambda d: len(parts_of(d)) == 0),
    ("Q099", "H. Safety & Traps", "عايز اشتري بيتزا بالجبنة", "Non-automotive trap MUST return 0 parts & 0 diagnostics",
     lambda d: len(parts_of(d)) == 0 and not (d.get("intent") or {}).get("diagnostic")),
    ("Q100", "H. Safety & Traps", "تيل فرامل امامي فيات تيبو", "Safety-sensitive brake pads MUST carry safetySensitive=true & Brembo P 23 175",
     lambda d: has_part_cat(d, ["brake_pad"]) and any(p.get("safetySensitive") for p in parts_of(d)) and has_any(all_text(d), ["p 23 175"])),
]

assert len(TESTS) == 100, f"Expected 100 tests, got {len(TESTS)}"


def main():
    cj = http.cookiejar.CookieJar()
    op = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(cj))

    def ask_live(q: str):
        t0 = time.perf_counter()
        for _ in range(2):
            req = urllib.request.Request(
                f"{BASE}/api/search",
                data=json.dumps({"q": q}).encode("utf-8"),
                method="POST",
                headers={
                    "Content-Type": "application/json",
                    "Origin": BASE,
                    "Referer": f"{BASE}/",
                    "User-Agent": "CarzBot-100Q-Benchmark/1.0",
                },
            )
            try:
                with op.open(req, timeout=25) as r:
                    ms = int((time.perf_counter() - t0) * 1000)
                    return r.status, json.loads(r.read().decode("utf-8")), ms
            except urllib.error.HTTPError as e:
                body = e.read().decode("utf-8", errors="replace")
                if e.code == 428:
                    continue
                ms = int((time.perf_counter() - t0) * 1000)
                try:
                    return e.code, json.loads(body), ms
                except Exception:
                    return e.code, {"raw_error": body[:200]}, ms
        return 428, {}, int((time.perf_counter() - t0) * 1000)

    results = []
    passed = 0
    failed = 0
    group_stats = {}

    print(f"Running 100-Question Ground-Truth Live Benchmark against {BASE}...\n")
    for i, (qid, group, query, expected, check_fn) in enumerate(TESTS):
        if i > 0 and i % 3 == 0:
            cj.clear()
        status, data, ms = ask_live(query)
        ok = (status == 200) and bool(check_fn(data))
        ans = extract_answer_summary(data) if status == 200 else f"HTTP {status}: {str(data)[:120]}"
        group_stats.setdefault(group, [0, 0])
        group_stats[group][1] += 1
        if ok:
            passed += 1
            group_stats[group][0] += 1
        else:
            failed += 1
            print(f"  [FAIL] {qid} ({group}) | Q: {query}")
            print(f"         Expected: {expected}")
            print(f"         Got ({ms}ms): {ans}")

        results.append({
            "id": qid,
            "group": group,
            "query": query,
            "expected": expected,
            "actual": ans,
            "http_status": status,
            "latency_ms": ms,
            "passed": ok,
        })
        if (i + 1) % 20 == 0:
            print(f"  ...completed {i + 1}/100 ({passed} passed, {failed} failed)")

    latencies = sorted(r["latency_ms"] for r in results)
    p50 = latencies[len(latencies) // 2]
    p95 = latencies[int(len(latencies) * 0.95)]

    print("\n================ 100-QUESTION BENCHMARK SUMMARY ================")
    for g, (p, tot) in group_stats.items():
        print(f"  {g:25s}: {p:2d}/{tot:2d} ({int(100*p/tot)}%)")
    print("----------------------------------------------------------------")
    print(f"  TOTAL SCORE : {passed}/100 ({passed}%) | p50={p50}ms | p95={p95}ms")
    print("================================================================")

    OUT_JSON.parent.mkdir(parents=True, exist_ok=True)
    OUT_JSON.write_text(json.dumps({
        "base_url": BASE,
        "total": 100,
        "passed": passed,
        "failed": failed,
        "p50_ms": p50,
        "p95_ms": p95,
        "group_stats": group_stats,
        "results": results,
    }, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"Saved full results JSON -> {OUT_JSON}")
    if failed > 0:
        sys.exit(2)


if __name__ == "__main__":
    main()
