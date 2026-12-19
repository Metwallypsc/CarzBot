"""Geely Group Egypt (GB Auto 2012–2020 -> Abou Ghaly & Auto Mobility 2021–2026) — Verified Master Family DB."""
from __future__ import annotations
from . import donor, finalize_family, make_model, make_part, rep

MANN = "https://www.mann-filter.com/en/catalog.html"
NGK = "https://www.ngkntk.com/part-finder/"
BOSCH = "https://www.boschaftermarket.com/"
DENSO = "https://www.denso-am.eu/"
KYB = "https://kyb-europe.com/"
GEELY_EG = "https://geelyegypt.com/"


def build() -> dict:
    models = [
        # --- EARLY & GB AUTO CKD ERA (2006–2020) ---
        make_model(
            "geely-ck", "Geely", "Geely CK / CK2", "جيلي CK / CK2",
            "Sedan", "سيدان", "2006–2014", "175/65R14 · 4x100",
            [("MR479Q 1.3 / MR479QA 1.5", 1498, 69, "Toyota 5A-FE / 8A-FE derived engine block (uses Toyota W68/3 oil filter!)", GEELY_EG)],
            [("S160 5-Speed Manual", 140, "75W-90 GL-4", GEELY_EG)],
            "Early budget Geely sedan in Egypt built on Toyota 5A-FE mechanical architecture.",
            "أول جيل اقتصادي من جيلي في مصر بمحرك مبني على هندسة تويوتا 5A-FE وبيستخدم فلتر زيت تويوتا.",
        ),
        make_model(
            "geely-mk", "Geely", "Geely MK / MK2", "جيلي MK",
            "Sedan / Hatchback", "سيدان / هاتشباك", "2008–2014", "185/60R15 · 4x100",
            [("MR479QA 1.5 16V", 1498, 69, "Toyota 5A-FE derived 1.5L sharing oil filter & ignition with Toyota", GEELY_EG)],
            [("5-Speed Manual", 140, "75W-90 GL-4", GEELY_EG)],
            "Compact Geely sedan & hatchback sold in Egypt sharing Toyota-blueprint engine parts.",
            "سيدان وهاتشباك اقتصادية من جيلي بتشارك نفس قطع محرك CK وتويوتا.",
        ),
        make_model(
            "geely-pandino", "Geely", "Geely Pandino / LC / GX2", "جيلي باندينو / GX2",
            "Hatchback", "هاتشباك", "2012–2017", "165/60R14 · 175/65R14 · 4x100",
            [("MR479Q 1.3 / JL4G15 1.5", 1342, 63, "GB Auto Egypt city hatchback using Toyota W68/3 spin-on oil filter", GEELY_EG)],
            [("5MT / 4AT", 135, "75W-90 / Dexron III", GEELY_EG)],
            "Popular GB Auto city hatchback on Hatla2ee Egypt.",
            "هاتشباك صغيرة من غبور اشتهرت في مصر وقطع صيانتها متوفرة ومشتركة مع إمجراند 7 وتويوتا.",
        ),
        make_model(
            "geely-emgrand-7", "Geely", "Geely Emgrand 7 (EC7)", "جيلي إمجراند 7 (EC7)",
            "Sedan", "سيدان", "2012–2020", "205/65R15 · 205/55R16 · 5x114.3",
            [("JL4G15 / JLY-4G15 1.5 DVVT", 1498, 79, "GB Auto CKD Egypt bestseller — Toyota 1NZ/1ZZ blueprint (W68/3 oil filter!)", GEELY_EG),
             ("JL4G18 1.8 DVVT", 1792, 102, "1.8L timing-chain (Toyota 1ZZ-FE architecture)", GEELY_EG)],
            [("S170 5-Speed Manual / CVT", 160, "75W-90 GL-4 / CVT Fluid", GEELY_EG)],
            "Landmark GB Auto CKD bestseller in Egypt (2012–2020); shares Toyota 90915-YZZE1 oil filter, NGK BKR5EYA-11 & Corolla E120 suspension layout!",
            "أشهر سيارة جيلي في تاريخ مصر (تجميع محلي غبور 2012–2020) — محركها وعفشتها مبنيين على تويوتا كورولا E120!",
        ),
        make_model(
            "geely-emgrand-x7", "Geely", "Geely Emgrand X7", "جيلي إمجراند X7",
            "SUV", "SUV", "2014–2020", "225/65R17 · 5x114.3",
            [("JLD-4G20 2.0 / 1.3T", 1997, 104, "GB Auto Egypt SUV (Toyota RAV4 XA30 chassis inspiration)", GEELY_EG)],
            [("6AT DSI / 5MT", 190, "ATF", GEELY_EG)],
            "GB Auto compact SUV in Egypt (2014–2020) featuring Toyota-inspired mechanicals.",
            "أول SUV من جيلي عبر غبور في مصر بميكانيكا قريبة من تويوتا راف 4.",
        ),
        make_model(
            "geely-imperial", "Geely", "Geely Imperial (EC7 Facelift)", "جيلي إمبريال",
            "Sedan", "سيدان", "2015–2018", "205/55R16 · 5x114.3",
            [("JLY-4G15 1.5 DVVT", 1498, 79, "Exact mechanical sibling of Emgrand 7", GEELY_EG)],
            [("CVT / 5MT", 150, "CVT Fluid / 75W-90", GEELY_EG)],
            "Facelifted Emgrand sedan sold through GB Auto Egypt.",
            "نسخة مطورة من إمجراند 7 بنفس المحرك والفلاتر وقطع الغيار.",
        ),
        # --- MODERN BMA / CMA VOLVO-ENGINEERING ERA (Abou Ghaly & Auto Mobility 2021–2026) ---
        make_model(
            "geely-coolray", "Geely", "Geely Coolray (SX11)", "جيلي كول راي",
            "SUV", "كروس أوفر رياضية", "2021–2026", "215/60R17 · 215/55R18 · 5x114.3",
            [("JLH-3G15TD 1.5T 3-Cyl", 1477, 130, "Co-developed with Volvo (B3154T) — uses Volvo 32257013 / Geely 1056022300 oil filter!", GEELY_EG),
             ("BHE15-EFZ 1.5T 4-Cyl", 1499, 128, "2024–2026 facelift 4-cylinder turbo (verify filter housing!)", GEELY_EG)],
            [("7DCT330 7-Speed Wet DCT", 290, "Volvo/Geely BOT 351 C4 Wet DCTF", GEELY_EG)],
            "Egypt's best-selling modern Geely SUV (2021–2026 Hatla2ee & ContactCars); built on Volvo-co-developed BMA platform!",
            "أكثر سيارات جيلي الحديثة مبيعاً في مصر 2021–2026 — محركها ومنصتها مطورين بالشراكة مع فولفو السويدية!",
            photo_key="geely-coolray",
        ),
        make_model(
            "geely-azkarra", "Geely", "Geely Azkarra (Boyue Pro)", "جيلي أزكارا",
            "SUV", "SUV", "2021–2024", "225/60R18 · 5x114.3",
            [("JLH-3G15TD 1.5T 48V MHEV", 1477, 130, "Same Volvo-derived 1.5T 3-cyl engine as Coolray & Okavango", GEELY_EG)],
            [("7DCT330 7-Speed Wet DCT", 300, "BOT 351 C4 Wet DCTF", GEELY_EG)],
            "Mild-hybrid SUV sold in Egypt sharing Coolray & Okavango 1.5T Volvo-co-developed engine.",
            "SUV هايبرد خفيف من جيلي بتشارك نفس محرك 1.5T وفلاتر كول راي وأوكافانجو.",
            photo_key="geely-coolray",
        ),
        make_model(
            "geely-okavango", "Geely", "Geely Okavango (Haoyue)", "جيلي أوكافانجو",
            "SUV", "SUV عائلية 7 راكب", "2021–2026", "225/55R18 · 235/50R19 · 5x114.3",
            [("JLH-3G15TD 1.5T 48V MHEV", 1477, 140, "2021–2024 1.5T 48V shared with Coolray & Azkarra", GEELY_EG),
             ("JLH-4G20TDB 2.0T", 1969, 160, "2025–2026 facelift 2.0T Volvo Drive-E block (uses Volvo 32140029 / MANN HU 7019 z!)", GEELY_EG)],
            [("7DCT330 7-Speed Wet DCT", 325, "BOT 351 C4 Wet DCTF", GEELY_EG)],
            "7-seat family SUV hugely popular in Egypt; shares Volvo-developed engines with Coolray & Monjaro.",
            "SUV عائلية 7 راكب منتشرة في مصر — بتشارك محركات فولفو 1.5T و 2.0T مع كول راي ومونجارو.",
            photo_key="geely-coolray",
        ),
        make_model(
            "geely-gx3-pro", "Geely", "Geely GX3 Pro", "جيلي GX3 برو",
            "Crossover", "كروس أوفر اقتصادية", "2023–2026", "205/60R16 · 4x100",
            [("JLC-4G15 1.5 DVVT", 1498, 76, "Naturally aspirated 1.5L derived from Emgrand 7 / Toyota 1NZ family (uses W68/3 oil filter!)", GEELY_EG)],
            [("CVT 8-Step", 142, "CVT Fluid", GEELY_EG)],
            "Egypt's popular budget crossover (2023–2026) using proven Emgrand/Toyota-derived 1.5L NA mechanics.",
            "كروس أوفر اقتصادية منتشرة جداً في مصر 2023–2026 بمحرك 1.5 تنفس طبيعي اقتصادي وصيانته سهلة ومشتركة مع إمجراند وتويوتا.",
        ),
        make_model(
            "geely-starray", "Geely", "Geely Starray (Boyue L)", "جيلي ستار راي",
            "SUV", "SUV", "2024–2026", "235/55R18 · 235/50R19 · 5x108",
            [("BHE15-EFZ 1.5T 4-Cyl", 1499, 128, "CMA platform 1.5T 4-cyl turbo (Egypt 2024–2026)", GEELY_EG)],
            [("7DCT300 7-Speed Wet DCT", 290, "Wet DCT Fluid", GEELY_EG)],
            "Modern CMA-platform Geely SUV launched in Egypt 2024–2026 alongside Monjaro.",
            "SUV حديثة من جيلي على منصة CMA المشتركة مع فولفو (2024–2026 في مصر).",
            photo_key="geely-coolray",
        ),
        make_model(
            "geely-monjaro", "Geely", "Geely Monjaro (KX11)", "جيلي مونجارو",
            "SUV", "SUV فاخرة", "2024–2026", "235/50R19 · 245/45R20 · 5x108",
            [("JLH-4G20TDB 2.0T Drive-E", 1969, 175, "Volvo B4204T Drive-E 2.0T — shares Volvo 32140029 / MANN HU 7019 z oil filter!", GEELY_EG)],
            [("Aisin TG-81SC 8-Speed Automatic", 350, "Aisin AW-1 / Volvo 31256774 ATF", GEELY_EG)],
            "Flagship CMA SUV sold in Egypt (2024–2026 Hatla2ee); directly shares Volvo XC40/XC60 2.0T Drive-E & Aisin 8AT!",
            "أفخم SUV من جيلي في مصر — محركها 2.0T وفتيسها 8 سرعات Aisin مشتركين مباشرة مع فولفو XC40 و XC60!",
            photo_key="geely-coolray",
        ),
        make_model(
            "geely-new-emgrand", "Geely", "Geely New Emgrand (SS11)", "جيلي إمجراند الجديدة",
            "Sedan", "سيدان", "2024–2026", "195/65R15 · 205/55R16 · 5x114.3",
            [("BHE15-AFD 1.5L NA", 1499, 90, "New BMA 1.5L naturally aspirated (Egypt CKD assembly 2025–2026)", GEELY_EG)],
            [("6AT Automatic", 152, "ATF", GEELY_EG)],
            "Locally assembled in Egypt (2025–2026 Auto Mobility); modern successor to the legendary Emgrand 7.",
            "إمجراند الجديدة (تجميع محلي في مصر 2025–2026) — الوريث الحديث لأسطورة إمجراند 7.",
        ),
    ]

    TOYOTA_DERIVED = ["geely-ck", "geely-mk", "geely-pandino", "geely-emgrand-7", "geely-imperial", "geely-emgrand-x7", "geely-gx3-pro"]
    VOLVO_15T = ["geely-coolray", "geely-azkarra", "geely-okavango"]
    VOLVO_20T = ["geely-monjaro", "geely-okavango"]
    ALL_MODELS = [m["slug"] for m in models]

    parts = [
        # === 1. FILTERS ===
        make_part(
            "geely", "oil-filter-toyota-w68-3", "filters", "oil_filter",
            "Engine Oil Filter (Emgrand 7 / GX3 Pro / CK / MK — Shared with Toyota!)", "فلتر زيت موتور (إمجراند 7 / GX3 Pro / CK — نفس فلتر تويوتا!)",
            TOYOTA_DERIVED,
            ["MR479Q", "MR479QA", "JL4G15", "JLY-4G15", "JL4G18", "JLC-4G15"],
            ["1106013221", "1016001614", "90915-YZZE1", "90915-YZZF2"],
            "Spin-on · Thread 3/4-16 UNF · OD 66mm · Height 75mm · Exact Toyota Corolla/Yaris oil filter!",
            [
                rep("MANN-FILTER", "W 68/3", MANN, "Exact OE-spec spin-on filter shared between Geely & Toyota"),
                rep("BOSCH", "0 986 452 028", BOSCH, "Direct Toyota/Geely spin-on replacement"),
                rep("MAHLE", "OC 534", "https://web.tecalliance.net/mahle-catalog/", "Direct replacement"),
                rep("Toyota Genuine", "90915-YZZE1", "https://toyota.com.eg/", "Genuine Toyota filter fits directly!"),
            ],
            [
                donor("Toyota", "Corolla E120 / E210 / Yaris / RAV4 / C-HR", "2001–2026", "1NZ-FE / 1ZZ-FE / 3ZZ-FE / 2ZR-FXE", "Japanese_Korean", "90915-YZZE1 / MANN W 68/3", MANN, "Cross-family link: Geely Emgrand/GX3/CK engines use exact Toyota W 68/3 oil filter!"),
                donor("Suzuki", "Swift / Ciaz / Vitara", "2010–2025", "K12 / K14 / K15", "Japanese_Korean", "MANN W 68/3", MANN, "Shared compact 3/4-16 spin-on filter"),
            ],
            position="Engine Block",
        ),
        make_part(
            "geely", "oil-filter-coolray-volvo-15t", "filters", "oil_filter",
            "Engine Oil Filter Cartridge (Coolray / Azkarra / Okavango 1.5T — Volvo B3154T)", "فلتر زيت كارتريدج (كول راي / أزكارا / أوكافانجو 1.5T — مشترك مع فولفو)",
            VOLVO_15T,
            ["JLH-3G15TD"],
            ["1056022300", "32257013", "32257123"],
            "Cartridge element for Volvo-co-developed 1.5L 3-cylinder turbo (JLH-3G15TD / Volvo B3154T)",
            [
                rep("Volvo Genuine", "32257013", "https://www.volvocars.com/", "Direct Volvo 1.5T XC40 T3 cartridge filter"),
                rep("Geely Genuine", "1056022300", GEELY_EG, "Factory OEM 1.5T 3-cyl oil filter"),
            ],
            [
                donor("Volvo", "XC40 T3 (1.5T)", "2018–2024", "B3154T 1.5T 3-Cyl", "European", "Volvo 32257013 / Geely 1056022300", "https://www.volvocars.com/", "Co-developed CMA 1.5T engine shared directly with Volvo XC40!"),
                donor("Geely", "Coolray / Azkarra / Okavango 1.5T", "2021–2025", "JLH-3G15TD", "Chinese", "1056022300", GEELY_EG, "Exact shared 1.5T oil filter"),
            ],
            position="Oil Filter Housing",
            warnings="2.0T Monjaro & Okavango 2.0T use Geely 1056025900 / Volvo 32140029 (MANN HU 7019 z) — do not mix!",
        ),
        make_part(
            "geely", "oil-filter-monjaro-volvo-20t", "filters", "oil_filter",
            "Engine Oil Filter Cartridge (Monjaro / Okavango 2.0T — Volvo Drive-E)", "فلتر زيت كارتريدج (مونجارو / أوكافانجو 2.0T — نفس فولفو XC60)",
            VOLVO_20T,
            ["JLH-4G20TDB"],
            ["1056025900", "32140029", "31372212"],
            "Cartridge element with O-ring · Volvo Drive-E 2.0T (B4204T / JLH-4G20TDB)",
            [
                rep("MANN-FILTER", "HU 7019 z", MANN, "Exact OE cartridge for Volvo Drive-E & Geely 2.0T"),
                rep("Volvo Genuine", "32140029", "https://www.volvocars.com/", "Genuine Volvo Drive-E oil filter"),
                rep("MAHLE", "OX 1075D", "https://web.tecalliance.net/mahle-catalog/", "Exact OE replacement"),
            ],
            [
                donor("Volvo", "XC40 / XC60 / XC90 / S60 / S90 (2.0T)", "2015–2026", "B4204T Drive-E 2.0T", "European", "Volvo 32140029 / MANN HU 7019 z", MANN, "Exact Volvo Drive-E 2.0T engine oil filter!"),
                donor("Geely", "Monjaro / Tugella / Okavango 2.0T", "2023–2026", "JLH-4G20TDB", "Chinese", "1056025900 / HU 7019 z", MANN, "Exact shared 2.0T CMA filter"),
            ],
            position="Oil Filter Housing",
        ),
        make_part(
            "geely", "air-filter-emgrand7-toyota", "filters", "air_filter",
            "Engine Air Filter (Geely Emgrand 7 / EC7 / Imperial)", "فلتر هواء موتور (جيلي إمجراند 7 / إمبريال)",
            ["geely-emgrand-7", "geely-imperial"],
            ["JL4G15", "JLY-4G15", "JL4G18"],
            ["1064000180"],
            "Panel air filter · Cross-references Toyota Avensis/Corolla intake box dimensions",
            [
                rep("Geely Genuine", "1064000180", GEELY_EG, "Factory OEM panel filter"),
                rep("BOSCH", "F 026 400 218", BOSCH, "Aftermarket direct fit"),
            ],
            [
                donor("Geely", "Emgrand 7 (EC7) / Imperial", "2012–2020", "1.5L / 1.8L", "Chinese", "1064000180", GEELY_EG, "Shared EC7 air box"),
            ],
            position="Air Cleaner Box",
        ),
        make_part(
            "geely", "air-filter-coolray-2032040500", "filters", "air_filter",
            "Engine Air Filter (Geely Coolray / Proton X50)", "فلتر هواء موتور (جيلي كول راي)",
            ["geely-coolray"],
            ["JLH-3G15TD", "BHE15-EFZ"],
            ["2032040500"],
            "BMA platform panel air filter for Geely Coolray SX11",
            [
                rep("Geely Genuine", "2032040500", GEELY_EG, "Factory OEM Coolray air filter"),
            ],
            [
                donor("Geely", "Coolray (SX11)", "2021–2026", "1.5T", "Chinese", "2032040500", GEELY_EG, "Direct OEM fit"),
                donor("Proton", "X50", "2020–2026", "1.5T", "Chinese", "2032040500", GEELY_EG, "Exact BMA sister vehicle"),
            ],
            position="Air Cleaner Box",
        ),
        make_part(
            "geely", "cabin-filter-emgrand7-1061001246", "filters", "cabin_filter",
            "Cabin A/C Filter (Emgrand 7 / EC7)", "فلتر تكييف (جيلي إمجراند 7)",
            ["geely-emgrand-7", "geely-imperial"],
            ["JL4G15", "JLY-4G15", "JL4G18"],
            ["1061001246"],
            "Cabin pollen filter behind glovebox for Emgrand EC7 / 7",
            [
                rep("Geely Genuine", "1061001246", GEELY_EG, "Factory cabin filter"),
                rep("BIG FILTER", "GB-9954", "https://bigfilter.com/", "Direct EC7 cabin filter"),
            ],
            [
                donor("Geely", "Emgrand 7 / EC7 / Imperial", "2012–2020", "All trims", "Chinese", "1061001246", GEELY_EG, "Direct OEM fit"),
            ],
            position="Glovebox HVAC Slot",
        ),
        make_part(
            "geely", "cabin-filter-coolray-okavango-8022026000", "filters", "cabin_filter",
            "Cabin A/C Filter (Coolray / Azkarra / Okavango)", "فلتر تكييف (كول راي / أزكارا / أوكافانجو)",
            VOLVO_15T + ["geely-starray"],
            ["JLH-3G15TD", "BHE15-EFZ"],
            ["8022026000"],
            "CN95 activated carbon cabin filter for modern Geely SUVs",
            [
                rep("Geely Genuine", "8022026000", GEELY_EG, "Factory CN95 cabin filter"),
            ],
            [
                donor("Geely", "Coolray / Azkarra / Okavango", "2021–2026", "All trims", "Chinese", "8022026000", GEELY_EG, "Shared modern Geely HVAC slot"),
            ],
            position="Glovebox HVAC Slot",
        ),

        # === 2. IGNITION ===
        make_part(
            "geely", "spark-plug-emgrand-toyota-bkr5eya11", "ignition", "spark_plug",
            "Spark Plugs (Emgrand 7 / CK / MK / Pandino / GX3 Pro — Shared with Toyota!)", "بوجيهات (إمجراند 7 / CK / GX3 Pro — نفس بوجيهات تويوتا كورولا E120!)",
            TOYOTA_DERIVED,
            ["MR479Q", "MR479QA", "JL4G15", "JLY-4G15", "JL4G18", "JLC-4G15"],
            ["90919-01164", "1016001610"],
            "M14x1.25 · 19mm reach · 16mm hex · Gap 1.1mm · Exact Toyota Corolla E120 / Yaris plug!",
            [
                rep("NGK", "BKR5EYA-11", NGK, "Exact Toyota/Geely copper-core plug"),
                rep("DENSO", "K16R-U11", DENSO, "Toyota factory OE plug fits directly!"),
                rep("NGK", "BKR5EIX-11", NGK, "Iridium IX long-life upgrade"),
            ],
            [
                donor("Toyota", "Corolla E120 / Yaris XP90 / Echo", "2001–2013", "3ZZ-FE / 1ZZ-FE / 1NZ-FE / 2NZ-FE", "Japanese_Korean", "NGK BKR5EYA-11 / Denso K16R-U11", NGK, "Cross-family link: exact Toyota Corolla E120 / Yaris spark plug!"),
                donor("Geely", "Emgrand 7 / CK / MK / Pandino / GX3 Pro", "2006–2026", "1.3 / 1.5 / 1.8 NA", "Chinese", "NGK BKR5EYA-11", NGK, "Universal NA Geely spark plug"),
            ],
            position="Cylinder Head (4 pcs)",
        ),
        make_part(
            "geely", "spark-plug-coolray-okavango-2036003900", "ignition", "spark_plug",
            "Iridium Spark Plugs (Coolray / Azkarra / Okavango 1.5T — 3 pcs)", "بوجيهات إيريديوم (كول راي / أزكارا / أوكافانجو 1.5T — طقم 3)",
            VOLVO_15T,
            ["JLH-3G15TD"],
            ["2036003900", "2036512100", "32290011"],
            "Direct-injection turbo iridium spark plugs (3 cylinders on JLH-3G15TD / 4 cylinders on facelift BHE15)",
            [
                rep("Geely Genuine", "2036003900", GEELY_EG, "Factory OEM iridium plug for 1.5T"),
                rep("Volvo Genuine", "32290011", "https://www.volvocars.com/", "Volvo 1.5T / 2.0T modular plug family"),
            ],
            [
                donor("Volvo", "XC40 T3", "2018–2024", "B3154T 1.5T", "European", "Volvo 32290011 / Geely 2036003900", "https://www.volvocars.com/", "Co-developed Volvo/Geely 1.5T GDI ignition"),
                donor("Geely", "Coolray / Azkarra / Okavango", "2021–2025", "JLH-3G15TD", "Chinese", "2036003900", GEELY_EG, "Shared 1.5T turbo ignition"),
            ],
            position="Cylinder Head",
        ),

        # === 3. BRAKES ===
        make_part(
            "geely", "brake-pads-front-emgrand7", "brakes", "brake_pad",
            "Front Brake Pads (Geely Emgrand 7 / EC7)", "تيل فرامل أمامي (جيلي إمجراند 7)",
            ["geely-emgrand-7", "geely-imperial"],
            ["JL4G15", "JLY-4G15", "JL4G18"],
            ["1064001724"],
            "Front disc brake pads · Verified Bosch / Delphi / LPR cross-references!",
            [
                rep("BOSCH", "0 986 494 563", BOSCH, "Verified direct cross-reference for 1064001724"),
                rep("DELPHI", "LP2497", "https://www.delphiautoparts.com/", "Verified OE-equivalent front pad"),
                rep("LPR", "05P1744", "https://www.lpr.it/", "Verified aftermarket replacement"),
            ],
            [
                donor("Geely", "Emgrand 7 (EC7) / Imperial", "2012–2020", "1.5L / 1.8L", "Chinese", "1064001724 / Bosch 0 986 494 563", BOSCH, "Verified catalog cross-reference"),
            ],
            position="Front Axle",
        ),
        make_part(
            "geely", "brake-pads-front-coolray-okavango", "brakes", "brake_pad",
            "Front Brake Pads (Geely Coolray / Okavango)", "تيل فرامل أمامي (جيلي كول راي / أوكافانجو)",
            ["geely-coolray", "geely-okavango", "geely-azkarra"],
            ["JLH-3G15TD", "BHE15-EFZ"],
            ["4048046900", "4048046400"],
            "Front axle ventilated disc pad set · Verify 1.5T vs 2.0T caliper size",
            [
                rep("Geely Genuine", "4048046900", GEELY_EG, "Factory OEM front brake pads"),
            ],
            [
                donor("Geely", "Coolray / Okavango / Azkarra", "2021–2026", "1.5T", "Chinese", "4048046900", GEELY_EG, "Shared BMA front brake system"),
            ],
            position="Front Axle",
        ),

        # === 4. COOLING, ENGINE, SUSPENSION & FLUIDS ===
        make_part(
            "geely", "water-pump-emgrand7", "cooling_ac", "water_pump",
            "Engine Water Pump (Geely Emgrand 7 / EC7 1.5 & 1.8)", "طرمبة مياه (جيلي إمجراند 7)",
            ["geely-emgrand-7", "geely-imperial", "geely-gx3-pro"],
            ["JL4G15", "JLY-4G15", "JL4G18"],
            ["1016050794", "1136000158"],
            "Belt-driven aluminum water pump (Toyota 1ZZ/1NZ-inspired cooling circuit)",
            [
                rep("Geely Genuine", "1016050794", GEELY_EG, "Factory OEM water pump for Emgrand 7"),
                rep("Geely Genuine", "1136000158", GEELY_EG, "Updated OEM pump reference"),
            ],
            [
                donor("Geely", "Emgrand 7 (EC7) / Imperial / GX3 Pro", "2012–2026", "1.5L / 1.8L", "Chinese", "1016050794", GEELY_EG, "Shared 4G15/4G18 cooling architecture"),
            ],
            position="Engine Block Front",
        ),
        make_part(
            "geely", "drain-plug-washer-toyota-90430", "engine", "drain_plug",
            "Oil Drain Plug Crush Washer (M12 — Shared with Toyota!)", "وردة طبة زيت (نفس تويوتا كورولا!)",
            TOYOTA_DERIVED,
            ["MR479Q", "JL4G15", "JLY-4G15", "JL4G18", "JLC-4G15"],
            ["90430-12031"],
            "12mm ID × 21mm OD blue-fiber/aluminum Toyota crush washer · Torque 37 N·m",
            [
                rep("Toyota Genuine", "90430-12031", "https://toyota.com.eg/", "Exact Toyota drain gasket fits Geely 4G15/4G18/479Q oil pans"),
            ],
            [
                donor("Toyota", "Corolla / Yaris / Camry / RAV4 / Lexus", "2001–2026", "All petrol engines", "Japanese_Korean", "90430-12031", "https://toyota.com.eg/", "Cross-family link: universal Toyota drain washer!"),
            ],
            position="Engine Oil Pan",
        ),
        make_part(
            "geely", "shock-absorber-emgrand7-corolla-blueprint", "suspension_steering", "shock_absorber",
            "Front & Rear Shock Absorbers (Emgrand 7 — Corolla E120 Architecture)", "مساعدين أمامي وخلفي (جيلي إمجراند 7)",
            ["geely-emgrand-7", "geely-imperial"],
            ["JL4G15", "JLY-4G15", "JL4G18"],
            ["1064001715", "1064001716"],
            "MacPherson front struts inspired by Toyota Corolla E120 chassis — always compare bracket height before cross-fitting",
            [
                rep("Geely Genuine", "1064001715 / 1064001716", GEELY_EG, "Direct OEM front struts"),
                rep("KYB", "Excel-G (Emgrand EC7 / E120 spec)", KYB, "Verify lower bracket & ABS clip against original"),
            ],
            [
                donor("Toyota", "Corolla E120", "2001–2007", "1.6L 3ZZ-FE", "Japanese_Korean", "E120 MacPherson layout", KYB, "Cross-family link: EC7 suspension engineered from Toyota Corolla E120 layout"),
            ],
            position="Front & Rear Axles",
        ),
        make_part(
            "geely", "fluids-oil-volvo-0w20-and-5w30", "body_wheels_fluids", "coolant_fluid",
            "Engine Oil & 7DCT Fluid Specs (0W-20 Volvo RBS0-2AE for Turbo · 5W-30 for NA)", "مواصفات زيت الموتور والفتيس (0W-20 لفولفو/كول راي · 5W-30 لإمجراند)",
            ALL_MODELS,
            ["All"],
            ["VCC RBS0-2AE 0W-20", "BOT 351 C4"],
            "Coolray / Azkarra / Okavango / Starray / Monjaro MUST use 0W-20 VCC RBS0-2AE (Volvo spec) · Emgrand 7 / GX3 Pro use 5W-30 API SP (3.8–4.0L)",
            [
                rep("LIQUI MOLY", "Special Tec V 0W-20", "https://www.liqui-moly.com/", "Approved Volvo VCC RBS0-2AE for Coolray/Okavango/Starray/Monjaro"),
                rep("CASTROL", "Edge Professional V 0W-20", "https://www.castrol.com/", "Volvo factory-fill spec"),
                rep("MOBIL", "Mobil 1 5W-30 API SP", "https://www.mobil.com/", "For Emgrand 7 / GX3 Pro / CK"),
            ],
            [
                donor("Volvo", "XC40 / XC60 / S60 (Drive-E)", "2016–2026", "B3154T / B4204T", "European", "VCC RBS0-2AE 0W-20", "https://www.liqui-moly.com/", "Exact shared Volvo/Geely lubricant specification"),
                donor("Toyota", "Corolla / Yaris", "2006–2026", "1ZR / 3ZZ", "Japanese_Korean", "5W-30 API SP", "https://www.mobil.com/", "Cross-family NA lubricant spec"),
            ],
            position="Engine & Gearbox",
        ),
        make_part(
            "geely", "battery-12v-geely", "electrical", "battery",
            "12V Starter Battery (55Ah–62Ah DIN / EFB)", "بطارية 12 فولت (55–62 أمبير)",
            ALL_MODELS,
            ["All"],
            ["DIN60 / EFB N60"],
            "Emgrand 7 / GX3 Pro: 55–60Ah · Coolray / Okavango / Monjaro: 60Ah–70Ah EFB/AGM recommended",
            [
                rep("VARTA", "Blue Dynamic D24 (60Ah)", "https://www.varta-automotive.com/", "Emgrand 7 / GX3 Pro"),
                rep("VARTA", "Silver Dynamic EFB N60 (60Ah)", "https://www.varta-automotive.com/", "Coolray / Okavango / Starray"),
            ],
            [
                donor("Chery", "Arrizo 5 / Tiggo 7 / Jetour X70", "2019–2026", "All trims", "Chinese", "DIN60 60Ah", "https://www.varta-automotive.com/", "Cross-family DIN L2 battery"),
                donor("Hyundai", "Elantra AD / Tucson", "2016–2026", "All trims", "Japanese_Korean", "VARTA D24 / N60", "https://www.varta-automotive.com/", "Cross-family DIN L2 battery"),
            ],
            position="Engine Bay",
        ),
        make_part(
            "geely", "air-cabin-filter-emgrand-x7", "filters", "air_filter",
            "Engine Air & Cabin Filter (Geely Emgrand X7 — 2.0 / 2.4)", "فلتر هواء وتكييف (جيلي إمجراند X7)",
            ["geely-emgrand-x7"],
            ["JLD-4G20", "JLD-4G24"],
            ["1016002627", "1016002601", "1017021187"],
            "Engine air filter 1016002627 / 1016002601 · Cabin A/C filter 1017021187 (Toyota-derived HVAC housing)",
            [
                rep("Geely Genuine", "1016002627", GEELY_EG, "Factory Emgrand X7 engine air filter"),
                rep("Geely Genuine", "1017021187", GEELY_EG, "Factory Emgrand X7 cabin A/C filter"),
            ],
            [
                donor("Toyota", "RAV4 / Yaris (HVAC cabin sizing)", "2006–2016", "2.0 / 2.4", "Japanese_Korean", "88568-52010", GEELY_EG, "Verify exact X7 vs X7 Sport housing before install", tier="dimensional_match"),
            ],
            position="Air Cleaner & HVAC Box",
        ),
        make_part(
            "geely", "spark-plug-new-emgrand-bma", "ignition", "spark_plug",
            "Spark Plugs (Geely New Emgrand SS11 1.5 BMA)", "طقم بوجيهات (جيلي إمجراند الجديدة 1.5 BMA)",
            ["geely-new-emgrand"],
            ["BHE15-AFD", "JLC-4G15B"],
            ["2036512100"],
            "Factory Geely BMA 1.5L 4-cylinder spark plugs (set of 4) · Spin-on oil filter 3/4-16 thread (distinct from 1.5T Coolray cartridge!)",
            [
                rep("Geely Genuine", "2036512100", GEELY_EG, "Factory OEM BMA 1.5L spark plugs"),
            ],
            [
                donor("Geely", "New Emgrand SS11 · Coolray BMA family", "2022–2026", "1.5 BMA", "Chinese", "2036512100", GEELY_EG, "BMA family ignition spec"),
            ],
            position="Cylinder Head (4 pcs)",
        ),
    ]

    return finalize_family(
        slug="geely",
        primary_brand="Geely",
        brands=["Geely"],
        name_en="Geely Group (GB Auto & Abou Ghaly)",
        name_ar="عائلة جيلي (غبور / أبو غالي)",
        parent_company="Zhejiang Geely Holding Group (GB Auto 2012–2020 · Abou Ghaly / Auto Mobility 2021–2026)",
        description_en="Complete Egypt master database covering 13 Geely models from 2006 to 2026 (CK, MK, Pandino, Emgrand 7 EC7, X7, GX3 Pro, Coolray, Azkarra, Okavango, Starray, Monjaro, New Emgrand) with verified direct OEM cross-links to Toyota (90915-YZZE1 / W68/3 / BKR5EYA-11) & Volvo CMA (32257013 / 32140029 / HU 7019 z).",
        description_ar="قاعدة البيانات الشاملة لسيارات جيلي في مصر (13 موديل من 2006 حتى 2026: إمجراند 7، GX3 برو، كول راي، أوكافانجو، ستار راي، مونجارو، إمجراند الجديدة) مع الروابط الأصلية المباشرة لعائلة تويوتا (فلاتر وبوجيهات) وفولفو السويدية.",
        models=models,
        parts=parts,
    )
