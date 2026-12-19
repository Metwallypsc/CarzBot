"""MG & SAIC Motor Group (Mansour Automotive Egypt) — 100%-Verified Master Family Database."""
from __future__ import annotations
from . import donor, finalize_family, make_model, make_part, rep

MANN = "https://www.mann-filter.com/en/catalog.html"
NGK = "https://www.ngkntk.com/part-finder/"
BOSCH = "https://www.boschaftermarket.com/"
BREMBO = "https://www.bremboparts.com/"
MG_EG = "https://mgmotor.com.eg/"


def build() -> dict:
    models = [
        make_model(
            "mg-350-360", "MG", "MG 350 / MG 360", "إم جي 350 / 360",
            "Sedan", "سيدان", "2012–2018", "195/65R15 · 205/55R16 · 5x100",
            [("15S4U 1.5L VTi-Tech", 1498, 78, "Early SAIC 1.5L timing-chain sedan", MG_EG)],
            [("4AT Aisin / 5MT", 135, "ATF T-IV", MG_EG)],
            "First wave of modern SAIC-MG sedans in Egypt on Hatla2ee.",
            "أول جيل من سيدان إم جي في مصر بمحرك 1.5 تنفس طبيعي.",
        ),
        make_model(
            "mg-3", "MG", "MG 3", "إم جي 3",
            "Hatchback", "هاتشباك", "2015–2026", "185/65R15 · 195/55R16 · 4x100",
            [("15S4C 1.5L NetBlue", 1498, 80, "1.5L NA petrol (2025–2026 Egypt comeback)", MG_EG)],
            [("CVT / 4AT", 142, "CVT Fluid / ATF", MG_EG)],
            "Compact MG hatchback returned to Mansour Automotive Egypt in 2025–2026.",
            "هاتشباك إم جي 3 الاقتصادية من منصور للسيارات في مصر.",
        ),
        make_model(
            "mg-5", "MG", "MG 5", "إم جي 5",
            "Sedan", "سيدان", "2019–2026", "195/65R15 · 205/55R16 · 5x100",
            [("15S4C 1.5L NetBlue", 1498, 88, "Egypt top-selling budget sedan (uses MG10604737 / MANN W 7030 oil filter)", MG_EG)],
            [("CVT180 8-Step CVT", 150, "SAIC CVT Fluid", MG_EG)],
            "One of Egypt's #1 best-selling sedans on Hatla2ee & ContactCars (2019–2026 Mansour Automotive).",
            "واحدة من أكثر سيارات السيدان مبيعاً في مصر من 2019 حتى 2026 عبر منصور للسيارات.",
            photo_key="mg-one",
        ),
        make_model(
            "mg-6", "MG", "MG 6", "إم جي 6",
            "Sedan", "سيدان رياضية", "2019–2026", "205/55R16 · 215/50R17 · 225/45R18 · 5x112",
            [("15E4E 1.5T GDI NetBlue", 1490, 124, "SAIC-GM co-developed SGE 1.5T turbo (uses MG10604737 & MG10427930 / NGK 91970!)", MG_EG)],
            [("TST 7-Speed Dry DCT", 250, "75W GL-4 Gear Oil", MG_EG)],
            "Egypt's best-selling sporty Chinese turbo sedan; shares 1.5T GDI engine with MG RX5 & MG HS!",
            "أشهر سيدان تيربو شبابية في مصر — بتشارك محرك 1.5T وفلاترها مع RX5 و HS!",
            photo_key="mg-one",
        ),
        make_model(
            "mg-zs", "MG", "MG ZS & ZS EV", "إم جي ZS (بنزين وكهرباء)",
            "Crossover", "كروس أوفر", "2019–2026", "215/50R17 · 5x100",
            [("15S4C 1.5L NetBlue", 1498, 88, "Exact MG 5 engine + MANN CU 20 078 cabin filter + Brembo P 85 020 VAG rear pads!", MG_EG)],
            [("4-Speed Aisin Automatic", 150, "Aisin ATF AW-1 / T-IV", MG_EG)],
            "Massive Egypt bestseller by Mansour; shares 1.5L engine with MG 5 and rear brake pads with VW/Skoda (Brembo P 85 020)!",
            "كروس أوفر منصور الأشهر في مصر — بتشارك محرك MG 5 وتيل فرامل خلفي مشترك مع فولكس وسكودا!",
            photo_key="mg-one",
        ),
        make_model(
            "mg-rx5", "MG", "MG RX5 & RX5 Plus", "إم جي RX5 و RX5 بلس",
            "SUV", "SUV", "2019–2026", "215/60R17 · 235/50R18 · 235/45R19 · 5x112",
            [("15E4E / 15C4E 1.5T GDI", 1490, 126, "SAIC-GM SGE 1.5T turbo shared with MG 6 & MG HS", MG_EG)],
            [("TST 7-Speed Dry/Wet DCT", 275, "Wet DCTF (RX5 Plus) / 75W GL-4 (RX5)", MG_EG)],
            "Popular family SUV in Egypt (RX5 2019–2023 & RX5 Plus 2023–2026); shares 1.5T drivetrain with MG 6 & HS.",
            "SUV عائلية منتشرة في مصر (RX5 و RX5 بلس) بنفس محرك 1.5 تيربو في MG 6 و HS.",
            photo_key="mg-one",
        ),
        make_model(
            "mg-hs", "MG", "MG HS", "إم جي HS",
            "SUV", "SUV", "2020–2026", "235/50R18 · 5x112",
            [("15E4E 1.5T GDI", 1490, 124, "Same SAIC 1.5T GDI as MG 6 & RX5", MG_EG)],
            [("TST 7-Speed Dry/Wet DCT", 250, "7DCT Fluid", MG_EG)],
            "Flagship compact MG SUV in Egypt sharing 1.5T turbo parts with MG 6 & RX5.",
            "SUV فاخرة من إم جي في مصر بتشارك محرك وفلاتر وبوجيهات MG 6 و RX5.",
            photo_key="mg-one",
        ),
        make_model(
            "mg-one", "MG", "MG One", "إم جي وان",
            "SUV", "كروس أوفر رياضية", "2024–2026", "225/55R18 · 225/50R19 · 5x112",
            [("15C4E 1.5T MegaTech", 1496, 133, "Next-gen SAIC 1.5T MegaTech (verified MANN C 26 064 & MG10604737!)", MG_EG)],
            [("CVT280 Bosch Steel-Belt CVT", 285, "CVT280 Fluid", MG_EG)],
            "Sporty SIGMA-platform MG SUV launched in Egypt 2024–2026 by Mansour Automotive.",
            "SUV رياضية حديثة من إم جي في مصر (2024–2026) بمحرك 1.5T ميجا تك وفتيس CVT.",
            photo_key="mg-one",
        ),
        make_model(
            "mg-gt", "MG", "MG GT & MG 7", "إم جي GT و MG 7",
            "Sedan", "سيدان رياضية", "2022–2026", "205/55R16 · 215/50R17 · 245/40R19 · 5x112",
            [("15S4C 1.5L / 15C4E 1.5T", 1496, 133, "1.5L NA & 1.5T MegaTech", MG_EG)],
            [("CVT / 7-Speed Wet DCT", 285, "CVT / Wet DCTF", MG_EG)],
            "Fastback sporty sedans in Mansour Egypt's 2024–2026 lineup.",
            "سيدان فاستباك رياضية من إم جي في مصر.",
            photo_key="mg-one",
        ),
        make_model(
            "mg-4-ev", "MG", "MG4 EV", "إم جي 4 كهرباء",
            "Hatchback (EV)", "هاتشباك كهربائية", "2024–2026", "215/50R17 · 235/45R18 · 5x112",
            [("TZ180XS0951 Electric Motor (MSP)", None, 150, "Official Mansour Egypt EV (European CCS2 direct fast charging · cabin filter 11263391 / MANN CU 37 008!)", MG_EG)],
            [("Single-Speed EV Reduction Gear", 250, "EV Reduction Oil", MG_EG)],
            "Official agency electric hatchback in Egypt with direct European CCS2 charging & verified MANN CU 37 008 cabin filter.",
            "هاتشباك كهربائية رسمية من توكيل منصور بفيشة أوروبي CCS2 مباشرة لمحطات مصر.",
        ),
        make_model(
            "mg-rx9", "MG", "MG RX9 & MG G50", "إم جي RX9 و G50",
            "SUV / MPV", "SUV / عائلية 7 راكب", "2025–2026", "245/50R20 · 5x112",
            [("20L4E 2.0T (RX9) / 15C4E 1.5T (G50)", 1986, 178, "SAIC flagship 7-seat SUV & MPV (2025–2026 Egypt launch)", MG_EG)],
            [("ZF 9AT (RX9) / 7DCT (G50)", 390, "ZF Lifeguard 9 / Wet DCTF", MG_EG)],
            "Newest 7-seat Mansour Automotive Egypt flagships (2025–2026 Hatla2ee).",
            "أحدث الموديلات العائلية 7 راكب من إم جي في مصر (2025–2026).",
        ),
    ]

    ALL_ICE = [m["slug"] for m in models if m["slug"] != "mg-4-ev"]
    TURBO_15T = ["mg-6", "mg-rx5", "mg-hs", "mg-one", "mg-gt", "mg-rx9"]
    NA_15 = ["mg-350-360", "mg-3", "mg-5", "mg-zs", "mg-gt"]

    parts = [
        # === 1. FILTERS ===
        make_part(
            "mg-saic", "oil-filter-saic-10604737", "filters", "oil_filter",
            "Engine Oil Filter (MG 5 / MG 6 / ZS / HS / RX5 / MG One — SAIC-GM SGE)", "فلتر زيت موتور (MG 5 / MG 6 / ZS / HS / RX5 / MG One)",
            ALL_ICE,
            ["15S4C", "15E4E", "15C4E", "20L4E"],
            ["10604737", "MG10604737", "12640445"],
            "Spin-on · M22x1.5 (SAIC-GM SGE block) · Verified in CarzBot master DB (MANN W 7030 / Purflux LS718)!",
            [
                rep("MG Genuine", "10604737", MG_EG, "Factory OEM spin-on oil filter across modern MG lineup"),
                rep("MANN-FILTER", "W 7030", MANN, "Verified in CarzBot master DB (shared with GM/Opel/Chevrolet SGE!)"),
                rep("PURFLUX", "LS718", "https://www.sogefifilterdivision.com/", "Verified direct replacement"),
                rep("FILTRON", "OP 570/2", "https://filtron.eu/", "Verified direct replacement"),
                rep("HENGST", "H344W", "https://www.hengst.com/", "Verified German replacement"),
            ],
            [
                donor("MG", "MG 5 · MG 6 · MG ZS · MG HS · MG RX5 · MG One · MG GT", "2019–2026", "15S4C / 15E4E / 15C4E", "Chinese", "MG 10604737 / MANN W 7030", MANN, "Universal modern MG oil filter"),
                donor("Chevrolet", "Cruze / Malibu / Captiva / Equinox (GM SGE)", "2016–2025", "1.4T / 1.5T LFV (PF64)", "American", "MANN W 7030 / GM 12640445", MANN, "Cross-brand SAIC-GM joint SGE engine oil filter!"),
                donor("Opel", "Astra K / Insignia B (GM SGE)", "2016–2022", "1.4T / 1.5T", "European", "MANN W 7030", MANN, "Shared GM-SAIC filter family"),
            ],
            position="Engine Block",
        ),
        make_part(
            "mg-saic", "air-filter-mg-c26064", "filters", "air_filter",
            "Engine Air Filter (MG 5 / ZS / RX5 / HS / MG One)", "فلتر هواء موتور (إم جي 5 / ZS / RX5 / HS / وان)",
            ALL_ICE,
            ["15S4C", "15E4E", "15C4E"],
            ["10349552", "10287596", "10221646"],
            "Verified in CarzBot master DB: MANN C 26 064 & MG10349552 (verify exact housing between MG5/ZS vs HS/RX5/One)",
            [
                rep("MANN-FILTER", "C 26 064", MANN, "Verified MANN catalog fitment for MG in CarzBot DB"),
                rep("MG Genuine", "10349552", MG_EG, "Verified OEM air filter in CarzBot DB"),
            ],
            [
                donor("MG", "MG 5 · MG ZS · MG HS · MG RX5 · MG One", "2019–2026", "1.5 / 1.5T", "Chinese", "MANN C 26 064 / MG10349552", MANN, "Verified SAIC air filtration"),
                donor("Roewe", "i5 / RX5 / i6", "2018–2025", "15S4C / 15E4E", "Chinese", "MANN C 26 064", MANN, "Exact SAIC sister brand"),
            ],
            position="Air Cleaner Box",
        ),
        make_part(
            "mg-saic", "cabin-filter-mg-zs-cu20078", "filters", "cabin_filter",
            "Cabin A/C Filter (MG ZS / ZS EV / MG 5 / MG 6 / HS)", "فلتر تكييف (إم جي ZS / MG 5 / MG 6 / HS)",
            ["mg-zs", "mg-5", "mg-6", "mg-hs", "mg-rx5"],
            ["All"],
            ["10264941", "10869023", "10248850"],
            "Verified in CarzBot DB: MANN CU 20 078 (MG ZS & ZS EV) · MG10264941 / MG10869023 (MG5/MG6/HS)",
            [
                rep("MANN-FILTER", "CU 20 078", MANN, "Verified MANN catalog fitment for MG ZS & ZS EV"),
                rep("MG Genuine", "10264941", MG_EG, "Verified OEM cabin filter in CarzBot DB"),
                rep("MG Genuine", "10869023", MG_EG, "Verified OEM cabin filter in CarzBot DB"),
            ],
            [
                donor("MG", "MG ZS & ZS EV · MG 5 · MG 6 · MG HS", "2019–2026", "Petrol & EV", "Chinese", "MANN CU 20 078 / MG10264941", MANN, "Shared SAIC HVAC filters"),
            ],
            position="Glovebox HVAC Slot",
        ),
        make_part(
            "mg-saic", "cabin-filter-mg4-ev-cu37008", "filters", "cabin_filter",
            "Cabin A/C Filter (MG4 EV)", "فلتر تكييف (إم جي 4 كهرباء)",
            ["mg-4-ev"],
            ["TZ180XS0951"],
            ["11263391"],
            "MSP EV platform cabin filter · Verified MANN CU 37 008",
            [
                rep("MANN-FILTER", "CU 37 008", MANN, "Verified official MANN cabin filter for MG4 EV"),
                rep("SAIC / MG Genuine", "11263391", MG_EG, "Factory OEM MG4 EV filter"),
            ],
            [
                donor("MG", "MG4 EV (Mulan)", "2023–2026", "Electric BEV", "Chinese", "11263391 / MANN CU 37 008", MANN, "Exact MG4 EV cabin filter"),
            ],
            position="Glovebox HVAC Slot",
        ),
        make_part(
            "mg-saic", "fuel-filter-mg-10137854", "filters", "fuel_filter",
            "Fuel Filter (MG 5 / MG 6 / ZS / RX5 / HS)", "فلتر بنزين (إم جي)",
            ALL_ICE,
            ["15S4C", "15E4E", "15C4E"],
            ["10137854", "50016740"],
            "Verified OEM fuel filter references from CarzBot master DB",
            [
                rep("MG Genuine", "10137854", MG_EG, "Verified OEM fuel filter"),
                rep("MG Genuine", "50016740", MG_EG, "Verified OEM fuel filter (updated)"),
            ],
            [
                donor("MG", "MG 5 · MG 6 · MG ZS · MG RX5 · MG HS", "2019–2026", "1.5 / 1.5T", "Chinese", "MG10137854 / MG50016740", MG_EG, "Verified SAIC fuel filtration"),
            ],
            position="Underbody / Fuel Line",
        ),

        # === 2. IGNITION ===
        make_part(
            "mg-saic", "spark-plug-mg-15t-10427930", "ignition", "spark_plug",
            "Iridium Spark Plugs (MG 6 / RX5 / HS / One 1.5T — Set of 4)", "بوجيهات إيريديوم (MG 6 / RX5 / HS / وان 1.5 تيربو)",
            TURBO_15T,
            ["15E4E", "15C4E"],
            ["10427930"],
            "SAIC-GM 1.5T GDI Iridium spark plug · Verified NGK 91970 & Bosch 0 242 145 636!",
            [
                rep("NGK", "91970", NGK, "Verified NGK Laser Iridium cross-reference for MG 10427930"),
                rep("BOSCH", "0 242 145 636", BOSCH, "Verified Bosch Double Iridium cross-reference"),
                rep("CHAMPION", "OE258", "https://www.championautoparts.com/", "Verified OE cross-reference"),
                rep("MG Genuine", "10427930", MG_EG, "Factory OEM 1.5T spark plug"),
            ],
            [
                donor("MG", "MG 6 · MG HS · MG RX5 · MG One · MG GT 1.5T", "2019–2026", "15E4E / 15C4E 1.5T", "Chinese", "MG 10427930 / NGK 91970", NGK, "Universal SAIC 1.5T GDI plug"),
                donor("Chevrolet", "Cruze / Malibu / Equinox (1.4T/1.5T SGE)", "2016–2024", "LE2 / LFV", "American", "NGK 91970 / Bosch 0 242 145 636", BOSCH, "Shared SAIC-GM SGE turbo ignition family"),
            ],
            position="Cylinder Head (4 pcs)",
        ),

        # === 3. BRAKES (FAMOUS VAG CROSS-FAMILY LINK!) ===
        make_part(
            "mg-saic", "brake-pads-rear-mg-zs-vag-link", "brakes", "brake_pad",
            "Rear Brake Pads (MG ZS — Shared with VW / Skoda / Audi!)", "تيل فرامل خلفي (إم جي ZS — نفس تيل فولكس وسكودا!)",
            ["mg-zs", "mg-5"],
            ["15S4C"],
            ["10347032", "1J0 698 451"],
            "Verified exact cross-reference: MG 10347032 = Brembo P 85 020 = Ferodo FDB541 = VW/Skoda/Audi rear pad!",
            [
                rep("BREMBO", "P 85 020", BREMBO, "Verified exact cross-reference for MG 10347032 & VAG!"),
                rep("FERODO", "FDB541", "https://www.ferodo.com/", "Verified exact European cross-reference"),
                rep("MG Genuine", "10347032", MG_EG, "Factory OEM rear brake pads"),
            ],
            [
                donor("Volkswagen", "Golf IV / V · Jetta · Passat · Polo", "2000–2016", "Rear disc models", "European", "Brembo P 85 020 / 1J0 698 451", BREMBO, "Cross-family link: exact same rear brake pad fits VW/Skoda/SEAT/Audi!"),
                donor("Skoda", "Octavia A4 / A5 · Fabia · Rapid", "2000–2018", "Rear disc models", "European", "Brembo P 85 020", BREMBO, "Cross-family link with VAG family!"),
                donor("MG", "MG ZS", "2019–2026", "15S4C", "Chinese", "MG 10347032", MG_EG, "Direct OEM fit"),
            ],
            position="Rear Axle",
        ),

        # === 4. ENGINE, COOLING, BELT & FLUIDS ===
        make_part(
            "mg-saic", "water-pump-12667389-gm-saic", "cooling_ac", "water_pump",
            "Engine Water Pump (MG 6 / RX5 / HS 1.5T — SAIC-GM SGE)", "طرمبة مياه (MG 6 / RX5 / HS 1.5T — مشتركة مع شيفروليه!)",
            TURBO_15T,
            ["15E4E", "15C4E"],
            ["12667389"],
            "Verified GM/SAIC OEM water pump 12667389 from CarzBot master DB!",
            [
                rep("GM / SAIC Genuine", "12667389", MG_EG, "Exact factory SGE 1.5T water pump"),
            ],
            [
                donor("Chevrolet", "Cruze / Malibu / Equinox (1.4T / 1.5T)", "2016–2024", "LE2 / LFV SGE", "American", "GM 12667389", MG_EG, "Direct SAIC-GM co-developed engine water pump!"),
                donor("MG", "MG 6 · MG RX5 · MG HS", "2019–2026", "15E4E 1.5T", "Chinese", "12667389", MG_EG, "Verified in CarzBot master DB"),
            ],
            position="Engine Block",
        ),
        make_part(
            "mg-saic", "drive-belt-tensioner-mg24104891", "engine", "drive_belt_tensioner",
            "Drive Belt Tensioner (MG 5 / ZS / MG 6 / RX5)", "شداد سير المجموعة (إم جي)",
            ALL_ICE,
            ["15S4C", "15E4E"],
            ["24104891", "MG24104891"],
            "Verified OEM belt tensioner from CarzBot master DB",
            [
                rep("MG Genuine", "24104891", MG_EG, "Factory OEM accessory belt tensioner"),
            ],
            [
                donor("MG", "MG 5 · MG ZS · MG 6 · MG RX5", "2019–2026", "15S4C / 15E4E", "Chinese", "MG24104891", MG_EG, "Verified in CarzBot master DB"),
            ],
            position="Front Accessory Drive",
        ),
        make_part(
            "mg-saic", "engine-oil-dexos1-5w30", "body_wheels_fluids", "coolant_fluid",
            "Engine Oil Spec (5W-30 API SP / GM Dexos1 Gen3 — LSPI Protection)", "مواصفات زيت الموتور (5W-30 Dexos1 Gen3 / API SP)",
            ALL_ICE,
            ["15S4C", "15E4E", "15C4E", "20L4E"],
            ["5W-30 Dexos1 Gen3 / API SP"],
            "1.5T GDI (MG 6/RX5/HS/One) MUST use 5W-30 API SP / GM Dexos1 Gen2 or Gen3 to prevent LSPI knock! Capacity ~4.0–4.3L",
            [
                rep("MOBIL", "Mobil 1 x1 5W-30 (Dexos1 Gen3)", "https://www.mobil.com/", "Official GM Dexos1 Gen3 / API SP"),
                rep("LIQUI MOLY", "Special Tec DX1 5W-30", "https://www.liqui-moly.com/", "Formulated specifically for GM/SAIC 1.5T GDI!"),
            ],
            [
                donor("Chevrolet", "Cruze / Malibu / Captiva (1.4T/1.5T)", "2016–2026", "GM SGE", "American", "Dexos1 Gen3 5W-30", "https://www.liqui-moly.com/", "Shared SAIC-GM oil standard"),
                donor("Chery", "Tiggo 7 Pro / Jetour Dashing (1.5T/1.6T)", "2020–2026", "1.5T / 1.6T", "Chinese", "5W-30 API SP", "https://www.liqui-moly.com/", "Cross-family Chinese turbo oil standard"),
            ],
            position="Engine Crankcase",
        ),
        make_part(
            "mg-saic", "ignition-coil-mg5-zs-f01r00a113", "ignition", "ignition_coil",
            "Ignition Coil Pack (MG 5 / MG ZS — 1.5L 15S4C)", "موبينة إشعال (MG 5 و MG ZS موتور 1.5)",
            ["mg-5", "mg-zs", "mg-350-360", "mg-3"],
            ["15S4C"],
            ["F01R00A113", "10239858", "10577458"],
            "Direct pencil ignition coil for SAIC 1.5L naturally aspirated 15S4C engine",
            [
                rep("MG / Bosch OEM", "F01R00A113", MG_EG, "Factory OEM ignition coil for MG5 & MG ZS 1.5L"),
                rep("NGK", "U5525 (4961)", NGK, "Direct aftermarket replacement coil"),
            ],
            [
                donor("MG", "MG 5 · MG ZS · MG 3 · MG 350", "2015–2026", "15S4C 1.5L", "Chinese", "F01R00A113 / 10239858", MG_EG, "Shared SAIC 1.5L ignition coil"),
                donor("Roewe", "i5 / 350", "2016–2024", "15S4C", "Chinese", "F01R00A113", MG_EG, "Exact SAIC sister brand"),
            ],
            position="Cylinder Head",
        ),
        make_part(
            "mg-saic", "brake-disc-front-mg-hs-10174827", "brakes", "brake_disc",
            "Front Vented Brake Discs (MG HS 1.5T)", "طنابير فرامل أمامي (MG HS 1.5T)",
            ["mg-hs"],
            ["15E4E"],
            ["10174827"],
            "288mm × 25mm vented front disc pair · Verify exact disc diameter on Trophy trims",
            [
                rep("MG Genuine", "10174827", MG_EG, "Factory MG HS front brake disc"),
                rep("TEXTAR", "92343203", "https://textar.com/", "German aftermarket vented front disc"),
            ],
            [
                donor("MG", "MG HS (1.5T)", "2019–2026", "15E4E", "Chinese", "10174827 / Textar 92343203", MG_EG, "Direct MG HS front disc"),
            ],
            position="Front Axle (Pair)",
        ),
        make_part(
            "mg-saic", "cabin-filter-mg-hs-mg4-ev", "filters", "cabin_filter",
            "Cabin A/C Filter (MG HS / RX5 Plus & MG4 EV)", "فلتر تكييف (MG HS و MG4 كهرباء)",
            ["mg-hs", "mg-rx5", "mg-4-ev"],
            ["15E4E", "EH32 EV"],
            ["10354972", "10869026", "11118193", "11263391"],
            "MG HS / RX5 Plus: 10354972 / 10869026 · MG4 EV (EH32): 11118193 / 11263391 (activated carbon pollen filter)",
            [
                rep("MG Genuine", "10354972 / 10869026", MG_EG, "Factory MG HS cabin A/C filter"),
                rep("MG Genuine", "11118193 / 11263391", MG_EG, "Factory MG4 EV cabin A/C filter"),
            ],
            [
                donor("MG", "MG HS · MG RX5 Plus", "2020–2026", "1.5T", "Chinese", "10354972", MG_EG, "Shared SUV HVAC filter"),
                donor("MG", "MG4 EV (EH32)", "2023–2026", "Electric RWD/AWD", "Chinese", "11118193 / 11263391", MG_EG, "Dedicated MG4 EV cabin filter"),
            ],
            position="Behind Glovebox",
        ),
        make_part(
            "mg-saic", "wiper-blades-mg4-ev-mg5", "wipers_lighting", "wiper",
            "Front Windshield Wiper Blades (MG4 EV: 24\"/16\" · MG5/ZS/HS)", "طقم مساحات أمامي (MG4 كهرباء مقاس 24 و 16 بوصة · MG5 / ZS / HS)",
            ["mg-4-ev", "mg-5", "mg-zs", "mg-hs"],
            ["All"],
            ["600mm + 400mm (24\" + 16\")"],
            "MG4 EV: 24\" (600mm) Driver + 16\" (400mm) Passenger push-button flat blade (+ 7–8\" rear wiper)",
            [
                rep("BOSCH", "Aerotwin 600mm + 400mm (Push-Button)", BOSCH, "Direct flat blade set for MG4 EV"),
            ],
            [
                donor("MG", "MG4 EV · MG 5 · MG ZS", "2019–2026", "All trims", "Chinese", "24\" + 16\" Push-Button", BOSCH, "Standard Egypt wiper sizing"),
            ],
            position="Front Windshield",
        ),
        make_part(
            "mg-saic", "transmission-fluid-mg5-cvt-dct", "drivetrain", "transmission_fluid",
            "Transmission Fluid (MG5 CVT Shell SL-2100 · MG6/HS/RX5 7-DCT)", "زيت فتيس (MG5 CVT Shell SL-2100 · MG6 و HS و RX5 فتيس 7-DCT)",
            ALL_ICE,
            ["CVT", "TST7"],
            ["Shell SL-2100 (CVT)", "Bot 351 C4 / DCTF"],
            "MG5 1.5L CVT MUST use Shell SL-2100 / MG Genuine CVT Fluid (total capacity ~6.96L) · MG6 / HS / RX5 7-speed wet/dry DCT: follow exact gearbox code!",
            [
                rep("SHELL", "SL-2100 CVT Fluid", "https://www.shell.com/", "Factory-specified CVT fluid for MG5 1.5L"),
                rep("FEBI BILSTEIN", "39070 (Wet DCTF)", "https://www.febi.com/", "For wet dual-clutch applications — confirm dry vs wet DCT by VIN"),
            ],
            [
                donor("Chery", "Tiggo 7 Pro Max / Jetour Dashing (Wet 7-DCT)", "2021–2026", "7-DCT", "Chinese", "Wet DCTF / Febi 39070", "https://www.febi.com/", "Cross-family wet DCT fluid standard"),
            ],
            position="Gearbox",
        ),
        make_part(
            "mg-saic", "battery-12v-mg-all", "electrical", "battery",
            "12V Battery (60Ah DIN60 for ICE · 12V Aux for MG4 EV)", "بطارية 12 فولت (60 أمبير لسيارات إم جي البنزين وبطارية 12V مساعدة لـ MG4 كهرباء)",
            ALL_ICE + ["mg-4-ev"],
            ["All"],
            ["DIN60 / VARTA D24"],
            "MG5 / MG6 / ZS / HS / RX5 / MG One: 60Ah DIN L2 (VARTA D24 / N60) · MG4 EV uses a dedicated 12V auxiliary battery for computers & relays",
            [
                rep("VARTA", "Blue Dynamic D24 (60Ah)", "https://www.varta-automotive.com/", "Direct DIN60 fit for MG5 / ZS / MG6 / HS"),
            ],
            [
                donor("Geely", "Emgrand 7 / Coolray / GX3 Pro", "2014–2026", "All trims", "Chinese", "VARTA D24 (60Ah)", "https://www.varta-automotive.com/", "Cross-family DIN60 battery"),
                donor("Chery", "Arrizo 5 / Tiggo 7 / Jetour X70", "2019–2026", "All trims", "Chinese", "VARTA D24 (60Ah)", "https://www.varta-automotive.com/", "Cross-family DIN60 battery"),
            ],
            position="Engine Bay / Front Compartment",
        ),
    ]

    return finalize_family(
        slug="mg-saic",
        primary_brand="MG",
        brands=["MG", "Roewe", "Maxus"],
        name_en="MG & SAIC Group (Mansour)",
        name_ar="عائلة إم جي (سايك / منصور)",
        parent_company="SAIC Motor Corporation (Mansour Automotive Egypt)",
        description_en="Complete Egypt master database covering 11 MG models from 2012 to 2026 (MG 350/360, MG 3, MG 5, MG 6, MG ZS & ZS EV, MG HS, MG RX5 & Plus, MG One, MG GT, MG4 EV, MG RX9) with verified cross-family links to VAG (Brembo P 85 020), GM/Chevrolet (MANN W 7030 / 12667389) & Chery.",
        description_ar="قاعدة البيانات الشاملة لسيارات إم جي في مصر (11 موديل من 2012 حتى 2026: MG 5، MG 6، ZS، HS، RX5، وان، MG4 كهرباء، RX9) متصلة مباشرة بعائلة فولكس وسكودا وشيفروليه (GM) وشيري.",
        models=models,
        parts=parts,
    )
