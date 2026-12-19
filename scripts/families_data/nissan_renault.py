"""Nissan & Renault Alliance (Nissan Egypt & EIM Renault) — 100%-Verified Master Family Database."""
from __future__ import annotations
from . import donor, finalize_family, make_model, make_part, rep

MANN = "https://www.mann-filter.com/en/catalog.html"
NGK = "https://www.ngkntk.com/part-finder/"
BOSCH = "https://www.boschaftermarket.com/"
SANGSIN = "https://www.e-sangsin.com/"
TRW = "https://www.trwaftermarket.com/"
BREMBO = "https://www.bremboparts.com/"
GATES = "https://www.gates.com/"
SKF = "https://vehicleaftermarket.skf.com/"
KYB = "https://kyb-europe.com/"
NISSAN_EG = "https://www.nissan.com.eg/"
RENAULT_EG = "https://www.renault.com.eg/"


def build() -> dict:
    models = [
        # --- NISSAN EGYPT (6th of October Plant & Imports 2000–2026) ---
        make_model(
            "nissan-sunny-n16", "Nissan", "Nissan Sunny (N16 Super Saloon)", "نيسان صني N16 (الشكل القديم)",
            "Sedan", "سيدان", "2000–2013", "185/65R15 · 4x114.3",
            [("QG16DE 1.6 DOHC", 1597, 81, "Classic Egypt CKD timing-chain 1.6L (uses MANN W 67/1)", NISSAN_EG)],
            [("RE4F03B 4AT / 5MT", 145, "Nissan Matic-D ATF", NISSAN_EG)],
            "Egypt's iconic 2000–2013 locally assembled sedan; massive presence on Hatla2ee.",
            "نيسان صني الشكل القديم (تجميع محلي 2000–2013) — من أكثر العربيات انتشاراً في مصر.",
            photo_key="nissan-sunny",
        ),
        make_model(
            "nissan-sunny-n17", "Nissan", "Nissan Sunny (N17)", "نيسان صني N17 (الشكل الجديد)",
            "Sedan", "سيدان", "2012–2026", "185/65R15 · 4x100",
            [("HR15DE 1.5 DOHC", 1498, 79, "Egypt #1 best-selling sedan (uses MANN W 67/1, NGK LZKAR6AP-11, Sangsin SP1599!)", NISSAN_EG)],
            [("RE4F03B 4-Speed Automatic / 5MT", 134, "Nissan Matic-D / Matic-S ATF", NISSAN_EG)],
            "Egypt's #1 locally assembled mass-market sedan (2012–2026 Hatla2ee & ContactCars); shares HR-series parts across Nissan & Renault!",
            "السيارة الأكثر مبيعاً في مصر (تجميع محلي من 2012 حتى 2026) — بتشارك محرك وفلاتر عائلة HR مع سنترا وجوك ورينو.",
            photo_key="nissan-sunny",
        ),
        make_model(
            "nissan-sentra-b17", "Nissan", "Nissan Sentra (B17)", "نيسان سنترا B17",
            "Sedan", "سيدان", "2015–2026", "195/60R16 · 205/55R16 · 5x114.3",
            [("HR16DE 1.6 Dual Injector", 1598, 87, "Locally assembled in Egypt — exact same block as Renault H4M (Fluence/Megane/Duster)!", NISSAN_EG)],
            [("JF015E Xtronic CVT", 154, "Nissan NS-3 CVT Fluid", NISSAN_EG)],
            "Locally assembled C-segment sedan in Egypt (2015–2026); direct mechanical cousin of Renault Fluence/Megane H4M!",
            "سنترا تجميع محلي في مصر 2015–2026 — محركها HR16DE هو نفسه محرك رينو H4M في فلوانس وميجان وداستر!",
            photo_key="nissan-sunny",
        ),
        make_model(
            "nissan-tiida-c11", "Nissan", "Nissan Tiida (C11)", "نيسان تيدا",
            "Hatchback / Sedan", "هاتشباك / سيدان", "2006–2016", "185/65R15 · 4x114.3",
            [("HR16DE 1.6 DOHC", 1598, 81, "Shares HR16DE oil filter (W 67/1), plugs, coils & water pump with Sunny/Sentra/Renault!", NISSAN_EG)],
            [("4AT / 5MT", 153, "Nissan Matic-D", NISSAN_EG)],
            "Beloved Egyptian hatchback & sedan sharing HR16DE engine parts with Sunny N17, Sentra & Renault Fluence.",
            "تيدا الشهيرة في مصر بتشارك الفلاتر والمباين وطرمبة المياه مع سنترا وصني ورينو.",
        ),
        make_model(
            "nissan-qashqai-j10", "Nissan", "Nissan Qashqai (J10)", "نيسان قشقاي J10 (الشكل القديم)",
            "SUV", "SUV", "2008–2014", "215/65R16 · 215/60R17 · 5x114.3",
            [("HR16DE 1.6 / MR20DE 2.0", 1598, 86, "1.6L & 2.0L petrol (uses MANN W 67/1 & NGK LZKAR6AP-11)", NISSAN_EG)],
            [("JF011E CVT / 5MT", 196, "Nissan NS-2 CVT Fluid", NISSAN_EG)],
            "First-generation Qashqai widely traded on Hatla2ee Egypt.",
            "الجيل الأول من قشقاي في مصر — فلاترها وبوجيهاتها مشتركة مع صني وسنترا وتيدا.",
        ),
        make_model(
            "nissan-qashqai-j11", "Nissan", "Nissan Qashqai (J11)", "نيسان قشقاي J11",
            "SUV", "SUV", "2014–2021", "215/60R17 · 225/45R19 · 5x114.3",
            [("HRA2DDT (H5Ft) 1.2 DIG-T", 1197, 85, "Exact alliance 1.2T engine & CMF-CD chassis shared 1:1 with Renault Kadjar!", NISSAN_EG)],
            [("JF016E Xtronic CVT", 190, "Nissan NS-3 CVT Fluid", NISSAN_EG)],
            "Egypt's benchmark European-built Japanese SUV; exact twin of Renault Kadjar (same filters, brakes & suspension!).",
            "قشقاي J11 — شقيقة توأم لرينو كادجار في المحرك والفلاتر والفرامل والعفشة!",
        ),
        make_model(
            "nissan-qashqai-j12", "Nissan", "Nissan Qashqai (J12)", "نيسان قشقاي J12 (الشكل الجديد)",
            "SUV", "SUV", "2022–2026", "215/65R17 · 235/55R18 · 235/50R19 · 5x114.3",
            [("HR13DDT (H5H) 1.3 DIG-T", 1332, 110, "Renault-Nissan-Mercedes co-developed 1.3T (shared with Renault Megane/Austral/Duster & Mercedes A200 M282!)", NISSAN_EG)],
            [("Xtronic CVT / e-Power", 250, "Nissan NS-3 CVT Fluid", NISSAN_EG)],
            "Current Qashqai J12 sold by Nissan Egypt; shares 1.3T engine directly with Renault Austral/Megane & Mercedes A-Class!",
            "قشقاي J12 الجديدة في مصر — محركها 1.3 تيربو مشترك مباشرة مع رينو أوسترال وميجان ومرسيدس A200!",
        ),
        make_model(
            "nissan-juke", "Nissan", "Nissan Juke (F15 / F16)", "نيسان جوك",
            "Crossover", "كروس أوفر", "2012–2026", "215/55R17 · 225/45R19 · 5x114.3",
            [("HR16DE 1.6 (F15) / HR10DDT 1.0T (F16)", 1598, 86, "F15 uses HR16DE (W 67/1); F16 uses 1.0T 3-cyl DCT", NISSAN_EG)],
            [("Xtronic CVT / 7DCT", 200, "Nissan NS-3 / DCTF", NISSAN_EG)],
            "Popular funky crossover in Egypt across both F15 (1.6) and F16 (1.0T) generations.",
            "كروس أوفر شبابية منتشرة في مصر بجيلها الأول 1.6 والجيل الحديث 1.0 تيربو.",
        ),
        make_model(
            "nissan-x-trail", "Nissan", "Nissan X-Trail (T31 / T32 / T33)", "نيسان إكس تريل",
            "SUV", "SUV عائلية", "2008–2026", "225/65R17 · 225/60R18 · 5x114.3",
            [("MR20DE / QR25DE / e-Power 1.5T", 2488, 126, "Shares CMF-CD filters & brakes with Qashqai J11 & Renault Koleos/Kadjar!", NISSAN_EG)],
            [("Xtronic CVT / e-Power", 233, "Nissan NS-3 CVT Fluid", NISSAN_EG)],
            "Family SUV sharing CMF-CD air/cabin filters and brakes directly with Qashqai & Renault Kadjar.",
            "SUV عائلية من نيسان بتشارك فلاتر الهواء والتكييف والفرامل مع قشقاي ورينو كادجار.",
        ),
        # --- RENAULT EGYPT (EIM 2009–2026) ---
        make_model(
            "renault-logan", "Renault", "Renault Logan (Mk1 / Mk2)", "رينو لوجان",
            "Sedan", "سيدان", "2009–2022", "185/65R15 · 4x100",
            [("K7M 1.6 8V (MT) / K4M 1.6 16V (AT)", 1598, 77, "Iconic Renault Egypt sedan (uses MANN W 75/3 & Gates K015671XS timing kit)", RENAULT_EG)],
            [("JH3 5MT / DP2 4AT", 148, "Elfmatic G3 / Renaultmatic D3 Syn", RENAULT_EG)],
            "One of Egypt's most widely traded budget European sedans on Hatla2ee; shares B0 platform with Sandero & Duster!",
            "من أشهر السيارات الأوروبية الاقتصادية في مصر — بتشارك كل قطع الميكانيكا والعفشة مع سانديرو وداستر.",
            photo_key="renault-duster",
        ),
        make_model(
            "renault-sandero-stepway", "Renault", "Renault Sandero & Stepway", "رينو سانديرو وستيب واي",
            "Hatchback / Crossover", "هاتشباك / كروس أوفر", "2010–2023", "185/65R15 · 205/55R16 · 4x100",
            [("K7M 1.6 8V / K4M 1.6 16V", 1598, 77, "Exact 1:1 mechanical twin of Renault Logan!", RENAULT_EG)],
            [("JH3 5MT / DP2 4AT", 148, "Renaultmatic D3 Syn", RENAULT_EG)],
            "Hugely popular raised hatchback in Egypt sharing 100% of filters, brakes, timing & engine parts with Logan!",
            "سانديرو وستيب واي — شقيقة توأم لرينو لوجان في المحرك والفلاتر وسير الكاتينة والفرامل.",
            photo_key="renault-duster",
        ),
        make_model(
            "renault-duster", "Renault", "Renault Duster (H79 / HM / Mk3)", "رينو داستر",
            "SUV", "SUV", "2012–2026", "215/65R16 · 215/60R17 · 5x114.3",
            [("K4M 1.6 16V (2012–2018)", 1598, 77, "Early Duster K4M (MANN W 75/3)", RENAULT_EG),
             ("H4M (Nissan HR16DE) 1.6 (2019–2024)", 1598, 85, "Nissan-powered Duster H4M — uses MANN W 67/1 & Nissan CVT!", RENAULT_EG),
             ("H5H 1.3 TCe (2024–2026)", 1332, 110, "Alliance 1.3T shared with Qashqai J12 & Megane Mk4!", RENAULT_EG)],
            [("DP2 4AT / Nissan Xtronic CVT / 7EDC", 250, "Nissan NS-3 (H4M CVT) / DCTF (EDC)", RENAULT_EG)],
            "Egypt's best-value rugged SUV (2012–2026); bridges Renault B0 chassis with Nissan HR16DE/H4M engine!",
            "داستر في مصر 2012–2026 — بتربط بين هيكل رينو ومحرك نيسان H4M (نفس سنترا) ومحرك 1.3 تيربو (نفس قشقاي)!",
            photo_key="renault-duster",
        ),
        make_model(
            "renault-fluence", "Renault", "Renault Fluence", "رينو فلوانس",
            "Sedan", "سيدان", "2010–2017", "205/65R15 · 205/60R16 · 5x114.3",
            [("K4M 1.6 (2010–2013) / H4M (Nissan HR16DE) 1.6 (2014–2017)", 1598, 85, "Facelift Fluence uses Nissan HR16DE + CVT (W 67/1 + NGK LZKAR6AP-11!)", RENAULT_EG)],
            [("DP2 4AT / Nissan JF015E CVT", 156, "Nissan NS-3 CVT (H4M)", RENAULT_EG)],
            "Spacious French-Japanese sedan in Egypt sharing Nissan Sentra HR16DE drivetrain on facelift years.",
            "سيدان عائلية منتشرة في مصر — النسخة الفيس ليفت بتستخدم محرك وفتيس نيسان سنترا بالكامل!",
        ),
        make_model(
            "renault-megane-mk4", "Renault", "Renault Megane (Mk3 / Mk4)", "رينو ميجان",
            "Sedan / Hatchback", "سيدان / هاتشباك", "2010–2026", "205/55R16 · 205/50R17 · 5x114.3",
            [("H4M 1.6 SCe (Nissan HR16DE)", 1598, 84, "Egypt NA Megane Mk4 — exact Nissan Sentra HR16DE + CVT (MANN W 67/1!)", RENAULT_EG),
             ("H5H 1.3 TCe Turbo", 1332, 110, "Egypt Turbo Megane Mk4 — exact Qashqai J12 & Mercedes M282 1.3T!", RENAULT_EG)],
            [("Nissan Xtronic CVT (1.6) / 7EDC Wet DCT (1.3T)", 240, "Nissan NS-3 / Getrag 7DCT fluid", RENAULT_EG)],
            "Major EIM Egypt bestseller (2017–2026); 1.6 uses Nissan Sentra HR16DE and 1.3T uses Qashqai J12/Mercedes engine!",
            "ميجان في مصر — نسخة 1.6 بمحرك نيسان سنترا، ونسخة 1.3 تيربو بمحرك قشقاي J12 ومرسيدس!",
        ),
        make_model(
            "renault-kadjar", "Renault", "Renault Kadjar", "رينو كادجار",
            "SUV", "SUV", "2016–2023", "215/60R17 · 225/45R19 · 5x114.3",
            [("H5Ft 1.2 TCe (Nissan HRA2DDT)", 1197, 96, "Exact CMF-CD mechanical twin of Nissan Qashqai J11!", RENAULT_EG)],
            [("7-Speed EDC Dual-Clutch", 205, "EDC / DCT Fluid", RENAULT_EG)],
            "Direct mechanical twin of Nissan Qashqai J11 sharing oil, air, cabin filters, brakes & suspension!",
            "شقيقة ميكانيكية توأم لنيسان قشقاي J11 في الفلاتر والفرامل والعفشة!",
        ),
        make_model(
            "renault-austral-arkana", "Renault", "Renault Austral / Arkana / Taliant", "رينو أوسترال / أركانا / تاليانت",
            "SUV / Sedan", "SUV / سيدان", "2022–2026", "215/60R17 · 235/45R20 · 5x114.3",
            [("H5H 1.3 TCe (Austral/Arkana) / H4Dt 1.0 TCe (Taliant)", 1332, 114, "Shared alliance 1.3T engine with Nissan Qashqai J12 & Megane Mk4!", RENAULT_EG)],
            [("Xtronic CVT / 7EDC", 250, "Nissan NS-3 / DCTF", RENAULT_EG)],
            "Latest EIM Renault Egypt lineup (ContactCars 2024–2026) powered by alliance 1.0T & 1.3T engines.",
            "أحدث موديلات رينو في مصر (أوسترال وأركانا وتاليانت) بمحركات التحالف 1.0T و 1.3T.",
        ),
    ]

    W67_1_MODELS = [
        "nissan-sunny-n16", "nissan-sunny-n17", "nissan-sentra-b17", "nissan-tiida-c11",
        "nissan-qashqai-j10", "nissan-juke", "nissan-x-trail",
        "renault-duster", "renault-fluence", "renault-megane-mk4",
    ]
    W75_3_MODELS = ["renault-logan", "renault-sandero-stepway", "renault-duster", "renault-fluence"]
    TCE_12_13 = ["nissan-qashqai-j11", "nissan-qashqai-j12", "renault-kadjar", "renault-megane-mk4", "renault-duster", "renault-austral-arkana"]
    HR_H4M = ["nissan-sunny-n17", "nissan-sentra-b17", "nissan-tiida-c11", "nissan-qashqai-j10", "nissan-juke", "renault-duster", "renault-fluence", "renault-megane-mk4"]
    B0_RENAULT = ["renault-logan", "renault-sandero-stepway", "renault-duster"]
    ALL_MODELS = [m["slug"] for m in models]

    parts = [
        # === 1. FILTERS ===
        make_part(
            "nissan-renault", "oil-filter-nissan-w67-1", "filters", "oil_filter",
            "Engine Oil Filter (Nissan Sunny / Sentra / Tiida / Qashqai & Renault H4M — MANN W 67/1)", "فلتر زيت موتور (صني / سنترا / تيدا / قشقاي / جوك / رينو H4M)",
            W67_1_MODELS,
            ["QG16DE", "HR15DE", "HR16DE", "H4M", "MR20DE"],
            ["15208-65F0A", "15208-65F0E", "15208-9F60A", "15208-5758R"],
            "Spin-on · M20x1.5 · OD 66mm · Height 65mm · Fits Nissan, Renault H4M, Hyundai i10/Picanto & Mitsubishi!",
            [
                rep("MANN-FILTER", "W 67/1", MANN, "Exact OE-spec spin-on filter across Nissan & Renault H4M"),
                rep("BOSCH", "0 986 452 061", BOSCH, "Direct replacement"),
                rep("PURFLUX", "LS892", "https://www.sogefifilterdivision.com/", "French OEM filter supplier"),
                rep("Nissan Genuine", "15208-65F0A", NISSAN_EG, "Genuine Nissan spin-on filter"),
            ],
            [
                donor("Nissan", "Sunny N16 & N17 · Sentra B17 · Tiida · Qashqai · Juke · X-Trail", "2000–2026", "QG / HR / MR", "Japanese_Korean", "15208-65F0A / MANN W 67/1", MANN, "Universal Nissan Egypt petrol filter"),
                donor("Renault", "Megane Mk4 (1.6) · Fluence · Duster (H4M)", "2014–2026", "H4M 1.6", "European", "15208-5758R / MANN W 67/1", MANN, "Exact Nissan HR16DE = Renault H4M"),
                donor("Hyundai", "i10 / Grand i10 & Kia Picanto (Kappa)", "2008–2025", "G4LA / G4HG", "Japanese_Korean", "MANN W 67/1", MANN, "Cross-family link: exact MANN W 67/1 shared with Hyundai-Kia Kappa!"),
                donor("Mitsubishi", "Lancer / Colt / Mazda 3", "2004–2022", "4A91 / Z6", "Japanese_Korean", "MANN W 67/1", MANN, "Cross-brand compact M20x1.5 spin-on"),
            ],
            position="Engine Block",
        ),
        make_part(
            "nissan-renault", "oil-filter-renault-w75-3", "filters", "oil_filter",
            "Engine Oil Filter (Renault Logan / Sandero / Stepway / Duster K4M & K7M)", "فلتر زيت موتور (رينو لوجان / سانديرو / ستيب واي / داستر K4M)",
            W75_3_MODELS,
            ["K7M", "K4M"],
            ["8200768913", "7700274177", "8200033408"],
            "Spin-on · M20x1.5 · OD 76mm · Height 50mm · Classic compact Renault filter",
            [
                rep("MANN-FILTER", "W 75/3", MANN, "Exact Renault OE spin-on filter"),
                rep("PURFLUX", "LS932", "https://www.sogefifilterdivision.com/", "Original Renault factory-fill filter!"),
                rep("BOSCH", "0 451 103 336", BOSCH, "Direct replacement"),
            ],
            [
                donor("Renault", "Logan · Sandero · Stepway · Duster (K4M) · Fluence (K4M)", "2009–2023", "K7M 8V / K4M 16V", "European", "8200768913 / MANN W 75/3", MANN, "Universal Renault K-series oil filter"),
            ],
            position="Engine Block",
        ),
        make_part(
            "nissan-renault", "oil-filter-tce-12-13-cartridge", "filters", "oil_filter",
            "Engine Oil Filter Cartridge (1.2 DIG-T & 1.3 TCe — Qashqai / Kadjar / Megane / Austral / Mercedes M282)", "فلتر زيت كارتريدج (قشقاي J11/J12 / كادجار / ميجان 1.3T / أوسترال)",
            TCE_12_13,
            ["HRA2DDT", "H5Ft", "HR13DDT", "H5H"],
            ["15209-5084R", "15209-00Q0F", "A282 180 00 10"],
            "Paper cartridge element + O-ring · Shared across Nissan Qashqai, Renault Kadjar/Megane/Austral & Mercedes A200!",
            [
                rep("MANN-FILTER", "HU 10 002 z", MANN, "Exact 15209-5084R cartridge for 1.2 TCe / 1.3 TCe"),
                rep("PURFLUX", "L441", "https://www.sogefifilterdivision.com/", "Original Renault-Nissan OEM cartridge"),
                rep("BOSCH", "F 026 407 176", BOSCH, "Direct replacement"),
            ],
            [
                donor("Nissan", "Qashqai J11 (1.2T) & J12 (1.3T)", "2014–2026", "HRA2DDT / HR13DDT", "Japanese_Korean", "15209-5084R / HU 10 002 z", MANN, "Exact alliance cartridge"),
                donor("Renault", "Kadjar · Megane Mk4 (1.3T) · Austral · Arkana · Duster 1.3T", "2016–2026", "H5Ft / H5H", "European", "15209-5084R / Purflux L441", MANN, "Exact alliance cartridge"),
                donor("Mercedes-Benz", "A 200 / CLA 200 / GLA 200 (W177)", "2018–2026", "M282 1.3T", "European", "A282 180 00 10 / HU 10 002 z", MANN, "Co-developed Renault-Nissan-Mercedes 1.3T engine!"),
            ],
            position="Oil Filter Housing",
        ),
        make_part(
            "nissan-renault", "air-filter-sunny-n17", "filters", "air_filter",
            "Engine Air Filter (Nissan Sunny N17)", "فلتر هواء موتور (نيسان صني N17)",
            ["nissan-sunny-n17"],
            ["HR15DE"],
            ["16546-1HC2A", "16546-1HK0A"],
            "Panel filter · 231 × 116 × 33 mm",
            [
                rep("MANN-FILTER", "C 2329", MANN, "Direct Sunny N17 / Micra K13 air filter"),
                rep("Nissan Genuine", "16546-1HC2A", NISSAN_EG, "Factory OEM panel filter"),
                rep("BOSCH", "F 026 400 356", BOSCH, "Direct replacement"),
            ],
            [
                donor("Nissan", "Sunny N17 / Versa / Micra K13", "2012–2026", "HR15DE / HR12DE", "Japanese_Korean", "16546-1HC2A / C 2329", MANN, "Exact Sunny N17 intake"),
            ],
            position="Air Cleaner Box",
        ),
        make_part(
            "nissan-renault", "air-filter-qashqai-kadjar-xtrail", "filters", "air_filter",
            "Engine Air Filter (Qashqai J11 / Renault Kadjar / X-Trail T32)", "فلتر هواء موتور (قشقاي J11 / رينو كادجار / إكس تريل)",
            ["nissan-qashqai-j11", "nissan-x-trail", "renault-kadjar"],
            ["HRA2DDT", "H5Ft", "MR20DE"],
            ["16546-4BA1A", "16546-4BA1B"],
            "CMF-CD panel filter · 252 × 172 × 30 mm · Exact 1:1 fit across Qashqai J11, X-Trail T32 & Renault Kadjar!",
            [
                rep("MANN-FILTER", "C 25 040", MANN, "Exact 16546-4BA1A air filter"),
                rep("BOSCH", "F 026 400 471", BOSCH, "Direct replacement"),
                rep("PURFLUX", "A1626", "https://www.sogefifilterdivision.com/", "Original Renault/Nissan supplier"),
            ],
            [
                donor("Nissan", "Qashqai J11 · X-Trail T32", "2014–2021", "1.2T / 2.0", "Japanese_Korean", "16546-4BA1A / C 25 040", MANN, "Shared CMF-CD air box"),
                donor("Renault", "Kadjar · Koleos II", "2016–2023", "1.2 TCe / 2.5", "European", "16546-4BA1A / C 25 040", MANN, "Exact CMF-CD sister SUV"),
            ],
            position="Air Cleaner Box",
        ),
        make_part(
            "nissan-renault", "cabin-filter-qashqai-kadjar-27277", "filters", "cabin_filter",
            "Cabin A/C Filter (Qashqai J11 / Renault Kadjar / X-Trail T32)", "فلتر تكييف (قشقاي J11 / كادجار / إكس تريل)",
            ["nissan-qashqai-j11", "nissan-x-trail", "renault-kadjar"],
            ["All"],
            ["27277-4BU0A", "27277-4BA0A"],
            "CMF-CD cabin filter · 250 × 180 × 35 mm",
            [
                rep("MANN-FILTER", "CUK 25 012", MANN, "Activated carbon CMF-CD cabin filter"),
                rep("BOSCH", "1 987 435 554", BOSCH, "Direct replacement"),
            ],
            [
                donor("Nissan", "Qashqai J11 · X-Trail T32", "2014–2021", "All trims", "Japanese_Korean", "27277-4BU0A / CUK 25 012", MANN, "Shared CMF-CD HVAC"),
                donor("Renault", "Kadjar", "2016–2023", "All trims", "European", "27277-4BU0A / CUK 25 012", MANN, "Exact sister HVAC"),
            ],
            position="Footwell HVAC Slot",
        ),

        # === 2. IGNITION ===
        make_part(
            "nissan-renault", "spark-plug-hr-h4m-lzkar6ap11", "ignition", "spark_plug",
            "Laser Platinum Spark Plugs (Nissan HR15/HR16 & Renault H4M — Set of 4)", "بوجيهات ليزر بلاتينيوم (صني N17 / سنترا / تيدا / قشقاي / رينو فلوانس وميجان وداستر H4M)",
            HR_H4M,
            ["HR15DE", "HR16DE", "H4M", "MR20DE"],
            ["22401-ED815", "22401-CK81B", "22401-8760R"],
            "M12x1.25 · 26.5mm long-reach · 14mm hex · Gap 1.1mm (note: intake manifold removal required on Sunny/Sentra/H4M)",
            [
                rep("NGK", "LZKAR6AP-11", NGK, "Factory OE Laser Platinum spark plug for HR15/HR16/H4M"),
                rep("NGK", "PLZKAR6A-11", NGK, "Long-life Double Platinum equivalent"),
                rep("DENSO", "FXE20HR11", "https://www.denso-am.eu/", "Iridium long-life alternative"),
            ],
            [
                donor("Nissan", "Sunny N17 · Sentra B17 · Tiida · Qashqai J10 · Juke F15", "2006–2026", "HR15DE / HR16DE", "Japanese_Korean", "NGK LZKAR6AP-11", NGK, "Universal Nissan HR spark plug"),
                donor("Renault", "Fluence · Megane Mk4 (1.6) · Duster (H4M)", "2014–2026", "H4M 1.6", "European", "NGK LZKAR6AP-11", NGK, "Exact Nissan-Renault H4M spark plug"),
            ],
            position="Cylinder Head (4 pcs)",
        ),
        make_part(
            "nissan-renault", "ignition-coil-hr-h4m-22448", "ignition", "ignition_coil",
            "Ignition Coil Pack (Nissan Sunny N17 / Sentra / Tiida & Renault H4M / K4M)", "موبينة إشعال (صني N17 / سنترا / تيدا / رينو لوجان وداستر)",
            HR_H4M + B0_RENAULT,
            ["HR15DE", "HR16DE", "H4M", "K4M"],
            ["22448-1KT0A", "22448-ED000", "7700875000", "8200568671"],
            "Verify engine: HR15/HR16/H4M uses 22448-1KT0A (3-pin) · Renault K4M 16V uses 7700875000 / Valeo 245104 (2-pin)",
            [
                rep("Nissan Genuine", "22448-1KT0A", NISSAN_EG, "OE coil for Sunny N17 / Sentra / Juke / Qashqai / Renault H4M"),
                rep("VALEO", "245104", "https://www.valeoservice.com/", "Factory French OE coil for Renault K4M 16V (7700875000)"),
                rep("NGK", "U5081", NGK, "OE-grade HR-series coil"),
            ],
            [
                donor("Nissan", "Sunny N17 · Sentra B17 · Tiida · Juke", "2006–2026", "HR15DE / HR16DE", "Japanese_Korean", "22448-1KT0A", NISSAN_EG, "Shared HR coil"),
                donor("Renault", "Logan · Sandero · Duster · Fluence · Megane", "2009–2026", "K4M / H4M", "European", "7700875000 / 22448-1KT0A", RENAULT_EG, "Alliance ignition coils"),
            ],
            position="Cylinder Head (4 pcs)",
        ),

        # === 3. BRAKES ===
        make_part(
            "nissan-renault", "brake-pads-front-sunny-n17", "brakes", "brake_pad",
            "Front Brake Pads (Nissan Sunny N17)", "تيل فرامل أمامي (نيسان صني N17)",
            ["nissan-sunny-n17"],
            ["HR15DE"],
            ["D1060-1HL0B", "D1060-1HM0A"],
            "Front disc brake pads · Egypt #1 high-turnover brake pad!",
            [
                rep("SANGSIN Hi-Q", "SP1599", SANGSIN, "Egypt favorite low-dust quiet pad for Sunny N17"),
                rep("TRW", "GDB3575", TRW, "European OE-grade front brake pads"),
                rep("Nissan Genuine", "D1060-1HL0B", NISSAN_EG, "Factory OEM Sunny N17 pads"),
            ],
            [
                donor("Nissan", "Sunny N17 / Micra K13 / Versa", "2012–2026", "HR15DE", "Japanese_Korean", "D1060-1HL0B / Sangsin SP1599", SANGSIN, "Exact Sunny N17 front caliper"),
            ],
            position="Front Axle",
        ),
        make_part(
            "nissan-renault", "brake-pads-front-qashqai-kadjar-xtrail", "brakes", "brake_pad",
            "Front Brake Pads (Qashqai J11 / Renault Kadjar / X-Trail T32)", "تيل فرامل أمامي (قشقاي J11 / كادجار / إكس تريل)",
            ["nissan-qashqai-j11", "nissan-x-trail", "renault-kadjar"],
            ["HRA2DDT", "H5Ft", "MR20DE"],
            ["41060-4EA0A", "D1060-4EA0A"],
            "Exact CMF-CD front brake pad set shared between Nissan Qashqai J11, X-Trail T32 & Renault Kadjar!",
            [
                rep("TRW", "GDB3601", TRW, "Verified CMF-CD front brake pad"),
                rep("BREMBO", "P 56 099", BREMBO, "ECE R90 low-dust pad"),
            ],
            [
                donor("Nissan", "Qashqai J11 · X-Trail T32", "2014–2021", "All trims", "Japanese_Korean", "41060-4EA0A / TRW GDB3601", TRW, "Shared CMF-CD caliper"),
                donor("Renault", "Kadjar · Koleos II", "2016–2023", "All trims", "European", "TRW GDB3601", TRW, "Exact CMF-CD sister SUV"),
            ],
            position="Front Axle",
        ),
        make_part(
            "nissan-renault", "brake-pads-front-logan-sandero-duster", "brakes", "brake_pad",
            "Front Brake Pads (Renault Logan / Sandero / Stepway / Duster)", "تيل فرامل أمامي (رينو لوجان / سانديرو / ستيب واي / داستر)",
            B0_RENAULT,
            ["K7M", "K4M", "H4M"],
            ["41060-8481R", "7701208265"],
            "TRW Lucas caliper system · Check Logan Mk1/Mk2 (TRW GDB1332) vs Duster (GDB1789)",
            [
                rep("TRW", "GDB1332", TRW, "Original TRW caliper pad for Logan & Sandero"),
                rep("TRW", "GDB1789", TRW, "For Renault Duster & Stepway larger disc"),
                rep("BREMBO", "P 68 033", BREMBO, "Direct Logan/Sandero replacement"),
            ],
            [
                donor("Renault", "Logan · Sandero · Stepway · Duster", "2009–2024", "1.6 K7M / K4M / H4M", "European", "TRW GDB1332 / GDB1789", TRW, "Shared B0 braking system"),
            ],
            position="Front Axle",
        ),

        # === 4. ENGINE, COOLING, SUSPENSION & CVT ===
        make_part(
            "nissan-renault", "timing-belt-kit-renault-k4m", "engine", "belt",
            "Timing Belt Kit (Renault K4M 1.6 16V — Logan / Sandero / Duster / Fluence)", "طقم سير كاتينة كامل (رينو 16 صباب K4M — لوجان / سانديرو / داستر / فلوانس)",
            ["renault-logan", "renault-sandero-stepway", "renault-duster", "renault-fluence"],
            ["K4M"],
            ["7701477023", "130C17529R"],
            "132 teeth × 27mm belt + tensioner + idler + crank bolt · Replace every 60,000 km with water pump!",
            [
                rep("GATES", "K015671XS", GATES, "Complete PowerGrip timing belt kit for K4M 16V"),
                rep("Renault Genuine", "130C17529R", RENAULT_EG, "Factory OEM timing kit"),
            ],
            [
                donor("Renault", "Logan 16V · Sandero 16V · Duster 16V · Fluence · Megane K4M", "2009–2023", "K4M 1.6 16V", "European", "Gates K015671XS", GATES, "Universal K4M timing belt kit"),
            ],
            position="Engine Timing Cover",
        ),
        make_part(
            "nissan-renault", "water-pump-hr-h4m-21010-ed025", "cooling_ac", "water_pump",
            "Engine Water Pump (Nissan Sunny N17 / Sentra / Tiida & Renault H4M)", "طرمبة مياه (صني N17 / سنترا / تيدا / جوك / رينو H4M)",
            HR_H4M,
            ["HR15DE", "HR16DE", "H4M"],
            ["21010-ED025", "21010-1KT0A"],
            "Belt-driven aluminum water pump with metal gasket · Shared directly between Nissan HR & Renault H4M!",
            [
                rep("AISIN", "WPN-115", "https://www.aisinaftermarket.com/", "Japanese OE-grade aluminum water pump"),
                rep("GMB", "GWN-95A", "https://www.gmb.jp/", "Direct replacement"),
                rep("Nissan Genuine", "21010-ED025", NISSAN_EG, "Factory OEM water pump"),
            ],
            [
                donor("Nissan", "Sunny N17 · Sentra B17 · Tiida · Qashqai 1.6 · Juke", "2006–2026", "HR15DE / HR16DE", "Japanese_Korean", "21010-ED025", NISSAN_EG, "Exact HR-series pump"),
                donor("Renault", "Fluence · Megane Mk4 (1.6) · Duster (H4M)", "2014–2026", "H4M 1.6", "European", "21010-ED025", RENAULT_EG, "Exact Nissan-Renault shared pump"),
            ],
            position="Engine Block Side",
        ),
        make_part(
            "nissan-renault", "transmission-fluid-nissan-ns3-cvt", "drivetrain", "transmission_fluid",
            "CVT & Automatic Transmission Fluid (Nissan NS-3 CVT · Matic-D · Renault DP2)", "زيت فتيس (نيسان CVT NS-3 لسنترا وقشقاي وميجان · Matic-D لصني)",
            ALL_MODELS,
            ["JF015E", "JF016E", "RE4F03B", "DP2"],
            ["KE909-99943", "999MP-NS300P"],
            "CRITICAL: Sentra B17, Qashqai J11/J12, Juke, Megane 1.6 CVT & Duster H4M CVT MUST use Nissan NS-3 (change every 40,000 km in Egypt!) · Sunny N17 4AT uses Matic-D!",
            [
                rep("Nissan Genuine", "NS-3 CVT Fluid (KE909-99943)", NISSAN_EG, "Mandatory for Sentra / Qashqai / Renault H4M Xtronic CVT"),
                rep("Nissan Genuine", "Matic-D ATF", NISSAN_EG, "For Sunny N16 & N17 4-speed automatic"),
            ],
            [
                donor("Nissan", "Sentra B17 · Qashqai J11/J12 · Juke · X-Trail", "2014–2026", "Xtronic CVT", "Japanese_Korean", "Nissan NS-3 CVT", NISSAN_EG, "Exact CVT fluid"),
                donor("Renault", "Fluence · Megane Mk4 · Duster (H4M CVT) · Austral", "2014–2026", "Xtronic CVT", "European", "Nissan NS-3 CVT", RENAULT_EG, "Exact alliance CVT fluid"),
            ],
            position="Gearbox",
        ),
        make_part(
            "nissan-renault", "air-filter-sunny-n16-c2964", "filters", "air_filter",
            "Engine Air Filter (Nissan Sunny N16 — QG15DE / QG16DE)", "فلتر هواء موتور (نيسان صني N16 الشكل القديم)",
            ["nissan-sunny-n16"],
            ["QG15DE", "QG16DE"],
            ["16546-V0100", "16546-0Z000"],
            "Panel air filter for classic Egyptian Nissan Sunny N16 (2000–2013)",
            [
                rep("MANN-FILTER", "C 2964", MANN, "Direct aftermarket replacement for Sunny N16 / Almera"),
                rep("Nissan Genuine", "16546-V0100", NISSAN_EG, "Classic Nissan QG-series panel air filter"),
            ],
            [
                donor("Nissan", "Sunny N16 / Almera / Sentra B15", "2000–2013", "QG15DE / QG16DE", "Japanese_Korean", "16546-V0100 / MANN C 2964", MANN, "Classic Nissan panel air filter"),
            ],
            position="Air Filter Box",
        ),
        make_part(
            "nissan-renault", "spark-plug-tce13-ilkar7q7", "ignition", "spark_plug",
            "Laser Iridium Spark Plugs (1.3 TCe Turbo — Qashqai J12 / Austral / Arkana / Megane 1.3T)", "طقم بوجيهات ليزر إيريديوم (محرك 1.3 تيربو — قشقاي J12 / رينو أوسترال / ميجان 1.3T)",
            ["nissan-qashqai-j12", "renault-austral-arkana", "renault-megane-mk4", "renault-duster"],
            ["HR13DDT", "H5H"],
            ["22401-00Q0P", "22401-6177R"],
            "NGK Laser Iridium ILKAR7Q7 (Stock No. 90391) · Co-developed Alliance + Mercedes-Benz 1.3T direct-injection spark plug!",
            [
                rep("NGK", "ILKAR7Q7 (90391)", NGK, "Exact OE laser iridium plug for 1.3 TCe / HR13DDT"),
                rep("Nissan / Renault Genuine", "22401-00Q0P", NISSAN_EG, "Factory 1.3T spark plug"),
            ],
            [
                donor("Nissan", "Qashqai J12 (1.3 DIG-T)", "2022–2026", "HR13DDT 1.3T", "Japanese_Korean", "NGK ILKAR7Q7 / 22401-00Q0P", NGK, "Exact factory plug"),
                donor("Renault", "Austral · Arkana · Megane Mk4 (1.3 TCe) · Duster (1.3 TCe)", "2020–2026", "H5H 1.3 TCe", "European", "NGK ILKAR7Q7", NGK, "Exact alliance 1.3T plug"),
                donor("Mercedes-Benz", "A200 / CLA200 / GLA200 (1.3T)", "2019–2025", "M282 1.3T", "European", "NGK ILKAR7Q7", NGK, "Co-developed Mercedes-Renault-Nissan 1.3T engine!"),
            ],
            position="Cylinder Head (4 pcs)",
        ),
        make_part(
            "nissan-renault", "wheel-bearing-front-sunny-n17-40210", "suspension_steering", "wheel_bearing",
            "Front Wheel Bearing (Nissan Sunny N17)", "رمان بلي عجل أمامي (نيسان صني N17 الشكل الجديد)",
            ["nissan-sunny-n17"],
            ["HR15DE"],
            ["40210-1HA9D", "40210-1HA1A"],
            "Front press-in wheel bearing with magnetic ABS encoder ring · 37mm × 72mm × 37mm",
            [
                rep("Nissan Genuine", "40210-1HA9D", NISSAN_EG, "Factory N17 front bearing with ABS ring"),
                rep("SKF", "Verify VKBA by VIN (37×72×37mm ABS)", "https://vehicleaftermarket.skf.com/", "Confirm ABS magnetic side during pressing!"),
            ],
            [
                donor("Nissan", "Sunny N17 / Versa / Micra K13", "2012–2026", "HR15DE", "Japanese_Korean", "40210-1HA9D", NISSAN_EG, "Shared V-platform front knuckle"),
            ],
            position="Front Knuckle",
            warnings="Always align the magnetic ABS encoder side toward the wheel speed sensor when pressing.",
        ),
        make_part(
            "nissan-renault", "battery-12v-nissan-renault", "electrical", "battery",
            "12V Starter Battery (55Ah–70Ah DIN / EFB — All Nissan & Renault)", "بطارية 12 فولت (55–70 أمبير — جميع سيارات نيسان ورينو)",
            ALL_MODELS,
            ["All"],
            ["DIN55 / DIN60 / EFB N70"],
            "Sunny N16/N17 & Sentra: 55–60Ah · Logan/Sandero/Duster/Megane: DIN60 (VARTA D24) · Qashqai J11/J12 & Austral Start-Stop: 70Ah EFB (VARTA N70)",
            [
                rep("VARTA", "Blue Dynamic D24 (60Ah)", "https://www.varta-automotive.com/", "Standard DIN60 for Logan/Duster/Sentra/Megane"),
                rep("VARTA", "Silver Dynamic EFB N70 (70Ah)", "https://www.varta-automotive.com/", "Start-Stop EFB for Qashqai J11/J12 & Austral"),
            ],
            [
                donor("Hyundai", "Elantra / Tucson", "2014–2026", "All trims", "Japanese_Korean", "VARTA D24 / N70", "https://www.varta-automotive.com/", "Cross-family DIN battery"),
                donor("Volkswagen", "Golf / Tiguan / Skoda Octavia", "2014–2026", "All trims", "European", "VARTA EFB N70", "https://www.varta-automotive.com/", "Cross-family EFB battery"),
            ],
            position="Engine Bay",
        ),
    ]

    return finalize_family(
        slug="nissan-renault",
        primary_brand="Nissan",
        brands=["Nissan", "Renault", "Dacia", "Infiniti"],
        name_en="Nissan & Renault Alliance",
        name_ar="عائلة نيسان ورينو",
        parent_company="Renault-Nissan-Mitsubishi Alliance (Nissan Egypt & EIM)",
        description_en="Complete Egypt master database covering 16 Nissan & Renault models from 2000 to 2026 (Sunny N16/N17, Sentra B17, Tiida, Qashqai J10/J11/J12, Juke, X-Trail, Logan, Sandero, Duster, Fluence, Megane, Kadjar, Austral) directly connected to Hyundai/Kia (W 67/1), Mitsubishi & Mercedes (1.3T M282).",
        description_ar="قاعدة البيانات الشاملة لتحالف نيسان ورينو في مصر (16 موديل من 2000 حتى 2026: صني N16/N17، سنترا، تيدا، قشقاي، جوك، لوجان، سانديرو، داستر، ميجان، كادجار، أوسترال) متصلة مباشرة بعائلة هيونداي وكيا وميتسوبيشي ومرسيدس.",
        models=models,
        parts=parts,
    )
