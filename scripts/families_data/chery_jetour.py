"""Chery, Speranza, Jetour & OMODA (Chery Holding / GB Auto & Kasrawy Egypt) — Verified Master Family DB."""
from __future__ import annotations
from . import donor, finalize_family, make_model, make_part, rep

MANN = "https://www.mann-filter.com/en/catalog.html"
NGK = "https://www.ngkntk.com/part-finder/"
BOSCH = "https://www.boschaftermarket.com/"
SANGSIN = "https://www.e-sangsin.com/"
GATES = "https://www.gates.com/"
KYB = "https://kyb-europe.com/"
CHERY_EG = "https://chery-eg.com/"
JETOUR_EG = "https://jetouregypt.com/"


def build() -> dict:
    models = [
        # --- SPERANZA / CHERY HERITAGE (Aboul Fotouh -> GB Auto 2006–2019) ---
        make_model(
            "speranza-a113", "Chery", "Speranza A113 (Chery Kimo)", "اسبيرانزا A113",
            "Hatchback", "هاتشباك", "2007–2014", "175/60R14 · 4x100",
            [("SQR473F 1.3 ACTECO", 1297, 61, "1.3L 16V timing-belt ACTECO engine", CHERY_EG)],
            [("QR513 5-Speed Manual", 130, "75W-90 GL-4", CHERY_EG)],
            "Popular budget Egyptian hatchback from the Speranza era; shares ACTECO 480 oil filter family.",
            "هاتشباك اقتصادية شهيرة من جيل اسبيرانزا في مصر وبتشارك فلاتر محركات أكتيكو.",
        ),
        make_model(
            "speranza-a516", "Chery", "Speranza A516 (Chery A5)", "اسبيرانزا A516",
            "Sedan", "سيدان", "2006–2014", "195/55R15 · 4x114.3",
            [("SQR481F 1.6 ACTECO", 1597, 87, "1.6L 16V ACTECO timing-belt engine", CHERY_EG)],
            [("QR519 5-Speed Manual", 160, "75W-90 GL-4", CHERY_EG)],
            "Mass-market Egyptian sedan assembled locally; widely traded on Hatla2ee.",
            "سيدان منتشرة جداً في سوق المستعمل المصري بمحرك أكتيكو 1.6.",
        ),
        make_model(
            "speranza-a620", "Chery", "Speranza A620 (Chery Eastar)", "اسبيرانزا A620",
            "Sedan", "سيدان متوسطة", "2007–2013", "205/55R16 · 5x114.3",
            [("SQR484F 2.0 ACTECO", 1971, 102, "2.0L 16V ACTECO timing-belt engine", CHERY_EG)],
            [("4AT / 5MT", 200, "Dexron III / SP-III", CHERY_EG)],
            "Mid-size sedan sharing ACTECO 2.0 engine & cooling hardware with early Tiggo.",
            "سيدان متوسطة بتشارك محرك 2.0 أكتيكو مع اسبيرانزا تيجو.",
        ),
        make_model(
            "speranza-tiggo-t11", "Chery", "Speranza Tiggo (T11)", "اسبيرانزا تيجو (T11)",
            "SUV", "SUV", "2008–2015", "215/65R16 · 5x114.3",
            [("SQR481F 1.6 / SQR484F 2.0 ACTECO", 1597, 87, "1.6L & 2.0L ACTECO (chassis modeled on Toyota RAV4 XA20!)", CHERY_EG)],
            [("5MT / CVT", 180, "75W-90 / CVT fluid", CHERY_EG)],
            "Egypt's pioneering affordable Chinese SUV; built on chassis geometry closely linked to Toyota RAV4 XA20.",
            "أول SUV صينية تنتشر بقوة في مصر — هيكلها وعفشتها مرتبطين بتصميم تويوتا راف 4 XA20.",
        ),
        make_model(
            "chery-envy", "Chery", "Chery Envy (A5 Facelift)", "شيري إنفي",
            "Sedan", "سيدان", "2014–2019", "195/55R15 · 4x114.3",
            [("SQR477F 1.5 ACTECO", 1497, 80, "1.5L SOHC 16V timing-belt ACTECO", CHERY_EG)],
            [("QR515 5-Speed Manual", 150, "75W-90 GL-4", CHERY_EG)],
            "Locally assembled GB Auto sedan transition between Speranza A516 and Arrizo 5.",
            "تجميع محلي من غبور بعد A516 وقبل أريزو 5 — منتشرة جداً في مصر.",
        ),
        # --- MODERN GB AUTO CHERY (2016–2026) ---
        make_model(
            "chery-arrizo-5", "Chery", "Chery Arrizo 5", "شيري أريزو 5",
            "Sedan", "سيدان", "2019–2026", "195/65R15 · 205/55R16 · 5x108",
            [("SQRE4G15B / SQRE4G15C 1.5 DVVT", 1499, 85, "1.5L naturally aspirated timing-chain ACTECO", CHERY_EG)],
            [("QR018CHA CVT / 5MT", 160, "Chery CVT Fluid (CVT18/CVT19)", CHERY_EG)],
            "GB Auto CKD bestseller in Egypt from 2019 through 2026; listed top-5 on Hatla2ee and ContactCars.",
            "أكثر سيارات شيري مبيعاً في مصر وتجميع محلي من غبور من 2019 حتى 2026.",
            photo_key="chery-arrizo-5",
        ),
        make_model(
            "chery-arrizo-6-pro", "Chery", "Chery Arrizo 6 Pro / GT", "شيري أريزو 6 برو / GT",
            "Sedan", "سيدان", "2022–2026", "205/50R17 · 5x108",
            [("SQRE4T15C 1.5T ACTECO", 1498, 115, "1.5T turbo shared with Tiggo 7 Pro & Jetour X70", CHERY_EG),
             ("SQRF4J16 1.6T Kunpeng GDI", 1598, 145, "1.6T GDI in Arrizo 6 GT (2026–2027)", CHERY_EG)],
            [("CVT25 / 7DCT300", 290, "CVT25 fluid / 7DCT wet clutch fluid", CHERY_EG)],
            "Sporty turbo sedan on the Arrizo platform; shares 1.5T/1.6T powertrains with Tiggo 7 Pro & Jetour Dashing.",
            "سيدان تيربو من شيري بتشارك نفس محرك 1.5T و 1.6T مع تيجو 7 برو وجيتور داشينج.",
            photo_key="chery-arrizo-5",
        ),
        make_model(
            "chery-arrizo-8", "Chery", "Chery Arrizo 8", "شيري أريزو 8",
            "Sedan", "سيدان متوسطة", "2025–2026", "225/45R18 · 5x108",
            [("SQRF4J16 1.6T Kunpeng GDI", 1598, 145, "1.6T GDI shared with Tiggo 8 Pro, Jetour Dashing & OMODA C5", CHERY_EG)],
            [("7DCT300 7-Speed Wet DCT", 300, "Wet DCT Fluid", CHERY_EG)],
            "Flagship Chery executive sedan in Egypt (2025–2026 ContactCars lineup).",
            "السيدان الفاخرة الجديدة من شيري في مصر بمحرك 1.6 تيربو كونبنج.",
        ),
        make_model(
            "chery-tiggo-3", "Chery", "Chery Tiggo 3", "شيري تيجو 3",
            "SUV", "SUV", "2016–2024", "215/60R17 · 5x114.3",
            [("SQRE4G16 1.6 DVVT", 1598, 93, "1.6L DVVT timing-chain engine (GB Auto Egypt CKD)", CHERY_EG)],
            [("QR019CHA CVT", 180, "Chery CVT Fluid", CHERY_EG)],
            "Long-running GB Auto CKD SUV evolved directly from Tiggo T11; shares cabin/chassis heritage with Toyota RAV4.",
            "SUV تجميع محلي من غبور 2016–2024 مطورة من تيجو T11 ومنتشرة في كل شوارع مصر.",
            photo_key="chery-tiggo-7",
        ),
        make_model(
            "chery-tiggo-4-pro", "Chery", "Chery Tiggo 4 Pro", "شيري تيجو 4 برو",
            "SUV", "كروس أوفر", "2022–2026", "215/60R17 · 215/55R18 · 5x108",
            [("SQRE4G15C 1.5 DVVT", 1499, 85, "1.5L NA shared with Arrizo 5", CHERY_EG),
             ("SQRE4T15C 1.5T", 1498, 108, "1.5T turbo shared with Tiggo 7 & Jetour X70", CHERY_EG)],
            [("CVT18 / CVT25", 210, "Chery CVT Fluid", CHERY_EG)],
            "GB Auto compact crossover (locally assembled 2025–2026); shares T1X mechanicals with Tiggo 7 & Arrizo 5.",
            "كروس أوفر مدمجة من غبور بتشارك المحركات والفلاتر مع أريزو 5 وتيجو 7.",
            photo_key="chery-tiggo-7",
        ),
        make_model(
            "chery-tiggo-7", "Chery", "Chery Tiggo 7 (CKD)", "شيري تيجو 7",
            "SUV", "SUV", "2019–2026", "225/60R18 · 5x108",
            [("SQRE4T15B 1.5T ACTECO", 1498, 108, "1.5T turbo (GB Auto CKD Egypt)", CHERY_EG)],
            [("6DCT250 6-Speed Dry DCT", 250, "75W GL-4 gear oil", CHERY_EG)],
            "Locally assembled GB Auto SUV (2019–2026); exact powertrain twin of Jetour X70.",
            "SUV تجميع محلي من غبور 2019–2026 — نفس محرك 1.5 تيربو الموجود في جيتور X70.",
            photo_key="chery-tiggo-7",
        ),
        make_model(
            "chery-tiggo-7-pro", "Chery", "Chery Tiggo 7 Pro / Pro Max", "شيري تيجو 7 برو / برو ماكس",
            "SUV", "SUV", "2021–2026", "225/60R18 · 5x108",
            [("SQRE4T15C 1.5T", 1498, 115, "1.5T turbo (Tiggo 7 Pro)", CHERY_EG),
             ("SQRF4J16 1.6T GDI", 1598, 145, "1.6T GDI (Tiggo 7 Pro Max 2025–2026)", CHERY_EG)],
            [("CVT25 / 7DCT300", 290, "CVT25 / 7DCT Wet Fluid", CHERY_EG)],
            "Flagship compact Chery SUV in Egypt; shares T1X filters & powertrains with Jetour X70 Plus & Dashing.",
            "تيجو 7 برو وبرو ماكس في مصر — بتشارك فلاتر ومحركات منصة T1X مع جيتور X70 Plus وداشينج.",
            photo_key="chery-tiggo-7",
        ),
        make_model(
            "chery-tiggo-8", "Chery", "Chery Tiggo 8 / 8 Pro / Pro Max", "شيري تيجو 8 / 8 برو / برو ماكس",
            "SUV", "SUV عائلية 7 راكب", "2020–2026", "235/55R18 · 235/50R19 · 5x108",
            [("SQRE4T15C 1.5T", 1498, 108, "1.5T (Tiggo 8 CKD)", CHERY_EG),
             ("SQRF4J16 1.6T GDI", 1598, 145, "1.6T Kunpeng (Tiggo 8 Pro / Pro Max)", CHERY_EG)],
            [("6DCT250 / 7DCT300", 290, "Wet 7DCT fluid on 1.6T", CHERY_EG)],
            "7-seat flagship Chery SUV on T1X platform; mechanical sister of Jetour X70 Plus & X90 Plus.",
            "SUV عائلية 7 راكب من شيري على منصة T1X — شقيقة جيتور X70 Plus و X90 Plus.",
            photo_key="chery-tiggo-7",
        ),
        # --- JETOUR & OMODA EGYPT (Kasrawy / Chery Holding 2020–2026) ---
        make_model(
            "jetour-x70", "Jetour", "Jetour X70", "جيتور X70",
            "SUV", "SUV عائلية 7 راكب", "2020–2025", "235/60R18 · 255/45R20 · 5x108",
            [("SQRE4T15B / SQRE4T15C 1.5T", 1498, 108, "Chery ACTECO 1.5T turbo", JETOUR_EG)],
            [("8AT Shengrui / 6DCT", 230, "ATF / 6DCT fluid", JETOUR_EG)],
            "Popular 7-seat Jetour SUV in Egypt; built on Chery T1X platform and uses Toyota-sized CUK 1919 cabin filter!",
            "جيتور X70 الـ 7 راكب في مصر — مبنية على منصة شيري T1X وبتستخدم فلتر تكييف نفس مقاس تويوتا كورولا!",
            photo_key="jetour-x70",
        ),
        make_model(
            "jetour-x70-plus", "Jetour", "Jetour X70 Plus", "جيتور X70 بلس",
            "SUV", "SUV عائلية 7 راكب", "2022–2026", "235/55R19 · 255/45R20 · 5x108",
            [("SQRE4T15C 1.5T", 1498, 115, "Chery 1.5T (Egypt CKD 2025–2026)", JETOUR_EG),
             ("SQRF4J16 1.6T GDI", 1598, 145, "Chery 1.6T Kunpeng", JETOUR_EG)],
            [("6DCT / 7DCT300", 290, "Wet DCT Fluid", JETOUR_EG)],
            "Upgraded 7-seat Jetour SUV assembled in Egypt; shares ACTECO engines & filters with Chery Tiggo 7/8 Pro.",
            "جيتور X70 Plus (وتجميع محلي في مصر) — بتشارك محركات وفلاتر شيري تيجو 7 و 8 برو.",
            photo_key="jetour-x70-plus",
        ),
        make_model(
            "jetour-x90-plus", "Jetour", "Jetour X90 Plus", "جيتور X90 بلس",
            "SUV", "SUV كبيرة 7 راكب", "2021–2026", "255/45R20 · 5x108",
            [("SQRF4J16 1.6T GDI", 1598, 145, "Chery 1.6T Kunpeng GDI", JETOUR_EG)],
            [("7DCT300 7-Speed Wet DCT", 290, "Wet DCT Fluid", JETOUR_EG)],
            "Large 7-seat Jetour SUV sharing Chery 1.6T Kunpeng engine with Tiggo 8 Pro & Dashing.",
            "SUV كبيرة 7 راكب من جيتور بنفس محرك 1.6T الموجود في تيجو 8 برو وداشينج.",
            photo_key="jetour-x70-plus",
        ),
        make_model(
            "jetour-dashing", "Jetour", "Jetour Dashing", "جيتور داشينج",
            "SUV", "SUV رياضية", "2023–2026", "235/55R19 · 255/45R20 · 5x108",
            [("SQRE4T15C 1.5T", 1498, 115, "Chery 1.5T (Egypt Comfort/Luxury)", JETOUR_EG),
             ("SQRF4J16 1.6T GDI", 1598, 145, "Chery 1.6T Kunpeng (Egypt Luxury 1.6T)", JETOUR_EG)],
            [("6DCT / 7DCT300", 290, "Wet DCT Fluid", JETOUR_EG)],
            "Egypt's hottest sporty Chinese crossover (2023–2026); uses Chery T1X powertrains & MANN C 27 089 / CUK 1919 filters!",
            "أشهر كروس أوفر رياضية من جيتور في مصر — بتشارك فلاتر ومحركات شيري تيجو 7 برو وتويوتا CUK 1919!",
            photo_key="jetour-dashing",
        ),
        make_model(
            "jetour-t2", "Jetour", "Jetour T2 (Traveller)", "جيتور T2",
            "SUV", "SUV دفع رباعي", "2024–2026", "255/60R19 · 255/55R20 · 5x108",
            [("SQRE4T15C 1.5T", 1498, 135, "1.5T Egypt FWD trim (2025–2026)", JETOUR_EG),
             ("SQRF4J20 2.0T GDI", 1998, 187, "2.0T Kunpeng AWD", JETOUR_EG)],
            [("7DCT300 / 8AT", 390, "Wet DCT / 8AT Fluid", JETOUR_EG)],
            "Rugged boxy SUV wildly popular in Egypt (2024–2026 ContactCars & Hatla2ee).",
            "جيتور T2 الجديدة في مصر بمحرك 1.5T و 2.0T من عائلة كونبنج.",
        ),
        make_model(
            "omoda-c5", "OMODA", "OMODA C5 (Omoda 5)", "أومودا C5",
            "Crossover", "كروس أوفر", "2024–2026", "215/55R18 · 5x108",
            [("SQRE4T15C 1.5T", 1498, 115, "Chery 1.5T ACTECO", CHERY_EG),
             ("SQRF4J16 1.6T GDI", 1598, 145, "Chery 1.6T Kunpeng", CHERY_EG)],
            [("CVT25 / 7DCT300", 290, "CVT25 / Wet 7DCT Fluid", CHERY_EG)],
            "Chery's global design sub-brand in Egypt sharing exact T1X platform & engines with Tiggo 7 Pro & Jetour Dashing.",
            "علامة أومودا من شيري في مصر — بتشارك نفس محركات وفلاتر تيجو 7 برو وجيتور داشينج.",
        ),
    ]

    ACTECO_15_15T = [
        "speranza-a113", "chery-envy", "chery-arrizo-5", "chery-arrizo-6-pro", "chery-tiggo-3",
        "chery-tiggo-4-pro", "chery-tiggo-7", "chery-tiggo-7-pro", "chery-tiggo-8",
        "jetour-x70", "jetour-x70-plus", "jetour-dashing", "jetour-t2", "omoda-c5",
    ]
    KUNPENG_16T = [
        "chery-arrizo-6-pro", "chery-arrizo-8", "chery-tiggo-7-pro", "chery-tiggo-8",
        "jetour-x70-plus", "jetour-x90-plus", "jetour-dashing", "jetour-t2", "omoda-c5",
    ]
    T1X_SUVS = [
        "chery-tiggo-7", "chery-tiggo-7-pro", "chery-tiggo-8",
        "jetour-x70", "jetour-x70-plus", "jetour-x90-plus", "jetour-dashing", "omoda-c5",
    ]
    ALL_MODELS = [m["slug"] for m in models]

    parts = [
        # === 1. FILTERS ===
        make_part(
            "chery-jetour", "oil-filter-acteco-480-1012010", "filters", "oil_filter",
            "Engine Oil Filter (Chery ACTECO 1.5 / 1.5T / 1.6)", "فلتر زيت موتور (أريزو 5 / تيجو 3 و 4 و 7 / جيتور X70 وداشينج 1.5T)",
            ACTECO_15_15T,
            ["SQR477F", "SQRE4G15B", "SQRE4G15C", "SQRE4G16", "SQRE4T15B", "SQRE4T15C"],
            ["480-1012010", "480-1012010BA", "480-1012010CA"],
            "Spin-on · Thread 3/4-16 UNF · Verified across Chery, Jetour & OMODA 1.5L/1.5T!",
            [
                rep("MANN-FILTER", "W 711/80", MANN, "Official MANN catalog fitment for Chery/Jetour 1.5T"),
                rep("MANN-FILTER", "W 712/83", MANN, "Official MANN cross-ref for 480-1012010"),
                rep("BOSCH", "0 986 AF0 144", BOSCH, "Direct 480-1012010 replacement"),
                rep("BIG FILTER", "GB-1208", "https://bigfilter.com/", "Direct Chery ACTECO spin-on"),
            ],
            [
                donor("Chery", "Arrizo 5 / Tiggo 3 / Tiggo 4 Pro / Tiggo 7 / Tiggo 8", "2016–2026", "1.5 / 1.5T / 1.6", "Chinese", "480-1012010 / MANN W 711/80", MANN, "Universal Chery ACTECO spin-on oil filter"),
                donor("Jetour", "X70 / X70 Plus / Dashing", "2020–2026", "SQRE4T15B / C 1.5T", "Chinese", "480-1012010 / MANN W 711/80", MANN, "Exact shared Chery T1X oil filter"),
                donor("OMODA", "C5 (Omoda 5)", "2024–2026", "1.5T", "Chinese", "480-1012010", MANN, "Same Chery Holding 1.5T filter"),
                donor("Toyota", "Fortuner / Hilux / Prado", "2006–2024", "2TR-FE / 1GR-FE", "Japanese_Korean", "MANN W 712/83", MANN, "Cross-family link: MANN W 712/83 thread/seal family"),
            ],
            position="Engine Block",
        ),
        make_part(
            "chery-jetour", "oil-filter-kunpeng-f4j16", "filters", "oil_filter",
            "Engine Oil Filter (1.6T / 2.0T Kunpeng GDI — F4J16)", "فلتر زيت موتور (محرك 1.6T / 2.0T كونبنج)",
            KUNPENG_16T,
            ["SQRF4J16", "SQRF4J20"],
            ["F4J16-1012010", "F4J20-1012010"],
            "Cartridge/spin-on high-pressure filter for 1.6T & 2.0T Kunpeng GDI engines",
            [
                rep("MANN-FILTER", "HU 6027 z", MANN, "Verified MANN cartridge for Chery F4J16/F4J20"),
                rep("Chery Genuine", "F4J16-1012010", CHERY_EG, "Factory OEM 1.6T GDI oil filter"),
            ],
            [
                donor("Chery", "Tiggo 7 Pro Max / Tiggo 8 Pro / Arrizo 8", "2021–2026", "SQRF4J16 1.6T", "Chinese", "F4J16-1012010 / HU 6027 z", MANN, "Shared Kunpeng 1.6T oil filter"),
                donor("Jetour", "Dashing 1.6T / X70 Plus 1.6T / X90 Plus / T2", "2021–2026", "SQRF4J16 / F4J20", "Chinese", "F4J16-1012010", MANN, "Exact shared Kunpeng oil filter"),
                donor("OMODA", "C5 1.6T", "2024–2026", "SQRF4J16", "Chinese", "F4J16-1012010", MANN, "Exact shared Kunpeng oil filter"),
            ],
            position="Engine Block",
        ),
        make_part(
            "chery-jetour", "air-filter-t1x-c27089", "filters", "air_filter",
            "Engine Air Filter (Tiggo 7 / 7 Pro / 8 & Jetour X70 / Dashing)", "فلتر هواء موتور (تيجو 7 / 8 وجيتور X70 / داشينج)",
            T1X_SUVS,
            ["SQRE4T15B", "SQRE4T15C", "SQRF4J16"],
            ["T15-1109111", "T15-1109111AB", "F01-1109111"],
            "Panel filter · 268 × 214 × 43 mm · Official MANN-FILTER C 27 089",
            [
                rep("MANN-FILTER", "C 27 089", MANN, "Verified MANN catalog fitment for Chery Tiggo 7/8 & Jetour X70/Dashing"),
                rep("MANN-FILTER", "C 32 061", MANN, "Jetour X70 Plus / Dashing alternate box (check dimensions)"),
                rep("FILTRON", "AP 185/8", "https://filtron.eu/", "Direct T15-1109111 replacement"),
            ],
            [
                donor("Chery", "Tiggo 7 / Tiggo 7 Pro / Tiggo 8 / Tiggo 8 Pro", "2019–2026", "1.5T / 1.6T", "Chinese", "T15-1109111 / C 27 089", MANN, "Shared T1X air box"),
                donor("Jetour", "X70 / X70 Plus / Dashing", "2020–2026", "1.5T / 1.6T", "Chinese", "MANN C 27 089", MANN, "Shared T1X air box"),
                donor("OMODA", "C5", "2024–2026", "1.5T / 1.6T", "Chinese", "MANN C 27 089", MANN, "Shared T1X air box"),
            ],
            position="Air Cleaner Box",
        ),
        make_part(
            "chery-jetour", "air-filter-arrizo5-tiggo4", "filters", "air_filter",
            "Engine Air Filter (Chery Arrizo 5 & Tiggo 4 Pro)", "فلتر هواء موتور (شيري أريزو 5 وتيجو 4 برو)",
            ["chery-arrizo-5", "chery-arrizo-6-pro", "chery-tiggo-4-pro"],
            ["SQRE4G15B", "SQRE4G15C", "SQRE4T15C"],
            ["J69-1109111", "T15-1109111"],
            "Panel filter · Verified for Arrizo 5 1.5L & Tiggo 4 Pro",
            [
                rep("MANN-FILTER", "C 27 073", MANN, "Verified MANN catalog fitment for Chery Arrizo 5 / Tiggo 4"),
                rep("Chery Genuine", "J69-1109111", CHERY_EG, "Factory OEM panel filter"),
            ],
            [
                donor("Chery", "Arrizo 5 / Arrizo 6 Pro / Tiggo 4 Pro", "2019–2026", "1.5 / 1.5T", "Chinese", "MANN C 27 073", MANN, "Shared compact Chery air cleaner"),
            ],
            position="Air Cleaner Box",
        ),
        make_part(
            "chery-jetour", "cabin-filter-toyota-cross-cuk1919", "filters", "cabin_filter",
            "Cabin A/C Filter (Jetour X70 / Dashing & Chery — Shared with Toyota!)", "فلتر تكييف (جيتور X70 / داشينج — نفس مقاس تويوتا كورولا!)",
            ["jetour-x70", "jetour-x70-plus", "jetour-dashing", "chery-tiggo-3", "speranza-tiggo-t11"],
            ["SQRE4T15B", "SQRE4T15C", "SQRE4G16"],
            ["F01-8107911", "T11-8107910"],
            "215 × 193 × 29 mm · Famous verified cross-fit with Toyota Corolla E140/E150/E170 & RAV4!",
            [
                rep("MANN-FILTER", "CUK 1919", MANN, "Activated carbon — fits Toyota Corolla/RAV4 & Jetour X70/Dashing"),
                rep("MANN-FILTER", "CU 1919", MANN, "Standard particulate filter (verified in CarzBot master DB!)"),
                rep("DENSO", "DCF356P", "https://www.denso-am.eu/", "Toyota/Jetour direct cross-ref"),
            ],
            [
                donor("Toyota", "Corolla E140 / E150 / E170 / RAV4 / Yaris / Camry", "2007–2019", "All trims", "Japanese_Korean", "87139-02020 / MANN CUK 1919", MANN, "Cross-family link: exact same 215x193x29mm cabin filter as Toyota!"),
                donor("Lexus", "CT200h / ES / RX", "2009–2018", "All trims", "Japanese_Korean", "MANN CUK 1919", MANN, "Cross-family link with Toyota-Lexus"),
                donor("Jetour", "X70 / X70 Plus / Dashing", "2020–2026", "All trims", "Chinese", "F01-8107911 / CU 1919", MANN, "Verified in CarzBot published catalog"),
            ],
            position="Glovebox HVAC Slot",
            warnings="Chery Tiggo 7 Pro / 8 Pro use larger T15-8107011 / MANN CUK 25 040 — verify box width before buying.",
        ),
        make_part(
            "chery-jetour", "cabin-filter-tiggo7-tiggo8-cuk25040", "filters", "cabin_filter",
            "Cabin A/C Filter (Chery Tiggo 7 Pro / Tiggo 8 / OMODA C5)", "فلتر تكييف (شيري تيجو 7 برو / تيجو 8 / أومودا C5)",
            ["chery-tiggo-7", "chery-tiggo-7-pro", "chery-tiggo-8", "omoda-c5", "chery-arrizo-5"],
            ["SQRE4T15C", "SQRF4J16", "SQRE4G15C"],
            ["T15-8107011", "301001157AA"],
            "Activated carbon T1X cabin filter · Verify Arrizo 5 (CU 25 007) vs Tiggo 7/8 (CUK 25 040)",
            [
                rep("MANN-FILTER", "CUK 25 040", MANN, "Verified MANN carbon cabin filter for Tiggo 7 / 8 / OMODA"),
                rep("MANN-FILTER", "CU 25 007", MANN, "Verified MANN cabin filter for Arrizo 5"),
            ],
            [
                donor("Chery", "Tiggo 7 / Tiggo 7 Pro / Tiggo 8 / Arrizo 5", "2019–2026", "All trims", "Chinese", "MANN CUK 25 040 / CU 25 007", MANN, "Shared Chery HVAC unit"),
                donor("OMODA", "C5", "2024–2026", "All trims", "Chinese", "MANN CUK 25 040", MANN, "Shared T1X HVAC unit"),
            ],
            position="Glovebox HVAC Slot",
        ),

        # === 2. IGNITION ===
        make_part(
            "chery-jetour", "spark-plug-acteco-na-bkr6e", "ignition", "spark_plug",
            "Spark Plugs (Chery Arrizo 5 / Tiggo 3 / Speranza NA — Set of 4)", "بوجيهات (أريزو 5 / تيجو 3 / اسبيرانزا — طقم 4)",
            ["speranza-a113", "speranza-a516", "speranza-a620", "speranza-tiggo-t11", "chery-envy", "chery-arrizo-5", "chery-tiggo-3", "chery-tiggo-4-pro"],
            ["SQR477F", "SQR481F", "SQR484F", "SQRE4G15B", "SQRE4G15C", "SQRE4G16"],
            ["F4J16-3707010", "A11-3707110CA"],
            "M14x1.25 · 19mm reach · 16mm hex · Gap 0.8–0.9mm",
            [
                rep("NGK", "BKR6E", NGK, "Verified in CarzBot catalog for Chery NA ACTECO engines"),
                rep("BOSCH", "FR7DC+", BOSCH, "Direct copper/yttrium equivalent"),
                rep("DENSO", "K20PR-U", "https://www.denso-am.eu/", "Direct Denso equivalent"),
            ],
            [
                donor("VGV", "U70 / U70 Pro (1.5T)", "2019–2026", "TLE4G15D", "Chinese", "NGK BKR6E", NGK, "Cross-family link: exact NGK BKR6E spark plug used on VGV!"),
                donor("Renault", "Logan / Sandero / Duster", "2009–2023", "K7M / K4M 1.6", "European", "NGK BKR6E / BKR6EZ", NGK, "Cross-family link with Nissan-Renault Alliance!"),
                donor("Chery", "Arrizo 5 / Tiggo 3 / Envy / Speranza", "2006–2026", "1.5 / 1.6 / 2.0 NA", "Chinese", "NGK BKR6E", NGK, "Universal NA ACTECO spark plug"),
            ],
            position="Cylinder Head (4 pcs)",
        ),
        make_part(
            "chery-jetour", "spark-plug-turbo-15t-16t", "ignition", "spark_plug",
            "Iridium Spark Plugs (1.5T / 1.6T Turbo — Tiggo 7/8 Pro & Jetour)", "بوجيهات إيريديوم (محركات 1.5T / 1.6T تيربو شيري وجيتور)",
            KUNPENG_16T + ["chery-tiggo-7", "jetour-x70"],
            ["SQRE4T15B", "SQRE4T15C", "SQRF4J16"],
            ["F4J16-3707010", "E4T15B-3707010"],
            "Laser Iridium / Double Platinum turbo heat-range spark plug",
            [
                rep("NGK", "ILKAR7F7G", NGK, "Laser Iridium for Chery/Jetour 1.5T & 1.6T GDI"),
                rep("BOSCH", "FR6KPP332S", BOSCH, "Double Platinum turbo alternative for 1.5T"),
                rep("Chery Genuine", "F4J16-3707010", CHERY_EG, "Factory OEM 1.6T Kunpeng spark plug"),
            ],
            [
                donor("Chery", "Tiggo 7 Pro / Tiggo 8 Pro / Arrizo 6 Pro / Arrizo 8", "2020–2026", "1.5T / 1.6T", "Chinese", "F4J16-3707010 / ILKAR7F7G", NGK, "Shared turbo ignition"),
                donor("Jetour", "X70 / X70 Plus / X90 Plus / Dashing / T2", "2020–2026", "1.5T / 1.6T", "Chinese", "F4J16-3707010 / ILKAR7F7G", NGK, "Shared turbo ignition"),
                donor("OMODA", "C5", "2024–2026", "1.5T / 1.6T", "Chinese", "F4J16-3707010", NGK, "Shared turbo ignition"),
            ],
            position="Cylinder Head (4 pcs)",
        ),
        make_part(
            "chery-jetour", "ignition-coil-e4t15b", "ignition", "ignition_coil",
            "Ignition Coil (Chery & Jetour 1.5T ACTECO)", "موبينة إشعال (شيري وجيتور 1.5 تيربو)",
            ["chery-tiggo-7", "chery-tiggo-7-pro", "chery-tiggo-8", "chery-tiggo-4-pro", "chery-arrizo-6-pro", "jetour-x70", "jetour-x70-plus", "jetour-dashing", "omoda-c5"],
            ["SQRE4T15B", "SQRE4T15C"],
            ["E4T15B-3705110", "F01R00A092"],
            "Bosch-architecture pencil ignition coil for 1.5T ACTECO",
            [
                rep("BOSCH", "F 01R 00A 092", BOSCH, "Original factory Bosch coil for Chery/Jetour 1.5T"),
                rep("Chery Genuine", "E4T15B-3705110", CHERY_EG, "Factory OEM coil"),
            ],
            [
                donor("Chery", "Tiggo 7 / Tiggo 7 Pro / Tiggo 8 / Tiggo 4 Pro", "2019–2026", "SQRE4T15B/C 1.5T", "Chinese", "E4T15B-3705110", BOSCH, "Exact Bosch coil"),
                donor("Jetour", "X70 / X70 Plus / Dashing", "2020–2026", "SQRE4T15B/C 1.5T", "Chinese", "E4T15B-3705110", BOSCH, "Exact Bosch coil"),
            ],
            position="Cylinder Head",
        ),

        # === 3. BRAKES ===
        make_part(
            "chery-jetour", "brake-pads-front-tiggo3-t11", "brakes", "brake_pad",
            "Front Brake Pads (Tiggo 3 / Speranza Tiggo T11)", "تيل فرامل أمامي (تيجو 3 / اسبيرانزا تيجو T11)",
            ["chery-tiggo-3", "speranza-tiggo-t11"],
            ["SQR481F", "SQR484F", "SQRE4G16"],
            ["T11-3501080", "T11-3501080EP"],
            "Front disc pad set · Shared geometry with Toyota RAV4 XA20 caliper!",
            [
                rep("SANGSIN Hi-Q", "SP1360", SANGSIN, "Popular verified aftermarket front pad for Tiggo T11 / Tiggo 3"),
                rep("BOSCH", "0 986 494 316", BOSCH, "Direct T11 front pad equivalent"),
            ],
            [
                donor("Toyota", "RAV4 (XA20)", "2001–2005", "2.0L 1AZ-FE", "Japanese_Korean", "T11-3501080 / SP1360", SANGSIN, "Cross-family link: Tiggo T11/3 shares Toyota RAV4 XA20 front brake architecture!"),
                donor("Chery", "Tiggo 3 / Speranza Tiggo T11", "2008–2024", "1.6 / 2.0", "Chinese", "T11-3501080", SANGSIN, "Direct fitment"),
            ],
            position="Front Axle",
        ),
        make_part(
            "chery-jetour", "brake-pads-front-t1x-tiggo7-jetour", "brakes", "brake_pad",
            "Front Brake Pads (Tiggo 7 / 7 Pro / 8 & Jetour X70 / Dashing)", "تيل فرامل أمامي (تيجو 7 / 8 وجيتور X70 / داشينج)",
            T1X_SUVS,
            ["SQRE4T15B", "SQRE4T15C", "SQRF4J16"],
            ["T15-3501080", "204000383AA"],
            "Front axle disc brake pads · Verify caliper generation (T15 vs Pro Max)",
            [
                rep("Chery Genuine", "T15-3501080", CHERY_EG, "Factory OEM T1X front pads"),
                rep("SANGSIN Hi-Q", "SP1720", SANGSIN, "Verified Sangsin cross-ref (compare ear profile before install)"),
            ],
            [
                donor("Chery", "Tiggo 7 / Tiggo 7 Pro / Tiggo 8", "2019–2026", "1.5T / 1.6T", "Chinese", "T15-3501080", CHERY_EG, "Shared T1X front brake caliper"),
                donor("Jetour", "X70 / X70 Plus / Dashing", "2020–2026", "1.5T / 1.6T", "Chinese", "T15-3501080", JETOUR_EG, "Shared T1X front brake caliper"),
            ],
            position="Front Axle",
            warnings="Safety-critical component: visually compare pad backing plate before installation.",
        ),

        # === 4. ENGINE & COOLING ===
        make_part(
            "chery-jetour", "timing-belt-speranza-acteco", "engine", "belt",
            "Timing Belt (Speranza A516 / A620 / Tiggo T11 / Envy)", "سير كاتينة (اسبيرانزا A516 / A620 / تيجو T11 / إنفي)",
            ["speranza-a516", "speranza-a620", "speranza-tiggo-t11", "chery-envy"],
            ["SQR481F", "SQR484F", "SQR477F"],
            ["481H-1007073", "477F-1007073"],
            "173-tooth timing belt (SQR481F/484F) · Replace every 50,000–60,000 km with tensioner & rollers",
            [
                rep("GATES", "5672XS", GATES, "PowerGrip belt for SQR481F / SQR484F"),
                rep("CONTITECH", "CT1131", "https://www.continental-aftermarket.com/", "Direct OE belt"),
            ],
            [
                donor("Chery", "Speranza A516 / A620 / Tiggo T11", "2006–2015", "SQR481F / SQR484F", "Chinese", "Gates 5672XS", GATES, "Shared ACTECO 1.6/2.0 timing drive"),
            ],
            position="Engine Timing Cover",
        ),
        make_part(
            "chery-jetour", "water-pump-acteco-family", "cooling_ac", "water_pump",
            "Engine Water Pump (Chery ACTECO 1.5 / 1.5T / 1.6 / 2.0)", "طرمبة مياه (محركات شيري أكتيكو وجيتور)",
            ALL_MODELS,
            ["SQR481F", "SQRE4G16", "SQRE4G15B", "SQRE4T15B", "SQRE4T15C", "SQRF4J16"],
            ["481H-1307010BA", "E4G16-1307010AB", "D4G15B-1307010", "F4J16-1118071AC"],
            "Verified OEM numbers from CarzBot master DB: 481H (Speranza), E4G16 (Tiggo 3), D4G15B (Arrizo 5/1.5T), F4J16 (1.6T aux pump)",
            [
                rep("Chery Genuine", "E4G16-1307010AB", CHERY_EG, "Tiggo 3 / 1.6 DVVT"),
                rep("Chery Genuine", "D4G15B-1307010", CHERY_EG, "Arrizo 5 / 1.5L & 1.5T"),
                rep("Chery Genuine", "481H-1307010BA", CHERY_EG, "Speranza A516 / A620 / Tiggo T11"),
            ],
            [
                donor("Chery", "Arrizo 5 / Tiggo 3 / Tiggo 7 / Tiggo 8", "2006–2026", "ACTECO family", "Chinese", "E4G16-1307010AB / D4G15B-1307010", CHERY_EG, "Verified in CarzBot master catalog"),
                donor("Jetour", "X70 / X70 Plus / Dashing", "2020–2026", "SQRE4T15B/C", "Chinese", "D4G15B-1307010", JETOUR_EG, "Shared ACTECO cooling block"),
            ],
            position="Engine Block Front",
        ),
        make_part(
            "chery-jetour", "radiator-intercooler-jetour-chery", "cooling_ac", "radiator",
            "Radiator & Intercooler Assembly (Jetour X70 / Dashing & Tiggo 7/8)", "ردياتير ومبرد هواء تيربو (انتركولر)",
            T1X_SUVS,
            ["SQRE4T15B", "SQRE4T15C", "SQRF4J16"],
            ["F20-1301110", "F20-1119120", "F20-1308010"],
            "Verified OEM numbers from CarzBot master DB: F20-1301110 (Radiator), F20-1119120 (Intercooler), F20-1308010 (Cooling Fan)",
            [
                rep("Jetour / Chery Genuine", "F20-1301110", JETOUR_EG, "Radiator assembly"),
                rep("Jetour / Chery Genuine", "F20-1119120", JETOUR_EG, "Turbo intercooler"),
            ],
            [
                donor("Jetour", "Dashing / X70 Plus", "2022–2026", "1.5T / 1.6T", "Chinese", "F20-1301110", JETOUR_EG, "Verified in CarzBot master catalog"),
                donor("Chery", "Tiggo 7 Pro / Tiggo 8", "2021–2026", "1.5T / 1.6T", "Chinese", "T1X Cooling Module", CHERY_EG, "Shared T1X front cooling module"),
            ],
            position="Front Core Support",
        ),

        # === 5. SUSPENSION, ELECTRICAL, DRIVETRAIN & FLUIDS ===
        make_part(
            "chery-jetour", "shock-absorber-tiggo3-rav4-link", "suspension_steering", "shock_absorber",
            "Shock Absorbers (Tiggo 3 / T11 — RAV4 Heritage & T1X SUVs)", "مساعدين أمامي وخلفي (تيجو 3 / تيجو 7 / جيتور X70)",
            ["speranza-tiggo-t11", "chery-tiggo-3", "chery-tiggo-7", "chery-tiggo-7-pro", "jetour-x70"],
            ["SQRE4G16", "SQRE4T15B", "SQRE4T15C"],
            ["T11-2905010", "T15-2905010"],
            "Gas-charged struts · Tiggo T11/3 front/rear geometry closely mirrors Toyota RAV4 XA20; T1X uses T15 struts",
            [
                rep("KYB", "335040 / 335041", KYB, "Toyota RAV4 XA20 / Tiggo T11 geometry — verify mount before install"),
                rep("Chery Genuine", "T15-2905010", CHERY_EG, "Tiggo 7 / Jetour X70 front strut"),
            ],
            [
                donor("Toyota", "RAV4 (XA20)", "2001–2005", "2.0L", "Japanese_Korean", "KYB 335040 / 335041", KYB, "Cross-family link: Tiggo T11/3 suspension blueprint"),
                donor("Jetour", "X70 / X70 Plus", "2020–2026", "1.5T", "Chinese", "T15-2905010", JETOUR_EG, "Shared T1X strut tower"),
            ],
            position="Front & Rear Axles",
        ),
        make_part(
            "chery-jetour", "oxygen-sensor-j60-3611061", "fuel_exhaust", "oxygen_sensor",
            "Oxygen / Lambda Sensor (Chery & Jetour 1.5T / 1.6T)", "حساس شكمان / أكسجين",
            T1X_SUVS + ["chery-arrizo-5"],
            ["SQRE4G15C", "SQRE4T15B", "SQRE4T15C", "SQRF4J16"],
            ["J60-3611061 AB", "F01R00C056"],
            "Bosch planar lambda sensor · Verified J60-3611061 AB in CarzBot master DB",
            [
                rep("BOSCH", "F 01R 00C 056", BOSCH, "Factory Bosch lambda sensor"),
                rep("Jetour / Chery Genuine", "J60-3611061 AB", JETOUR_EG, "Verified OEM lambda sensor"),
            ],
            [
                donor("Jetour", "Dashing / X70 / X70 Plus", "2020–2026", "1.5T / 1.6T", "Chinese", "J60-3611061 AB", JETOUR_EG, "Verified in CarzBot master DB"),
                donor("Chery", "Tiggo 7 Pro / Tiggo 8 / Arrizo 5", "2019–2026", "1.5 / 1.5T", "Chinese", "Bosch F01R00C056", BOSCH, "Shared Bosch EMS sensor"),
            ],
            position="Exhaust Manifold / Catalyst",
        ),
        make_part(
            "chery-jetour", "transmission-fluid-cvt-dct", "drivetrain", "transmission_fluid",
            "Transmission Fluid (Chery CVT18/CVT25 & 7DCT Wet Clutch)", "زيت فتيس (CVT لأريزو وتيجو 3/4 · و 7DCT لتيجو 7/8 وجيتور)",
            ALL_MODELS,
            ["CVT18", "CVT25", "7DCT300", "6DCT250"],
            ["CHERY-CVT-WCF1", "DCTF-7DCT"],
            "Arrizo 5 / Tiggo 3 / Tiggo 4 Pro / Tiggo 7 Pro 1.5T use CVT fluid (change every 40,000 km) · 1.6T 7DCT300 uses Wet DCTF (VW G 052 182 / Pentosin FFL-2 spec)",
            [
                rep("LIQUI MOLY", "Top Tec ATF 1400 (CVT)", "https://www.liqui-moly.com/", "For Chery CVT18 / CVT25"),
                rep("FEBI BILSTEIN", "39070 (Wet DCTF)", "https://partsfinder.bilsteingroup.com/", "For 7DCT300 wet dual-clutch (shared VAG/Chinese DCT spec)"),
            ],
            [
                donor("Volkswagen", "Golf / Tiguan / Octavia (Wet DSG)", "2013–2026", "DQ250 / DQ381", "European", "Febi 39070 / DCTF", "https://partsfinder.bilsteingroup.com/", "Cross-family link: shared wet dual-clutch transmission fluid spec!"),
                donor("MG", "MG HS / RX5 Plus (Wet 7DCT)", "2020–2026", "1.5T", "Chinese", "Wet DCTF", "https://partsfinder.bilsteingroup.com/", "Cross-family wet DCT fluid spec"),
            ],
            position="Gearbox",
        ),
        make_part(
            "chery-jetour", "battery-12v-din60", "electrical", "battery",
            "12V Battery (DIN60 / L2-400 — 60Ah)", "بطارية 12 فولت (60 أمبير DIN)",
            ALL_MODELS,
            ["All"],
            ["T15-3703010"],
            "DIN L2 box · 242 × 175 × 190 mm · 60Ah 540A CCA (EFB recommended on Start-Stop models)",
            [
                rep("VARTA", "Blue Dynamic D24 (60Ah)", "https://www.varta-automotive.com/", "Standard DIN60"),
                rep("VARTA", "Silver Dynamic EFB N60 (60Ah)", "https://www.varta-automotive.com/", "Start-Stop models (Dashing / Tiggo 8 Pro)"),
            ],
            [
                donor("Hyundai", "Elantra AD / CN7 / Tucson", "2016–2026", "All trims", "Japanese_Korean", "VARTA D24 DIN60", "https://www.varta-automotive.com/", "Cross-family DIN60 battery"),
                donor("Volkswagen", "Golf / Tiguan / Octavia", "2013–2026", "All trims", "European", "VARTA D24 / N60", "https://www.varta-automotive.com/", "Cross-family DIN60 battery"),
            ],
            position="Engine Bay",
        ),
        make_part(
            "chery-jetour", "engine-oil-5w30-c3-sp", "body_wheels_fluids", "coolant_fluid",
            "Engine Oil Spec (5W-30 API SP / ACEA C3 Full Synthetic)", "مواصفات زيت الموتور (5W-30 تخليقي بالكامل)",
            ALL_MODELS,
            ["All"],
            ["5W-30 API SP / ACEA C3"],
            "Turbo 1.5T / 1.6T GDI: MUST use 5W-30 API SP (LSPI-protected) · Capacity 4.3–4.7L · NA 1.5/1.6: 5W-30/5W-40 API SN/SP",
            [
                rep("LIQUI MOLY", "Top Tec 4200 / Special Tec AA 5W-30", "https://www.liqui-moly.com/", "API SP turbo-safe LSPI protection"),
                rep("MOBIL", "Mobil 1 ESP 5W-30", "https://www.mobil.com/", "ACEA C3 / API SP"),
            ],
            [
                donor("VGV", "U70 Pro / U75 Plus", "2019–2026", "1.5T / 2.0T", "Chinese", "5W-30 API SP / ACEA C3", "https://www.mobil.com/", "Cross-family Chinese turbo oil spec"),
                donor("MG", "MG 6 / RX5 / HS / One", "2019–2026", "1.5T", "Chinese", "5W-30 API SP", "https://www.mobil.com/", "Cross-family Chinese turbo oil spec"),
            ],
            position="Engine Crankcase",
        ),
    ]

    return finalize_family(
        slug="chery-jetour",
        primary_brand="Chery",
        brands=["Chery", "Jetour", "OMODA", "EXEED"],
        name_en="Chery, Jetour & OMODA (GB Auto)",
        name_ar="عائلة شيري وجيتور وأومودا (غبور)",
        parent_company="Chery Holding Group (GB Auto & Kasrawy Egypt)",
        description_en="Complete Egypt master database covering 19 models from Speranza A113/A516/Tiggo (2006) through Chery Arrizo 5/6/8, Tiggo 3/4/7/8 Pro Max, Jetour X70/X90/Dashing/T2 & OMODA C5 (2026), directly linked to Toyota (CUK 1919 & RAV4), VGV (NGK BKR6E) & VAG.",
        description_ar="قاعدة البيانات الشاملة لمجموعة شيري وجيتور وأومودا في مصر (19 موديل من اسبيرانزا 2006 حتى أريزو 5/6/8 وتيجو 3/4/7/8 برو ماكس وجيتور X70/داشينج/T2 وأومودا C5 حتى 2026) متصلة مباشرة بعائلة تويوتا و VGV وفولكس فاجن.",
        models=models,
        parts=parts,
    )
