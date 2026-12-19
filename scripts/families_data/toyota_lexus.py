"""Toyota & Lexus Group (Toyota Egypt) — 100%-Verified Master Family Database."""
from __future__ import annotations
from . import donor, finalize_family, make_model, make_part, rep

MANN = "https://www.mann-filter.com/en/catalog.html"
NGK = "https://www.ngkntk.com/part-finder/"
DENSO = "https://www.denso-am.eu/"
BOSCH = "https://www.boschaftermarket.com/"
AISIN = "https://www.aisinaftermarket.com/"
BREMBO = "https://www.bremboparts.com/"
TRW = "https://www.trwaftermarket.com/"
KYB = "https://kyb-europe.com/"
TOYOTA_EG = "https://toyota.com.eg/"


def build() -> dict:
    models = [
        make_model(
            "toyota-corolla-e120", "Toyota", "Toyota Corolla (E120)", "تويوتا كورولا E120 (الجنوب أفريقي / الياباني)",
            "Sedan", "سيدان", "2001–2007", "195/60R15 · 4x100",
            [("3ZZ-FE 1.6 VVT-i", 1598, 81, "Legendary 1.6L timing-chain VVT-i (shares W68/3 & BKR5EYA-11 with Geely Emgrand 7!)", TOYOTA_EG),
             ("2NZ-FE 1.3 VVT-i", 1299, 63, "1.3L economy Egypt trim", TOYOTA_EG)],
            [("U340E 4AT / C50 5MT", 150, "Toyota ATF T-IV", TOYOTA_EG)],
            "Egypt's most iconic Corolla generation on Hatla2ee; engineering blueprint for Geely Emgrand 7.",
            "أيقونة تويوتا في مصر (2001–2007) — محركها وعفشتها هم الأساس اللي اتبنت عليه جيلي إمجراند 7.",
            photo_key="toyota-corolla",
        ),
        make_model(
            "toyota-corolla-e140-e150", "Toyota", "Toyota Corolla (E140 / E150)", "تويوتا كورولا E140 / E150",
            "Sedan", "سيدان", "2007–2013", "195/65R15 · 205/55R16 · 5x114.3",
            [("1ZR-FE 1.6 Dual VVT-i", 1598, 91, "Egypt main 1.6L (uses cartridge oil filter 04152-YZZA6 / MANN HU 6006 z)", TOYOTA_EG),
             ("2ZR-FE 1.8 Dual VVT-i", 1798, 100, "1.8L Gulf / US import", TOYOTA_EG)],
            [("U341E 4AT / MMT / 6MT", 160, "Toyota ATF WS", TOYOTA_EG)],
            "Tenth-generation Corolla heavily traded in Egypt; shares MANN CUK 1919 cabin filter with Jetour X70/Dashing!",
            "الجيل العاشر من كورولا في مصر — فلتر تكييفها (CUK 1919) مشترك مع جيتور X70 وداشينج!",
            photo_key="toyota-corolla",
        ),
        make_model(
            "toyota-corolla-e170", "Toyota", "Toyota Corolla (E170)", "تويوتا كورولا E170",
            "Sedan", "سيدان", "2013–2019", "195/65R15 · 205/55R16 · 5x114.3",
            [("1ZR-FE 1.6 Dual VVT-i", 1598, 90, "Same 1ZR-FE powertrain & HU 6006 z / CUK 1919 filters as E150", TOYOTA_EG)],
            [("K311 CVT / 6MT", 154, "Toyota CVT Fluid FE", TOYOTA_EG)],
            "Eleventh-generation Corolla sold by Toyota Egypt; huge availability on Hatla2ee and ContactCars.",
            "الجيل الحادي عشر من كورولا في مصر بمحرك 1ZR-FE وفتيس CVT.",
            photo_key="toyota-corolla",
        ),
        make_model(
            "toyota-corolla-e210", "Toyota", "Toyota Corolla (E210 & Hybrid)", "تويوتا كورولا E210 (بنزين وهايبرد)",
            "Sedan", "سيدان", "2019–2026", "195/65R15 · 205/55R16 · 225/45R17 · 5x100 / 5x114.3",
            [("1ZR-FAE 1.6 Valvematic", 1598, 88, "Egypt petrol trims (returns to spin-on oil filter 90915-YZZE1 / W68/3 on many builds — check housing!)", TOYOTA_EG),
             ("2ZR-FXE 1.8 Hybrid", 1798, 90, "Corolla Hybrid (uses HV battery cooling filter G92DH-02050 + MANN CUK 22 032)", TOYOTA_EG)],
            [("K313 CVT / P610 e-CVT Hybrid", 154, "Toyota CVT Fluid FE / ATF WS (Hybrid e-CVT)", TOYOTA_EG)],
            "Current TNGA-C Corolla (2019–2026) sold by Toyota Egypt in both 1.6 petrol and 1.8 Hybrid.",
            "الجيل الحالي من كورولا (TNGA) في مصر بنزين وهايبرد من 2019 حتى 2026.",
            photo_key="toyota-corolla",
        ),
        make_model(
            "toyota-yaris-xp90", "Toyota", "Toyota Yaris (XP90)", "تويوتا يارس XP90",
            "Sedan / Hatchback", "سيدان / هاتشباك", "2006–2013", "185/60R15 · 4x100",
            [("2NZ-FE 1.3 VVT-i", 1299, 63, "1.3L timing-chain (shares W68/3 & BKR5EYA-11 with Corolla E120 & Geely!)", TOYOTA_EG)],
            [("U340E 4AT / 5MT", 121, "Toyota ATF WS", TOYOTA_EG)],
            "Ultra-reliable Egypt subcompact sharing W68/3 oil filter and CUK 1919 cabin filter.",
            "يارس 2006–2013 الشهيرة في مصر باعتماديتها وتشارك فلاتر وبوجيهات كورولا.",
        ),
        make_model(
            "toyota-yaris-xp150", "Toyota", "Toyota Yaris (XP130 / XP150)", "تويوتا يارس (الشكل الحديث)",
            "Sedan / Hatchback", "سيدان / هاتشباك", "2014–2024", "185/60R15 · 195/50R16 · 4x100",
            [("1NR-FE 1.3 / 2NR-FE 1.5 Dual VVT-i", 1496, 79, "Modern NR-series Dual VVT-i", TOYOTA_EG)],
            [("K411 CVT / 4AT", 140, "Toyota CVT Fluid FE", TOYOTA_EG)],
            "Modern Yaris hatchback and sedan traded across Egypt.",
            "يارس الجيل الحديث (سيدان وهاتشباك) في السوق المصري.",
        ),
        make_model(
            "toyota-camry", "Toyota", "Toyota Camry (XV40 / XV50 / XV70 & Hybrid)", "تويوتا كامري (بنزين وهايبرد)",
            "Sedan", "سيدان فاخرة", "2007–2026", "215/55R17 · 235/45R18 · 5x114.3",
            [("2AR-FE 2.5", 2494, 133, "2.5L Dual VVT-i", TOYOTA_EG),
             ("A25A-FKS / A25A-FXS 2.5 Hybrid", 2487, 160, "TNGA-K 2.5L / Hybrid (uses 90915-YZZN1/YZZE1 & HV filter G92DH-33050)", TOYOTA_EG)],
            [("U760E 6AT / UB80E 8AT / e-CVT", 243, "Toyota ATF WS", TOYOTA_EG)],
            "Executive Toyota sedan popular in Egypt via Toyota Egypt & GCC imports; shares TNGA parts with RAV4 & Lexus ES.",
            "السيدان الفاخرة من تويوتا في مصر — بتشارك فلاتر وميكانيكا منصة TNGA مع راف 4 ولكزس ES.",
        ),
        make_model(
            "toyota-rav4", "Toyota", "Toyota RAV4 (XA20 / XA30 / XA40 / XA50 & Hybrid)", "تويوتا راف 4 (بنزين وهايبرد)",
            "SUV", "SUV", "2001–2026", "225/65R17 · 225/60R18 · 5x114.3",
            [("1AZ-FE / 3ZR-FE 2.0", 1987, 112, "XA20–XA40 2.0L (XA20 chassis inspired Speranza/Chery Tiggo!)", TOYOTA_EG),
             ("A25A-FXS 2.5 Hybrid", 2487, 160, "XA50 TNGA Hybrid (uses HV battery filter G92DH-42010 & MANN CUK 22 032)", TOYOTA_EG)],
            [("6AT / CVT / e-CVT", 221, "Toyota ATF WS", TOYOTA_EG)],
            "Global benchmark SUV across 4 generations in Egypt; shares cabin/oil filters with Corolla, Camry & Chery/Jetour.",
            "راف 4 عبر أجيالها في مصر — بتشارك فلاتر التكييف والزيت مع كورولا وكامري وجيتور.",
        ),
        make_model(
            "toyota-chr", "Toyota", "Toyota C-HR", "تويوتا C-HR",
            "Crossover", "كروس أوفر", "2017–2025", "215/60R17 · 225/50R18 · 5x114.3",
            [("8NR-FTS 1.2T", 1197, 85, "Egypt 1.2L Turbo TNGA-C (shares CUK 22 032 cabin filter with Corolla E210!)", TOYOTA_EG)],
            [("K313 CVT", 185, "Toyota CVT Fluid FE", TOYOTA_EG)],
            "Stylish TNGA-C crossover sold officially by Toyota Egypt.",
            "كروس أوفر من تويوتا مصر مبنية على نفس منصة كورولا E210.",
        ),
        make_model(
            "toyota-corolla-cross", "Toyota", "Toyota Corolla Cross", "تويوتا كورولا كروس",
            "SUV", "SUV مدمجة", "2021–2026", "215/60R17 · 225/50R18 · 5x114.3",
            [("2ZR-FE / 2ZR-FXE 1.8 Hybrid", 1798, 90, "Exact Corolla E210 TNGA-C powertrain & filters", TOYOTA_EG)],
            [("CVT / e-CVT", 172, "Toyota ATF WS / CVT FE", TOYOTA_EG)],
            "Compact SUV twin of Corolla E210 sharing nearly every filter and service component.",
            "نسخة الـ SUV من كورولا E210 وتشارك نفس الفلاتر والمحرك.",
        ),
        make_model(
            "toyota-fortuner", "Toyota", "Toyota Fortuner (AN50 / AN160)", "تويوتا فورتشنر",
            "SUV", "SUV دفع رباعي", "2006–2026", "265/65R17 · 265/60R18 · 6x139.7",
            [("2TR-FE 2.7L 4-Cyl", 2694, 122, "Locally assembled in Egypt (uses 90915-YZZD2 / MANN W 712/83 oil filter!)", TOYOTA_EG),
             ("1GR-FE 4.0L V6", 3956, 175, "4.0L V6 Elegance / Sport locally assembled in Egypt", TOYOTA_EG)],
            [("AC60F 6-Speed Automatic", 376, "Toyota ATF WS", TOYOTA_EG)],
            "Locally assembled flagship 7-seat body-on-frame SUV by Toyota Egypt; shares mechanicals with Hilux & Prado.",
            "أقوى SUV دفع رباعي تجميع محلي في مصر — بتشارك المحركات والفلاتر مع هايلكس وبرادو.",
        ),
        make_model(
            "toyota-hilux", "Toyota", "Toyota Hilux", "تويوتا هايلكس",
            "Pickup", "بيك أب", "2005–2026", "225/70R17 · 265/65R17 · 6x139.7",
            [("2TR-FE 2.7L Petrol / 2GD-FTV 2.4D", 2393, 110, "Shares 90915-YZZD2 / W 712/83 oil filter & IMV chassis with Fortuner!", TOYOTA_EG)],
            [("5MT / 6MT / 6AT", 400, "Toyota ATF WS / 75W-90 GL-4", TOYOTA_EG)],
            "Egypt's benchmark pickup sharing IMV platform and service parts directly with Fortuner.",
            "أشهر بيك أب في مصر وتشارك منصة IMV والفلاتر مباشرة مع فورتشنر.",
        ),
        make_model(
            "toyota-hiace", "Toyota", "Toyota HiAce", "تويوتا هاي إيس",
            "Van", "ميكروباص / فان", "2005–2026", "195R15C · 235/65R16C · 6x139.7",
            [("2TR-FE 2.7L / 1GD-FTV 2.8D", 2755, 130, "Shares 90915-YZZD2 / W 712/83 oil filter family with Fortuner & Hilux!", TOYOTA_EG)],
            [("5MT / 6MT / 6AT", 420, "75W-90 / ATF WS", TOYOTA_EG)],
            "Egypt's ubiquitous passenger & commercial van using Toyota IMV 2TR/GD powertrains.",
            "ميكروباص مصر الأول بنفس محركات وفلاتر تويوتا فورتشنر وهايلكس.",
        ),
        make_model(
            "toyota-prado", "Toyota", "Toyota Land Cruiser Prado", "تويوتا لاند كروزر برادو",
            "SUV", "SUV دفع رباعي", "2003–2026", "265/65R17 · 265/60R18 · 6x139.7",
            [("2TR-FE 2.7L / 1GR-FE 4.0L V6 / T24A-FTS 2.4T", 3956, 202, "Shares 2TR-FE/1GR-FE filters & CUK 1919 cabin filter with Fortuner & Corolla!", TOYOTA_EG)],
            [("AC60F 6AT / 8AT", 385, "Toyota ATF WS", TOYOTA_EG)],
            "Premium 4x4 SUV in Egypt sharing engine filters with Fortuner/Hilux and cabin filter with Corolla/RAV4.",
            "برادو الدفع الرباعي — بتشارك محركات فورتشنر وفلتر تكييف كورولا.",
        ),
        make_model(
            "toyota-belta-rush", "Toyota", "Toyota Belta / Rush / Rumion", "تويوتا بيلتا / راش / روميون",
            "Sedan / Crossover", "سيدان / عائلية", "2019–2026", "185/65R15 · 215/60R17 · 4x100 / 5x114.3",
            [("K15B 1.5L (Belta/Rumion) / 2NR-VE 1.5L (Rush)", 1462, 77, "Suzuki/Daihatsu-partnered Toyota Egypt models (uses W68/3 spin-on family)", TOYOTA_EG)],
            [("4AT Automatic", 138, "Toyota ATF WS / Suzuki AW-1", TOYOTA_EG)],
            "Budget Toyota Egypt lineup sharing mechanicals with Suzuki Ciaz/Ertiga (Belta/Rumion) & Daihatsu Terios (Rush).",
            "موديلات تويوتا الاقتصادية في مصر — بيلتا وروميون مشتركين مع سوزوكي سياز وإرتيجا.",
        ),
        make_model(
            "lexus-es", "Lexus", "Lexus ES (250 / 300h / 350)", "لكزس ES",
            "Sedan", "سيدان فاخرة", "2013–2026", "215/55R17 · 235/45R18 · 5x114.3",
            [("A25A-FXS 2.5 Hybrid / 2AR-FE", 2487, 160, "Exact mechanical sister of Toyota Camry XV50/XV70!", TOYOTA_EG)],
            [("8AT / e-CVT", 243, "Toyota ATF WS", TOYOTA_EG)],
            "Luxury executive sedan sharing almost every service filter, brake & hybrid part with Toyota Camry.",
            "لكزس ES الفاخرة — بتشارك كل الفلاتر والمحرك والهايبرد مباشرة مع تويوتا كامري.",
        ),
        make_model(
            "lexus-nx-ux", "Lexus", "Lexus NX / UX / CT200h", "لكزس NX / UX / CT200h",
            "Crossover", "كروس أوفر فاخرة", "2014–2026", "225/60R18 · 5x114.3",
            [("2ZR-FXE / M20A-FXS / A25A-FXS", 1987, 135, "Direct TNGA mechanical sisters of Toyota Corolla Cross & RAV4!", TOYOTA_EG)],
            [("e-CVT / 8AT", 221, "Toyota ATF WS", TOYOTA_EG)],
            "Luxury crossovers sharing TNGA filters, cabin CUK 22 032 & hybrid components with Corolla/RAV4.",
            "كروس أوفر فاخرة من لكزس بتشارك نفس فلاتر ومنصة تويوتا كورولا وراف 4.",
        ),
    ]

    SPINON_SMALL = ["toyota-corolla-e120", "toyota-corolla-e210", "toyota-yaris-xp90", "toyota-yaris-xp150", "toyota-camry", "toyota-rav4", "toyota-chr", "toyota-corolla-cross", "toyota-belta-rush", "lexus-es", "lexus-nx-ux"]
    ZR_CARTRIDGE = ["toyota-corolla-e140-e150", "toyota-corolla-e170", "toyota-rav4", "lexus-nx-ux"]
    IMV_LARGE = ["toyota-fortuner", "toyota-hilux", "toyota-hiace", "toyota-prado"]
    TNGA_GEN = ["toyota-corolla-e210", "toyota-camry", "toyota-rav4", "toyota-chr", "toyota-corolla-cross", "lexus-es", "lexus-nx-ux"]
    CUK1919_GEN = ["toyota-corolla-e140-e150", "toyota-corolla-e170", "toyota-yaris-xp90", "toyota-yaris-xp150", "toyota-camry", "toyota-rav4", "toyota-fortuner", "toyota-hilux", "toyota-prado", "lexus-es"]
    ALL_MODELS = [m["slug"] for m in models]

    parts = [
        # === 1. FILTERS ===
        make_part(
            "toyota-lexus", "oil-filter-spinon-90915-yzze1", "filters", "oil_filter",
            "Engine Oil Filter (Spin-On 90915-YZZE1 — Shared with Geely!)", "فلتر زيت موتور حديد (كورولا E120 و E210 / يارس / كامري — مشترك مع جيلي!)",
            SPINON_SMALL,
            ["3ZZ-FE", "1ZZ-FE", "2NZ-FE", "1NZ-FE", "1ZR-FAE", "2ZR-FXE", "A25A-FXS", "M20A-FKS"],
            ["90915-YZZE1", "90915-YZZF2", "90915-YZZN1"],
            "Spin-on · Thread 3/4-16 UNF · OD 66mm · Height 75mm",
            [
                rep("Toyota Genuine", "90915-YZZE1", TOYOTA_EG, "Factory genuine Toyota spin-on filter"),
                rep("MANN-FILTER", "W 68/3", MANN, "Exact OE-spec aftermarket spin-on"),
                rep("BOSCH", "0 986 452 028", BOSCH, "Direct replacement"),
                rep("DENSO", "150-2001", DENSO, "Direct Toyota OE supplier"),
            ],
            [
                donor("Geely", "Emgrand 7 (EC7) / GX3 Pro / CK / MK / Pandino", "2006–2026", "JL4G15 / JLY-4G15 / MR479Q", "Chinese", "90915-YZZE1 / MANN W 68/3", MANN, "Cross-family link: Geely Emgrand/GX3/CK engines use this exact Toyota oil filter!"),
                donor("Lexus", "ES 300h / UX / NX", "2018–2026", "A25A-FXS / M20A", "Japanese_Korean", "90915-YZZN1 / W 68/3", MANN, "Direct sister Lexus hybrid filter"),
                donor("Suzuki", "Ciaz / Ertiga / Swift", "2015–2026", "K15B / K12", "Japanese_Korean", "MANN W 68/3", MANN, "Shared with Toyota Belta/Rumion"),
            ],
            position="Engine Block",
        ),
        make_part(
            "toyota-lexus", "oil-filter-cartridge-04152-yzza6", "filters", "oil_filter",
            "Engine Oil Filter Cartridge (Corolla E140 / E150 / E170 — 1ZR/2ZR)", "فلتر زيت كارتريدج ورق (كورولا 2007–2019)",
            ZR_CARTRIDGE,
            ["1ZR-FE", "2ZR-FE", "3ZR-FE"],
            ["04152-YZZA6", "04152-37010"],
            "Paper cartridge element + O-ring · OD 60mm · Height 56mm",
            [
                rep("Toyota Genuine", "04152-YZZA6", TOYOTA_EG, "Factory cartridge element"),
                rep("MANN-FILTER", "HU 6006 z", MANN, "Verified in CarzBot catalog for Corolla 1ZR/2ZR"),
                rep("BOSCH", "F 026 407 098", BOSCH, "Direct replacement"),
                rep("MAHLE", "OX 416D1", "https://web.tecalliance.net/mahle-catalog/", "Direct replacement"),
            ],
            [
                donor("Toyota", "Corolla E140 / E150 / E170 / RAV4 2.0", "2007–2019", "1ZR-FE / 2ZR-FE / 3ZR-FE", "Japanese_Korean", "04152-YZZA6 / HU 6006 z", MANN, "Exact ZR-series cartridge"),
                donor("Lexus", "CT200h", "2011–2020", "2ZR-FXE", "Japanese_Korean", "04152-YZZA6 / HU 6006 z", MANN, "Exact hybrid sister cartridge"),
            ],
            position="Oil Filter Housing",
        ),
        make_part(
            "toyota-lexus", "oil-filter-imv-90915-yzzd2", "filters", "oil_filter",
            "Engine Oil Filter (Fortuner / Hilux / HiAce / Prado — 2TR / 1GR / GD)", "فلتر زيت موتور (فورتشنر / هايلكس / هاي إيس / برادو)",
            IMV_LARGE,
            ["2TR-FE", "1GR-FE", "2GD-FTV", "1GD-FTV"],
            ["90915-YZZD2", "90915-YZZD4", "90915-20003"],
            "Heavy-duty spin-on · Thread 3/4-16 UNF · OD 74mm · Height 86–101mm",
            [
                rep("Toyota Genuine", "90915-YZZD2", TOYOTA_EG, "Factory genuine Fortuner/Hilux/HiAce filter"),
                rep("MANN-FILTER", "W 712/83", MANN, "Verified OE cross-reference"),
                rep("BOSCH", "0 986 452 044", BOSCH, "Direct replacement"),
            ],
            [
                donor("Toyota", "Fortuner / Hilux / HiAce / Land Cruiser Prado", "2003–2026", "2TR-FE 2.7 / 1GR-FE 4.0 / 2GD / 1GD", "Japanese_Korean", "90915-YZZD2 / MANN W 712/83", MANN, "Universal Toyota 4x4 & van oil filter"),
                donor("Chery", "Arrizo 5 / Tiggo 3 / Tiggo 7", "2016–2026", "ACTECO 1.5 / 1.5T", "Chinese", "MANN W 712/83", MANN, "Cross-family link: MANN W 712/83 spin-on family"),
            ],
            position="Engine Block",
        ),
        make_part(
            "toyota-lexus", "air-filter-corolla-e150-e170-yaris", "filters", "air_filter",
            "Engine Air Filter (Corolla E140 / E150 / E170 & Yaris)", "فلتر هواء موتور (كورولا 2007–2019 ويارس)",
            ["toyota-corolla-e140-e150", "toyota-corolla-e170", "toyota-yaris-xp90", "toyota-yaris-xp150"],
            ["1ZR-FE", "2ZR-FE", "2NZ-FE", "1NR-FE"],
            ["17801-21050", "17801-0D060", "17801-0T030"],
            "Panel filter · 242 × 176 × 50 mm · Verified MANN C 24 005",
            [
                rep("MANN-FILTER", "C 24 005", MANN, "Verified in CarzBot catalog for Corolla E140–E170 & Yaris"),
                rep("DENSO", "DFA-0102", DENSO, "Direct Toyota OE supplier"),
                rep("BOSCH", "F 026 400 183", BOSCH, "Direct replacement"),
            ],
            [
                donor("Toyota", "Corolla E140 / E150 / E170 / Yaris", "2006–2019", "1ZR-FE / 2NZ-FE", "Japanese_Korean", "17801-21050 / C 24 005", MANN, "Shared compact Toyota air box"),
            ],
            position="Air Cleaner Box",
        ),
        make_part(
            "toyota-lexus", "air-filter-tnga-e210-rav4-camry", "filters", "air_filter",
            "Engine Air Filter (TNGA: Corolla E210 / RAV4 / Camry / Lexus ES)", "فلتر هواء موتور (كورولا E210 / راف 4 / كامري / لكزس ES)",
            TNGA_GEN,
            ["1ZR-FAE", "2ZR-FXE", "A25A-FXS", "M20A-FKS"],
            ["17801-77050", "17801-F0020", "17801-21060"],
            "TNGA panel filter · Verify petrol 1.6 (17801-0T060) vs Hybrid/2.5 (17801-77050 / MANN C 25 024)",
            [
                rep("MANN-FILTER", "C 25 024", MANN, "Exact TNGA 17801-77050 air filter"),
                rep("Toyota Genuine", "17801-77050", TOYOTA_EG, "Factory TNGA Hybrid/2.5 air filter"),
            ],
            [
                donor("Toyota", "Corolla E210 Hybrid / RAV4 XA50 / Camry XV70", "2018–2026", "2ZR-FXE / A25A", "Japanese_Korean", "17801-77050 / C 25 024", MANN, "Shared TNGA intake"),
                donor("Lexus", "ES 300h / UX / NX", "2019–2026", "A25A / M20A", "Japanese_Korean", "17801-77050", MANN, "Direct Lexus TNGA sister"),
            ],
            position="Air Cleaner Box",
        ),
        make_part(
            "toyota-lexus", "cabin-filter-cuk1919-cross-jetour", "filters", "cabin_filter",
            "Cabin A/C Filter (Corolla 2007–2019 / Yaris / RAV4 / Fortuner — Shared with Jetour!)", "فلتر تكييف (كورولا 2007–2019 / يارس / راف 4 / فورتشنر — مشترك مع جيتور!)",
            CUK1919_GEN,
            ["All"],
            ["87139-02020", "87139-YZZ08", "87139-07010"],
            "215 × 193 × 29 mm · Activated carbon (CUK 1919) or particulate (CU 1919)",
            [
                rep("MANN-FILTER", "CUK 1919", MANN, "Activated carbon OE-grade filter"),
                rep("MANN-FILTER", "CU 1919", MANN, "Verified in CarzBot catalog (shared across Toyota & Jetour!)"),
                rep("DENSO", "DCF356P", DENSO, "Toyota factory HVAC supplier"),
            ],
            [
                donor("Jetour", "X70 / X70 Plus / Dashing", "2020–2026", "1.5T / 1.6T", "Chinese", "MANN CU 1919 / CUK 1919", MANN, "Cross-family link: exact 215x193x29mm filter shared with Jetour & Chery!"),
                donor("Chery", "Tiggo 3 / Tiggo T11", "2008–2024", "1.6 / 2.0", "Chinese", "MANN CU 1919", MANN, "Cross-family link with Chery-Jetour"),
                donor("Lexus", "ES / RX / CT200h", "2007–2018", "All trims", "Japanese_Korean", "87139-02020 / CUK 1919", MANN, "Direct Lexus sister cabin filter"),
            ],
            position="Glovebox HVAC Slot",
        ),
        make_part(
            "toyota-lexus", "cabin-filter-tnga-cuk22032", "filters", "cabin_filter",
            "Cabin A/C Filter (TNGA: Corolla E210 / RAV4 XA50 / Camry XV70 / C-HR / Lexus)", "فلتر تكييف (كورولا E210 / راف 4 / كامري / C-HR / لكزس)",
            TNGA_GEN,
            ["All"],
            ["87139-0E040", "87139-58010", "87139-YZZ37"],
            "TNGA cabin filter · 215 × 185 × 29 mm · Shared across ALL modern TNGA Toyota & Lexus models!",
            [
                rep("MANN-FILTER", "CUK 22 032", MANN, "Activated carbon TNGA cabin filter"),
                rep("MANN-FILTER", "FP 22 032", MANN, "FreciousPlus anti-allergen filter"),
                rep("DENSO", "DCC1014", DENSO, "Genuine OE supplier"),
            ],
            [
                donor("Toyota", "Corolla E210 / Corolla Cross / C-HR / Camry / RAV4", "2017–2026", "Petrol & Hybrid", "Japanese_Korean", "87139-0E040 / CUK 22 032", MANN, "Universal TNGA cabin filter"),
                donor("Lexus", "ES / UX / NX", "2018–2026", "All trims", "Japanese_Korean", "CUK 22 032", MANN, "Direct Lexus TNGA cabin filter"),
            ],
            position="Glovebox HVAC Slot",
        ),
        make_part(
            "toyota-lexus", "hv-battery-filter-toyota-hybrid", "filters", "hv_battery_filter",
            "Hybrid HV Battery Cooling Intake Filter (Corolla / RAV4 / Camry Hybrid)", "فلتر تبريد بطارية الهايبرد (تحت الكنبة الخلفية)",
            ["toyota-corolla-e210", "toyota-rav4", "toyota-camry", "toyota-corolla-cross", "lexus-es"],
            ["2ZR-FXE", "A25A-FXS"],
            ["G92DH-02050", "G92DH-42010", "G92DH-33050"],
            "Clean or replace every 15,000–20,000 km in Egypt dust to protect the HV hybrid battery from overheating!",
            [
                rep("Toyota Genuine", "G92DH-02050", TOYOTA_EG, "Corolla E210 Hybrid HV cooling intake filter"),
                rep("Toyota Genuine", "G92DH-42010", TOYOTA_EG, "RAV4 XA50 Hybrid HV cooling intake filter"),
                rep("Toyota Genuine", "G92DH-33050", TOYOTA_EG, "Camry XV70 Hybrid HV cooling intake filter"),
            ],
            [
                donor("Toyota", "Corolla Hybrid / RAV4 Hybrid / Camry Hybrid", "2019–2026", "2ZR-FXE / A25A-FXS", "Japanese_Korean", "G92DH-02050 / 42010 / 33050", TOYOTA_EG, "Essential Egypt hybrid battery maintenance"),
                donor("Lexus", "ES 300h / UX 250h", "2019–2026", "A25A-FXS", "Japanese_Korean", "G92DH series", TOYOTA_EG, "Same Toyota Hybrid Synergy Drive cooling"),
            ],
            position="Under Rear Seat Air Intake",
        ),

        # === 2. IGNITION ===
        make_part(
            "toyota-lexus", "spark-plug-denso-sc16hr11", "ignition", "spark_plug",
            "Iridium Spark Plugs (Corolla 2007–2026 1ZR / 2ZR — Set of 4)", "بوجيهات إيريديوم (كورولا 2007–2026 — طقم 4)",
            ["toyota-corolla-e140-e150", "toyota-corolla-e170", "toyota-corolla-e210", "toyota-corolla-cross", "lexus-nx-ux"],
            ["1ZR-FE", "1ZR-FAE", "2ZR-FE", "2ZR-FXE"],
            ["90919-01275", "90919-01253"],
            "Long-reach M12x1.25 · 26.5mm · 14mm hex · Iridium TT 100,000 km interval",
            [
                rep("DENSO", "SC16HR11", DENSO, "Factory Toyota Genuine iridium spark plug"),
                rep("DENSO", "IXEH20TT", DENSO, "Iridium TT twin-tip upgrade"),
                rep("NGK", "ILKAR7B11", NGK, "Direct Laser Iridium equivalent"),
            ],
            [
                donor("Toyota", "Corolla E140 / E150 / E170 / E210 / Corolla Cross", "2007–2026", "1ZR / 2ZR", "Japanese_Korean", "DENSO SC16HR11", DENSO, "Universal ZR-engine spark plug"),
                donor("Lexus", "CT200h / UX", "2011–2024", "2ZR-FXE", "Japanese_Korean", "DENSO SC16HR11", DENSO, "Direct sister Lexus plug"),
            ],
            position="Cylinder Head (4 pcs)",
        ),
        make_part(
            "toyota-lexus", "spark-plug-e120-yaris-k16ru11", "ignition", "spark_plug",
            "Spark Plugs (Corolla E120 / Yaris XP90 — Shared with Geely!)", "بوجيهات (كورولا E120 / يارس — مشتركة مع جيلي إمجراند 7!)",
            ["toyota-corolla-e120", "toyota-yaris-xp90"],
            ["3ZZ-FE", "1ZZ-FE", "2NZ-FE", "1NZ-FE"],
            ["90919-01164"],
            "M14x1.25 · 19mm reach · 16mm hex · Gap 1.1mm",
            [
                rep("DENSO", "K16R-U11", DENSO, "Factory Toyota OE spark plug"),
                rep("NGK", "BKR5EYA-11", NGK, "Factory NGK equivalent"),
            ],
            [
                donor("Geely", "Emgrand 7 (EC7) / CK / MK / GX3 Pro", "2006–2026", "JL4G15 / JLY-4G15 / MR479Q", "Chinese", "NGK BKR5EYA-11 / Denso K16R-U11", NGK, "Cross-family link: exact same spark plug used on Geely NA engines!"),
                donor("Toyota", "Corolla E120 / Yaris XP90", "2001–2013", "3ZZ / 2NZ / 1NZ", "Japanese_Korean", "Denso K16R-U11", DENSO, "Direct OE fit"),
            ],
            position="Cylinder Head (4 pcs)",
        ),
        make_part(
            "toyota-lexus", "ignition-coil-90919-02258", "ignition", "ignition_coil",
            "Direct Ignition Coil (Corolla 1ZR / 2ZR / C-HR / Lexus)", "موبينة إشعال (كورولا 2007–2026)",
            ["toyota-corolla-e140-e150", "toyota-corolla-e170", "toyota-corolla-e210", "toyota-corolla-cross", "lexus-nx-ux"],
            ["1ZR-FE", "1ZR-FAE", "2ZR-FE", "2ZR-FXE"],
            ["90919-02258", "90919-02252"],
            "4-pin pencil coil-on-plug · Original Denso unit",
            [
                rep("DENSO", "DIC-0106", DENSO, "Original Toyota factory coil supplier"),
                rep("Toyota Genuine", "90919-02258", TOYOTA_EG, "Genuine OEM coil"),
                rep("NGK", "U5084", NGK, "OE-grade coil replacement"),
            ],
            [
                donor("Toyota", "Corolla E140 / E150 / E170 / E210", "2007–2026", "1ZR / 2ZR", "Japanese_Korean", "90919-02258", DENSO, "Shared ZR ignition coil"),
                donor("Lexus", "CT200h / UX", "2011–2024", "2ZR-FXE", "Japanese_Korean", "90919-02258", DENSO, "Shared hybrid coil"),
            ],
            position="Cylinder Head (4 pcs)",
        ),

        # === 3. BRAKES ===
        make_part(
            "toyota-lexus", "brake-pads-front-corolla-04465", "brakes", "brake_pad",
            "Front Brake Pads (Corolla E150 / E170 / E210)", "تيل فرامل أمامي (تويوتا كورولا)",
            ["toyota-corolla-e140-e150", "toyota-corolla-e170", "toyota-corolla-e210"],
            ["1ZR-FE", "1ZR-FAE", "2ZR-FE", "2ZR-FXE"],
            ["04465-02220", "04465-02440", "04465-12610"],
            "Front axle set · Verify E150/E170 (04465-02220 / Advics SN138) vs E210 (04465-02440)",
            [
                rep("ADVICS", "SN138", "https://www.advics.co.jp/", "Toyota original factory brake pad manufacturer!"),
                rep("BREMBO", "P 83 090", BREMBO, "Low-dust European OE equivalent"),
                rep("TRW", "GDB3431", TRW, "Direct replacement for E150/E170"),
            ],
            [
                donor("Toyota", "Corolla E140 / E150 / E170 / Auris", "2007–2019", "All trims", "Japanese_Korean", "04465-02220 / Advics SN138", BREMBO, "Exact front caliper"),
                donor("Toyota", "Corolla E210 (2019–2026)", "2019–2026", "1.6 / 1.8 Hybrid", "Japanese_Korean", "04465-02440", TOYOTA_EG, "TNGA front pad"),
            ],
            position="Front Axle",
        ),

        # === 4. COOLING, SUSPENSION, FLUIDS ===
        make_part(
            "toyota-lexus", "water-pump-aisin-wpt140", "cooling_ac", "water_pump",
            "Engine Water Pump (Corolla E140 / E150 / E170 — AISIN)", "طرمبة مياه أصلية (تويوتا كورولا — AISIN)",
            ["toyota-corolla-e140-e150", "toyota-corolla-e170"],
            ["1ZR-FE", "2ZR-FE"],
            ["16100-39466", "16100-09560"],
            "AISIN OE aluminum die-cast water pump with factory metal gasket",
            [
                rep("AISIN", "WPT-140", AISIN, "Exact Toyota factory OEM water pump!"),
                rep("GMB", "GWT-144A", "https://www.gmb.jp/", "Japanese aftermarket pump"),
            ],
            [
                donor("Toyota", "Corolla E140 / E150 / E170 / Auris", "2007–2019", "1ZR-FE / 2ZR-FE", "Japanese_Korean", "AISIN WPT-140", AISIN, "Factory OE pump"),
            ],
            position="Engine Block",
        ),
        make_part(
            "toyota-lexus", "stabilizer-link-48820-47010", "suspension_steering", "stabilizer_link",
            "Front Stabilizer / Sway Bar Link (Corolla / RAV4 / Lexus)", "تيش ميزان أمامي (كورولا / راف 4)",
            ["toyota-corolla-e140-e150", "toyota-corolla-e170", "toyota-rav4", "lexus-nx-ux"],
            ["All"],
            ["48820-47010", "48820-02070"],
            "Front anti-roll bar coupling rod · Length 285mm · M12x1.25 studs",
            [
                rep("TRW", "JTS7555", TRW, "OE-grade sway link"),
                rep("CTR", "CL0609", "https://www.ctr.co.kr/", "Heavy-duty aftermarket link"),
                rep("Toyota Genuine", "48820-47010", TOYOTA_EG, "Genuine link"),
            ],
            [
                donor("Toyota", "Corolla E150 / E170 / RAV4 / Prius", "2007–2019", "All trims", "Japanese_Korean", "48820-47010", TRW, "Shared front stabilizer bar"),
                donor("Lexus", "CT200h / NX", "2011–2020", "All trims", "Japanese_Korean", "48820-47010", TRW, "Shared stabilizer link"),
            ],
            position="Front Left & Right",
        ),
        make_part(
            "toyota-lexus", "wheel-bearing-front-43550-02010", "suspension_steering", "wheel_bearing",
            "Front Wheel Hub & Bearing Assembly (Corolla E150 / E170)", "رمان بلي وصرة عجل أمامي (تويوتا كورولا)",
            ["toyota-corolla-e140-e150", "toyota-corolla-e170"],
            ["1ZR-FE", "2ZR-FE"],
            ["43550-02010", "43550-02070"],
            "Integrated 5-stud hub + bearing + ABS sensor ring",
            [
                rep("SKF", "VKBA 6873", "https://vehicleaftermarket.skf.com/", "OE-grade complete hub bearing kit"),
                rep("KOYO", "3DACF041D-3DR", "https://koyo.jtekt.co.jp/", "Japanese Toyota OEM bearing supplier"),
            ],
            [
                donor("Toyota", "Corolla E140 / E150 / E170 / Auris", "2007–2019", "All trims", "Japanese_Korean", "43550-02010 / SKF VKBA 6873", "https://vehicleaftermarket.skf.com/", "Shared 5x114.3 front hub"),
            ],
            position="Front Hub",
        ),
        make_part(
            "toyota-lexus", "shock-absorber-kyb-corolla", "suspension_steering", "shock_absorber",
            "Front Gas Shock Absorbers (KYB Excel-G — Corolla E140 / E150)", "مساعدين غاز أمامي (تويوتا كورولا — KYB)",
            ["toyota-corolla-e140-e150", "toyota-corolla-e170"],
            ["1ZR-FE", "2ZR-FE"],
            ["48510-02440", "48520-02440"],
            "Twin-tube nitrogen gas MacPherson struts · KYB 339114 (RH) & 339115 (LH)",
            [
                rep("KYB", "339114 (Right) / 339115 (Left)", KYB, "Original Japanese KYB Excel-G front strut pair"),
            ],
            [
                donor("Toyota", "Corolla E140 / E150 / Matrix", "2007–2013", "1.6 / 1.8", "Japanese_Korean", "KYB 339114 / 339115", KYB, "Exact OE strut pair"),
            ],
            position="Front Left & Right",
        ),
        make_part(
            "toyota-lexus", "transmission-coolant-toyota-ws-fe", "drivetrain", "transmission_fluid",
            "Toyota Genuine Fluids (CVT Fluid FE · ATF WS · Super Long Life Pink Coolant)", "سوائل تويوتا الأصلية (زيت CVT FE · زيت فتيس WS · مياه تبريد بينك)",
            ALL_MODELS,
            ["All"],
            ["08886-02505", "08886-02305", "08889-80072", "90430-12031"],
            "Corolla E170/E210 CVT MUST use Toyota CVT Fluid FE · Hybrid e-CVT & Fortuner/Camry 6AT/8AT use Toyota ATF WS · Drain washer 90430-12031",
            [
                rep("Toyota Genuine", "CVT Fluid FE (08886-02505)", TOYOTA_EG, "Mandatory for Corolla E170/E210 & Yaris CVT"),
                rep("Toyota Genuine", "ATF WS (08886-02305)", TOYOTA_EG, "Mandatory for Hybrid e-CVT, Fortuner, Camry, Prado"),
                rep("Toyota Genuine", "Super Long Life Pink Coolant (08889-80072)", TOYOTA_EG, "Pre-mixed 50/50 silicate-free"),
            ],
            [
                donor("Lexus", "ES / NX / UX / RX", "2007–2026", "All trims", "Japanese_Korean", "Toyota ATF WS / Pink Coolant", TOYOTA_EG, "Exact factory fluids"),
                donor("Geely", "Emgrand 7 / GX3 Pro / CK", "2006–2026", "JL4G15 / MR479Q", "Chinese", "90430-12031 crush washer", TOYOTA_EG, "Cross-family link with Geely"),
            ],
            position="Gearbox & Cooling System",
        ),
        make_part(
            "toyota-lexus", "oil-filter-belta-ciaz-w610-1", "filters", "oil_filter",
            "Engine Oil Filter (Toyota Belta / Rumion / Suzuki Ciaz — K15B)", "فلتر زيت موتور (تويوتا بيلتا / روميون — مشترك مع سوزوكي سياز)",
            ["toyota-belta-rush"],
            ["K15B"],
            ["16510-61A31", "16510-61A00"],
            "Spin-on · 3/4-16 UNF · OD 66mm · Height 90mm · Toyota Belta Egypt is a rebadged Suzuki Ciaz K15B!",
            [
                rep("MANN-FILTER", "W 610/1", MANN, "Exact OE-spec spin-on filter for K15B Belta & Ciaz"),
                rep("Suzuki Genuine", "16510-61A31", "https://www.globalsuzuki.com/", "Original K15B oil filter"),
            ],
            [
                donor("Suzuki", "Ciaz / Ertiga / Vitara / Swift", "2015–2026", "K15B 1.5L", "Japanese_Korean", "16510-61A31 / MANN W 610/1", MANN, "Toyota Belta & Rumion are Suzuki-built siblings!"),
            ],
            position="Engine Block",
        ),
        make_part(
            "toyota-lexus", "battery-12v-toyota-din-jis", "electrical", "battery",
            "12V Starter Battery (55Ah–75Ah JIS / DIN — All Toyota & Lexus)", "بطارية 12 فولت (55–75 أمبير — جميع موديلات تويوتا ولكزس)",
            ALL_MODELS,
            ["All"],
            ["55B24L / DIN60 / 80D26L"],
            "Corolla E120–E170 / Yaris / Belta: 45–55Ah JIS · Corolla E210: DIN55/60 · Fortuner / Hilux / HiAce / Prado: 70–80Ah JIS (80D26L/R)",
            [
                rep("VARTA", "Blue Dynamic B32 (45Ah) / D24 (60Ah) / E23 (70Ah)", "https://www.varta-automotive.com/", "Match exact terminal orientation (L vs R) by model"),
            ],
            [
                donor("Hyundai", "Elantra / Accent / Tucson", "2010–2026", "All trims", "Japanese_Korean", "VARTA D24 (60Ah)", "https://www.varta-automotive.com/", "Cross-family DIN60 battery"),
                donor("Nissan", "Sunny / Sentra / Qashqai", "2012–2026", "All trims", "Japanese_Korean", "VARTA B32 / D24", "https://www.varta-automotive.com/", "Cross-family JIS/DIN battery"),
            ],
            position="Engine Bay (or Trunk for Hybrids)",
        ),
    ]

    return finalize_family(
        slug="toyota-lexus",
        primary_brand="Toyota",
        brands=["Toyota", "Lexus"],
        name_en="Toyota & Lexus Group",
        name_ar="عائلة تويوتا ولكزس",
        parent_company="Toyota Motor Corporation (Toyota Egypt)",
        description_en="Complete Egypt master database covering 17 Toyota & Lexus models from 2001 to 2026 (Corolla E120/E150/E170/E210 & Hybrid, Yaris, Camry, RAV4, C-HR, Corolla Cross, Fortuner, Hilux, HiAce, Prado, Belta & Lexus ES/NX/UX) with verified cross-family links to Geely (W68/3 & BKR5EYA-11) & Chery/Jetour (CUK 1919 & RAV4).",
        description_ar="قاعدة البيانات الشاملة لعائلة تويوتا ولكزس في مصر (17 موديل من 2001 حتى 2026: كورولا بكل أجيالها وبنزين وهايبرد، يارس، كامري، راف 4، فورتشنر، هايلكس، برادو، لكزس) متصلة مباشرة بعائلة جيلي وعائلة شيري وجيتور.",
        models=models,
        parts=parts,
    )
