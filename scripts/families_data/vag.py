"""Volkswagen Group Egypt (VW, Skoda, SEAT, Audi & CUPRA — EATC / Kayan Egypt) — Verified Master Family DB."""
from __future__ import annotations
from . import donor, finalize_family, make_model, make_part, rep

MANN = "https://www.mann-filter.com/en/catalog.html"
NGK = "https://www.ngkntk.com/part-finder/"
BOSCH = "https://www.boschaftermarket.com/"
TRW = "https://www.trwaftermarket.com/"
BREMBO = "https://www.bremboparts.com/"
CONTITECH = "https://www.continental-aftermarket.com/"
SKF = "https://vehicleaftermarket.skf.com/"
FEBI = "https://partsfinder.bilsteingroup.com/"
VW_EG = "https://www.volkswagen-egypt.com/"
SKODA_EG = "https://www.skoda-egypt.com/"


def build() -> dict:
    models = [
        # --- VOLKSWAGEN EGYPT ---
        make_model(
            "vw-golf-v-vi", "Volkswagen", "Volkswagen Golf V / VI", "فولكس فاجن جولف 5 / 6",
            "Hatchback", "هاتشباك", "2005–2013", "195/65R15 · 205/55R16 · 5x112",
            [("BSE 1.6 MPI", 1595, 75, "8-valve timing-belt 1.6 MPI (PQ35)", VW_EG),
             ("CAXA 1.4 TSI", 1390, 90, "EA111 1.4 TSI", VW_EG)],
            [("09G 6AT Aisin / DQ200 7DSG", 200, "G 055 025 A2 (6AT) / G 052 512 A2 (DQ200)", VW_EG)],
            "PQ35 platform icon in Egypt sharing filters, brakes & hubs with Octavia A5, Jetta & Audi A3 8P.",
            "أيقونة منصة PQ35 في مصر — بتشارك الفلاتر والفرامل والبلّي مع أوكتافيا A5 وجيتا وأودي A3.",
            photo_key="volkswagen-golf-vii",
        ),
        make_model(
            "vw-golf-vii", "Volkswagen", "Volkswagen Golf VII", "فولكس فاجن جولف 7",
            "Hatchback", "هاتشباك", "2013–2020", "205/55R16 · 225/45R17 · 5x112",
            [("CZDA / CHPA / CXSA 1.4 TSI EA211", 1395, 110, "EA211 timing-belt 1.4 TSI (MANN W 712/95)", VW_EG),
             ("CHHB / CXDA 2.0 TSI GTI", 1984, 169, "EA888 Gen3 2.0 TSI (MANN HU 6013 z)", VW_EG)],
            [("DQ200 7-Speed Dry DSG / DQ250 6-Speed Wet DSG", 350, "G 052 512 A2 (DQ200) / G 052 182 A2 (DQ250)", VW_EG)],
            "Benchmark MQB hatchback in Egypt; shares nearly every filter, coil, belt & brake with Octavia A7, Leon Mk3 & Audi A3 8V!",
            "مرجع منصة MQB في مصر — بتشارك نفس الفلاتر والمباين والفرامل مع أوكتافيا A7 وليون وأودي A3!",
            photo_key="volkswagen-golf-vii",
        ),
        make_model(
            "vw-golf-viii", "Volkswagen", "Volkswagen Golf VIII", "فولكس فاجن جولف 8",
            "Hatchback", "هاتشباك", "2021–2026", "205/55R16 · 225/45R17 · 5x112",
            [("DJKA 1.4 TSI EA211", 1395, 110, "Egypt 1.4 TSI 150hp paired with Aisin 8AT!", VW_EG)],
            [("AQ300 8-Speed Aisin Automatic", 250, "VW G 055 540 A2", VW_EG)],
            "Current Egypt Golf VIII (MQB Evo) using proven EA211 1.4 TSI + Aisin 8AT shared with Octavia A8 & Leon Mk4.",
            "الجيل الثامن من جولف في مصر بمحرك 1.4 TSI وفتيس 8 سرعات Aisin — شقيقة أوكتافيا A8 وليون الجديدة.",
            photo_key="volkswagen-golf-vii",
        ),
        make_model(
            "vw-jetta-mk5-mk6", "Volkswagen", "Volkswagen Jetta (Mk5 / Mk6)", "فولكس فاجن جيتا",
            "Sedan", "سيدان", "2006–2018", "205/55R16 · 5x112",
            [("BSE 1.6 MPI / CAXA 1.4 TSI / CZCA 1.4 TSI", 1595, 75, "PQ35 sedan sharing mechanicals with Golf V/VI & Octavia A5", VW_EG)],
            [("09G 6AT / DQ200 7DSG", 200, "ATF / DQ200 gear oil", VW_EG)],
            "Popular German family sedan on Hatla2ee Egypt.",
            "سيدان ألمانية منتشرة جداً في مصر على منصة PQ35.",
        ),
        make_model(
            "vw-passat-b6-b7", "Volkswagen", "Volkswagen Passat (B6 / B7)", "فولكس فاجن باسات B6 / B7",
            "Sedan", "سيدان متوسطة", "2006–2015", "215/55R16 · 235/45R17 · 5x112",
            [("CAXA 1.4 TSI / CDAA 1.8 TSI / CCZB 2.0 TSI", 1798, 118, "EA888 1.8/2.0 TSI uses MANN W 719/45 (shared with VGV U75 Plus 2.0T!)", VW_EG)],
            [("DQ200 7DSG / DQ250 6DSG", 280, "G 052 182 A2 (Wet DSG)", VW_EG)],
            "Executive German sedan widely traded in Egypt; EA888 Gen2 shares MANN W 719/45 directly with VGV U75 Plus!",
            "باسات B6/B7 — محركها 1.8/2.0 TSI بيشارك فلتر الزيت W719/45 مباشرة مع VGV U75 Plus!",
        ),
        make_model(
            "vw-passat-b8", "Volkswagen", "Volkswagen Passat (B8)", "فولكس فاجن باسات B8",
            "Sedan", "سيدان فاخرة", "2015–2024", "215/60R16 · 215/55R17 · 5x112",
            [("CZDA 1.4 TSI EA211", 1395, 110, "Egypt main 1.4 TSI 150hp MQB (MANN W 712/95 + CUK 26 009)", VW_EG)],
            [("DQ200 7-Speed DSG", 250, "G 052 512 A2", VW_EG)],
            "Egypt's flagship MQB German sedan; exact mechanical sister of Skoda Superb B8.",
            "باسات B8 على منصة MQB — شقيقة ميكانيكية كاملة لسكودا سوبيرب.",
        ),
        make_model(
            "vw-tiguan-mk1", "Volkswagen", "Volkswagen Tiguan (Mk1 5N)", "فولكس فاجن تيجوان (الشكل القديم)",
            "SUV", "SUV", "2008–2016", "215/65R16 · 235/55R17 · 5x112",
            [("CAVA / CAXA 1.4 TSI / CCZB 2.0 TSI", 1984, 147, "PQ35 SUV (2.0 TSI shares MANN W 719/45 with VGV U75 Plus!)", VW_EG)],
            [("DQ250 6-Speed Wet DSG / 09M 6AT", 280, "G 052 182 A2", VW_EG)],
            "First-gen Tiguan popular on Hatla2ee Egypt; shares PQ35 chassis with Audi Q3 8U.",
            "الجيل الأول من تيجوان في مصر — شقيقة أودي Q3 الشكل القديم.",
            photo_key="volkswagen-tiguan",
        ),
        make_model(
            "vw-tiguan-mk2", "Volkswagen", "Volkswagen Tiguan (Mk2 / Mk3)", "فولكس فاجن تيجوان (الشكل الحديث)",
            "SUV", "SUV", "2017–2026", "215/65R17 · 235/55R18 · 255/45R19 · 5x112",
            [("CZDA / DJKA 1.4 TSI EA211", 1395, 110, "Egypt #1 European SUV powertrain (MANN W 712/95 + C 27 009 + CUK 26 009)", VW_EG),
             ("DKZA 2.0 TSI R-Line", 1984, 140, "EA888 Gen3 2.0 TSI (MANN HU 6013 z)", VW_EG)],
            [("DQ250 6-Speed Wet DSG / DQ381 7-Speed Wet DSG", 320, "VW G 052 182 A2 / Febi 39070", VW_EG)],
            "Egypt's best-selling European SUV; exact mechanical sibling of Skoda Kodiaq, SEAT Tarraco & Audi Q3!",
            "أكثر SUV أوروبية مبيعاً في مصر — شقيقة ميكانيكية كاملة لسكودا كودياك وسيات تاراكو وأودي Q3!",
            photo_key="volkswagen-tiguan",
        ),
        make_model(
            "vw-t-roc", "Volkswagen", "Volkswagen T-Roc", "فولكس فاجن T-Roc",
            "Crossover", "كروس أوفر", "2020–2026", "215/55R17 · 215/50R18 · 5x112",
            [("DJKA 1.4 TSI EA211", 1395, 110, "MQB 1.4 TSI + Aisin 8AT shared with Golf VIII & Karoq", VW_EG)],
            [("AQ300 8-Speed Automatic", 250, "VW G 055 540 A2", VW_EG)],
            "Compact MQB crossover sold by EATC Egypt.",
            "كروس أوفر ألمانية من فولكس فاجن مصر بمحرك 1.4 TSI وفتيس 8 سرعات.",
            photo_key="volkswagen-tiguan",
        ),
        make_model(
            "vw-id4", "Volkswagen", "Volkswagen ID.4 (Crozz / X / Pro EV)", "فولكس فاجن ID.4 (كهرباء)",
            "SUV (EV)", "SUV كهربائية", "2021–2026", "235/55R19 · 255/50R19 · 5x112",
            [("APP310 Electric Motor (MEB)", None, 150, "77 kWh BEV — uses MEB cabin filter 1EA 819 669 / MANN CUK 36 006!", VW_EG)],
            [("Single-Speed EV Reduction Gear", 310, "VW EV Gearbox Oil", VW_EG)],
            "Egypt's #1 electric SUV; shares MEB platform & cabin filter with Audi Q4 e-tron & Skoda Enyaq.",
            "أكثر سيارة كهربائية انتشاراً في مصر — بتشارك فلتر التكييف ومنصة MEB مع أودي Q4 وسكودا إنياك.",
        ),
        # --- SKODA EGYPT (Kayan) ---
        make_model(
            "skoda-octavia-a5", "Skoda", "Skoda Octavia (A5)", "سكودا أوكتافيا A5",
            "Sedan", "سيدان", "2005–2013", "195/65R15 · 205/55R16 · 5x112",
            [("BSE 1.6 MPI", 1595, 75, "Legendary Egypt A5 1.6 MPI (MANN W 719/30)", SKODA_EG)],
            [("09G 6-Speed Aisin Automatic", 155, "VW G 055 025 A2", SKODA_EG)],
            "One of Egypt's most beloved European family sedans; PQ35 sister of VW Golf V/VI & Jetta.",
            "أشهر سيارة أوروبية عائلية في تاريخ مصر — شقيقة جولف 5/6 وجيتا.",
            photo_key="skoda-octavia",
        ),
        make_model(
            "skoda-octavia-a7", "Skoda", "Skoda Octavia (A7)", "سكودا أوكتافيا A7",
            "Sedan", "سيدان", "2014–2020", "205/55R16 · 225/45R17 · 5x112",
            [("CWVA 1.6 MPI EA211", 1598, 81, "Egypt 1.6 MPI (2015–2020) — uses MANN W 712/95!", SKODA_EG),
             ("CHPA / CZDA 1.4 TSI EA211", 1395, 110, "1.4 TSI turbo MQB", SKODA_EG)],
            [("AQ160 6AT Aisin (1.6) / DQ200 7DSG (1.4T)", 250, "G 055 025 A2 / G 052 512 A2", SKODA_EG)],
            "Massive Egypt hit on Hatla2ee; shares MQB filters, brakes & suspension with Golf VII & Leon Mk3!",
            "أوكتافيا A7 — بتشارك الفلاتر والفرامل والعفشة بالكامل مع جولف 7 وسيات ليون!",
            photo_key="skoda-octavia",
        ),
        make_model(
            "skoda-octavia-a8", "Skoda", "Skoda Octavia (A8)", "سكودا أوكتافيا A8",
            "Sedan", "سيدان", "2021–2026", "205/55R17 · 225/45R18 · 5x112",
            [("DJKA 1.4 TSI EA211", 1395, 110, "Egypt 1.4 TSI 150hp + Aisin 8AT (exact Golf VIII twin!)", SKODA_EG)],
            [("AQ300 8-Speed Aisin Automatic", 250, "VW G 055 540 A2", SKODA_EG)],
            "Current Kayan Egypt Octavia A8; mechanical twin of VW Golf VIII & SEAT Leon Mk4.",
            "الجيل الحالي من أوكتافيا A8 في مصر — شقيقة توأم لفولكس جولف 8 وسيات ليون الجديدة.",
            photo_key="skoda-octavia",
        ),
        make_model(
            "skoda-superb", "Skoda", "Skoda Superb", "سكودا سوبيرب",
            "Sedan", "سيدان فاخرة", "2009–2026", "215/55R17 · 235/45R18 · 5x112",
            [("CZDA / DJKA 1.4 TSI / DKZA 2.0 TSI", 1395, 110, "Direct MQB sister of VW Passat B8!", SKODA_EG)],
            [("DQ200 7DSG / DQ381 7DSG", 350, "G 052 512 A2 / G 052 182 A2", SKODA_EG)],
            "Flagship Skoda sedan in Egypt sharing exact MQB platform & parts with VW Passat B8.",
            "سكودا سوبيرب الفاخرة — شقيقة ميكانيكية كاملة لفولكس فاجن باسات B8.",
            photo_key="skoda-octavia",
        ),
        make_model(
            "skoda-karoq", "Skoda", "Skoda Karoq", "سكودا كاروك",
            "SUV", "SUV مدمجة", "2019–2026", "215/55R17 · 215/50R18 · 5x112",
            [("DJKA 1.4 TSI EA211", 1395, 110, "Exact twin of SEAT Ateca & VW T-Roc!", SKODA_EG)],
            [("AQ300 8-Speed Aisin Automatic", 250, "VW G 055 540 A2", SKODA_EG)],
            "Compact MQB SUV sharing mechanicals 1:1 with SEAT Ateca.",
            "SUV مدمجة من كيان مصر — شقيقة توأم لسيات أتيكا.",
        ),
        make_model(
            "skoda-kodiaq", "Skoda", "Skoda Kodiaq", "سكودا كودياك",
            "SUV", "SUV عائلية 7 راكب", "2018–2026", "215/65R17 · 235/55R18 · 235/50R19 · 5x112",
            [("CZDA / DJKA 1.4 TSI EA211", 1395, 110, "Egypt #1 7-seat European SUV (exact Tiguan Mk2 & Tarraco mechanicals!)", SKODA_EG),
             ("DKZA 2.0 TSI Sportline", 1984, 140, "EA888 Gen3 2.0 TSI (MANN HU 6013 z)", SKODA_EG)],
            [("DQ250 6-Speed Wet DSG / DQ381 7DSG", 320, "VW G 052 182 A2 / Febi 39070", SKODA_EG)],
            "Egypt's favorite 7-seat European SUV; shares platform, filters, brakes & DSG with VW Tiguan Mk2 & SEAT Tarraco!",
            "أشهر SUV أوروبية 7 راكب في مصر — شقيقة فولكس تيجوان وسيات تاراكو في كل قطع الصيانة!",
        ),
        make_model(
            "skoda-scala-kamiq", "Skoda", "Skoda Scala / Kamiq / Rapid", "سكودا سكالا / كاميك / رابيد",
            "Hatchback / Crossover", "هاتشباك / كروس أوفر", "2013–2025", "205/55R16 · 205/50R17 · 5x100",
            [("CWVA 1.6 MPI EA211", 1598, 81, "1.6L MPI EA211 (MANN W 712/95) shared with SEAT Ibiza & Arona", SKODA_EG)],
            [("AQ160 6-Speed Automatic", 155, "VW G 055 025 A2", SKODA_EG)],
            "Compact Skoda family sharing 1.6 MPI EA211 & 6AT with SEAT Ibiza/Arona & VW Polo.",
            "سكودا رابيد وسكالا وكاميك — بتشارك محرك 1.6 MPI وفتيس 6 سرعات مع سيات إبيزا وأرونا.",
        ),
        # --- SEAT & CUPRA EGYPT (Kayan) ---
        make_model(
            "seat-ibiza", "SEAT", "SEAT Ibiza (Mk4 / Mk5)", "سيات إبيزا",
            "Hatchback", "هاتشباك", "2009–2026", "185/65R15 · 215/45R17 · 5x100",
            [("CWVA 1.6 MPI / DKLA 1.0 TSI EA211", 1598, 81, "MQB-A0 1.6 MPI / 1.0 TSI (MANN W 712/95)", SKODA_EG)],
            [("AQ160 6AT / DQ200 7DSG", 200, "G 055 025 A2 / G 052 512 A2", SKODA_EG)],
            "Huge youth favorite in Egypt; shares EA211 engine & filters with SEAT Arona, VW Polo & Skoda Fabia/Scala.",
            "أشهر هاتشباك شبابية أوروبية في مصر — بتشارك محرك وفلاتر سيات أرونا وسكودا سكالا وفولكس بولو.",
        ),
        make_model(
            "seat-leon", "SEAT", "SEAT Leon (Mk3 / Mk4)", "سيات ليون",
            "Hatchback", "هاتشباك رياضية", "2014–2026", "205/55R16 · 225/45R17 · 5x112",
            [("CZDA / DJKA 1.4 TSI / CWVA 1.6 MPI", 1395, 110, "Exact mechanical twin of VW Golf VII/VIII & Skoda Octavia A7/A8!", SKODA_EG)],
            [("DQ200 7DSG / AQ300 8AT", 250, "G 052 512 A2 / G 055 540 A2", SKODA_EG)],
            "Sporty MQB hatchback sharing 100% of core service parts with Golf VII/VIII & Octavia A7/A8.",
            "شقيقة ميكانيكية كاملة لفولكس جولف 7/8 وسكودا أوكتافيا A7/A8.",
        ),
        make_model(
            "seat-arona", "SEAT", "SEAT Arona", "سيات أرونا",
            "Crossover", "كروس أوفر", "2018–2026", "205/60R16 · 205/55R17 · 5x100",
            [("CWVA 1.6 MPI / DKLA 1.0 TSI", 1598, 81, "Exact mechanical sister of SEAT Ibiza Mk5", SKODA_EG)],
            [("AQ160 6AT / DQ200 7DSG", 200, "G 055 025 A2 / G 052 512 A2", SKODA_EG)],
            "Popular European compact crossover in Egypt built directly on SEAT Ibiza MQB-A0.",
            "كروس أوفر شبابية مبنية على نفس ميكانيكا سيات إبيزا.",
        ),
        make_model(
            "seat-ateca-tarraco", "SEAT", "SEAT Ateca & Tarraco", "سيات أتيكا وتاراكو",
            "SUV", "SUV", "2018–2026", "215/55R17 · 235/50R19 · 5x112",
            [("CZDA / DJKA 1.4 TSI EA211", 1395, 110, "Ateca = Skoda Karoq · Tarraco = VW Tiguan / Skoda Kodiaq!", SKODA_EG)],
            [("AQ300 8AT / DQ250 6-Speed Wet DSG", 250, "G 052 182 A2 (Tarraco) / G 055 540 A2 (Ateca)", SKODA_EG)],
            "SEAT SUVs sharing exact MQB hardware with Skoda Karoq/Kodiaq & VW Tiguan.",
            "أتيكا شقيقة سكودا كاروك، وتاراكو شقيقة فولكس تيجوان وسكودا كودياك.",
        ),
        # --- AUDI & CUPRA EGYPT ---
        make_model(
            "audi-a3", "Audi", "Audi A3 (8P / 8V / 8Y)", "أودي A3",
            "Sedan / Hatchback", "سيدان / هاتشباك فاخرة", "2005–2026", "205/55R16 · 225/45R17 · 5x112",
            [("CZDA / DJKA 1.4 TSI / 1.5 TSI / 1.0 TSI", 1395, 110, "Exact MQB luxury twin of VW Golf & Skoda Octavia!", VW_EG)],
            [("DQ200 7DSG / AQ300 8AT", 250, "G 052 512 A2 / G 055 540 A2", VW_EG)],
            "Best-selling Audi in Egypt; shares MQB filters, spark plugs, timing belt & brakes with Golf & Octavia!",
            "أكثر سيارات أودي انتشاراً في مصر — بتشارك فلاتر وبوجيهات وسير كاتينة وفرامل جولف وأوكتافيا!",
            photo_key="audi-a1",
        ),
        make_model(
            "audi-a4-q5", "Audi", "Audi A4 & Q5 (B8 / B9 / 8R / FY)", "أودي A4 و Q5",
            "Sedan / SUV", "سيدان / SUV فاخرة", "2008–2025", "225/50R17 · 235/60R18 · 5x112",
            [("CDNC / CYMC 2.0 TFSI EA888", 1984, 155, "EA888 Gen2 uses MANN W 719/45 (shared with VGV U75 Plus 2.0T!); Gen3 uses HU 6013 z!", VW_EG)],
            [("DL501 / DL382 7-Speed S-Tronic", 370, "VW G 052 529 A2", VW_EG)],
            "Luxury MLB Audi models in Egypt; EA888 2.0T connects directly to VGV U75 Plus via MANN W 719/45!",
            "أودي A4 و Q5 — محرك 2.0 TFSI بيشارك فلتر الزيت W719/45 مع VGV U75 Plus!",
            photo_key="audi-q5",
        ),
        make_model(
            "audi-q3-cupra", "Audi", "Audi Q2 / Q3 & CUPRA Formentor", "أودي Q2 / Q3 وكوبرا فورمينتور",
            "SUV", "SUV رياضية", "2012–2026", "215/65R17 · 245/45R18 · 5x112",
            [("CZDA / DJKA 1.4 TSI / DKZA 2.0 TSI", 1395, 110, "Shares MQB EA211/EA888 filters & brakes with VW Tiguan & Skoda Kodiaq!", VW_EG)],
            [("DQ250 / DQ381 Wet DSG", 320, "VW G 052 182 A2", VW_EG)],
            "Premium MQB crossovers in Egypt sharing exact maintenance hardware with Tiguan & Kodiaq.",
            "كروس أوفر فاخرة على منصة MQB بتشارك نفس فلاتر وفرامل تيجوان وكودياك.",
            photo_key="audi-q5",
        ),
    ]

    EA211_MODELS = [
        "vw-golf-vii", "vw-golf-viii", "vw-passat-b8", "vw-tiguan-mk2", "vw-t-roc",
        "skoda-octavia-a7", "skoda-octavia-a8", "skoda-superb", "skoda-karoq", "skoda-kodiaq", "skoda-scala-kamiq",
        "seat-ibiza", "seat-leon", "seat-arona", "seat-ateca-tarraco", "audi-a3", "audi-q3-cupra",
    ]
    MQB_MODELS = [
        "vw-golf-vii", "vw-golf-viii", "vw-passat-b8", "vw-tiguan-mk2", "vw-t-roc",
        "skoda-octavia-a7", "skoda-octavia-a8", "skoda-superb", "skoda-karoq", "skoda-kodiaq",
        "seat-leon", "seat-ateca-tarraco", "audi-a3", "audi-q3-cupra",
    ]
    PQ35_MODELS = ["vw-golf-v-vi", "vw-jetta-mk5-mk6", "vw-passat-b6-b7", "vw-tiguan-mk1", "skoda-octavia-a5", "audi-a3"]
    EA888_GEN2 = ["vw-passat-b6-b7", "vw-tiguan-mk1", "audi-a4-q5"]
    EA888_GEN3 = ["vw-golf-vii", "vw-tiguan-mk2", "skoda-kodiaq", "skoda-superb", "audi-a4-q5", "audi-q3-cupra"]
    ALL_ICE = [m["slug"] for m in models if m["slug"] != "vw-id4"]

    parts = [
        # === 1. FILTERS ===
        make_part(
            "vag", "oil-filter-ea211-w712-95", "filters", "oil_filter",
            "Engine Oil Filter (EA211 1.4 TSI / 1.5 TSI / 1.6 MPI — All MQB)", "فلتر زيت موتور (محرك 1.4 TSI و 1.6 MPI — جولف / أوكتافيا / تيجوان / كودياك / ليون / أودي A3)",
            EA211_MODELS,
            ["CZDA", "CZEA", "CHPA", "DJKA", "CWVA", "DADA", "DKLA"],
            ["04E 115 561 H", "04E 115 561 T", "04E 115 561 AC"],
            "Spin-on · Thread 3/4-16 UNF · OD 76mm · Height 79mm · Universal EA211 oil filter!",
            [
                rep("MANN-FILTER", "W 712/95", MANN, "Exact VW/Audi/Skoda/SEAT factory OE oil filter (verified in CarzBot DB!)"),
                rep("BOSCH", "0 451 103 314", BOSCH, "Direct OE replacement"),
                rep("MAHLE", "OC 977/1", "https://web.tecalliance.net/mahle-catalog/", "Direct OE replacement"),
            ],
            [
                donor("Volkswagen", "Golf VII & VIII · Passat B8 · Tiguan Mk2 · T-Roc", "2013–2026", "1.4 TSI EA211", "European", "04E 115 561 H / MANN W 712/95", MANN, "Exact 5-brand VAG EA211 oil filter"),
                donor("Skoda", "Octavia A7 & A8 · Kodiaq · Karoq · Superb · Scala", "2014–2026", "1.4 TSI / 1.6 MPI", "European", "MANN W 712/95", MANN, "Exact 5-brand VAG EA211 oil filter"),
                donor("SEAT", "Ibiza · Leon · Arona · Ateca · Tarraco", "2014–2026", "1.4 TSI / 1.6 MPI / 1.0 TSI", "European", "MANN W 712/95", MANN, "Exact 5-brand VAG EA211 oil filter"),
                donor("Audi", "A3 · Q2 · Q3 · CUPRA Formentor", "2014–2026", "1.4 TFSI / 35 TFSI", "European", "MANN W 712/95", MANN, "Exact 5-brand VAG EA211 oil filter"),
            ],
            position="Engine Block",
        ),
        make_part(
            "vag", "oil-filter-ea888-gen2-w719-45", "filters", "oil_filter",
            "Engine Oil Filter (EA888 Gen2 1.8 / 2.0 TSI — Shared with VGV U75 Plus!)", "فلتر زيت موتور (2.0 TSI باسات / تيجوان / أودي A4 و Q5 — مشترك مع VGV U75 Plus!)",
            EA888_GEN2,
            ["CDAA", "CCZB", "CDNC"],
            ["06J 115 403 Q", "06J 115 403 J", "06J 115 561 B"],
            "Spin-on · Thread M27x1.5 · OD 76mm · Height 142mm · Direct cross-family match with VGV U75 Plus 2.0T!",
            [
                rep("MANN-FILTER", "W 719/45", MANN, "Factory OE filter for EA888 Gen2 & VGV U75 Plus 2.0T!"),
                rep("MAHLE", "OC 456", "https://web.tecalliance.net/mahle-catalog/", "Exact OE replacement"),
                rep("BOSCH", "0 451 103 324", BOSCH, "Direct replacement"),
            ],
            [
                donor("VGV", "U75 Plus (2.0T GDI HY4C20B)", "2021–2026", "HY4C20B 2.0T", "Chinese", "MANN W 719/45 / 06J 115 403 Q", MANN, "Cross-family link: exact M27x1.5 oil filter shared with Sinotruk VGV U75 Plus!"),
                donor("Audi", "A4 B8 · A5 · Q5 8R (2.0 TFSI)", "2008–2016", "CDNC 2.0 TFSI", "European", "06J 115 403 Q / W 719/45", MANN, "Direct VAG EA888 Gen2 fit"),
                donor("Volkswagen", "Passat B6/B7 · Tiguan Mk1 · Golf VI GTI", "2008–2016", "1.8 / 2.0 TSI", "European", "MANN W 719/45", MANN, "Direct VAG EA888 Gen2 fit"),
            ],
            position="Top Engine Oil Filter Mount",
        ),
        make_part(
            "vag", "oil-filter-ea888-gen3-hu6013z", "filters", "oil_filter",
            "Engine Oil Filter Cartridge (EA888 Gen3 2.0 TSI)", "فلتر زيت كارتريدج (2.0 TSI الجيل الحديث — جولف GTI / تيجوان R / كودياك / أودي Q5)",
            EA888_GEN3,
            ["CHHB", "DKZA", "CYMC"],
            ["06L 115 562 B", "06L 115 466"],
            "Paper cartridge element with O-ring · OD 64mm · Height 112mm",
            [
                rep("MANN-FILTER", "HU 6013 z", MANN, "Verified in CarzBot catalog for EA888 Gen3"),
                rep("MAHLE", "OX 982D", "https://web.tecalliance.net/mahle-catalog/", "Direct OE replacement"),
                rep("BOSCH", "F 026 407 157", BOSCH, "Direct replacement"),
            ],
            [
                donor("Volkswagen", "Golf VII GTI · Tiguan Mk2 2.0 TSI", "2014–2026", "EA888 Gen3", "European", "06L 115 562 B / HU 6013 z", MANN, "Shared EA888 Gen3 cartridge"),
                donor("Audi", "A4 B9 · Q5 FY · Q3 · Skoda Kodiaq 2.0", "2016–2026", "EA888 Gen3", "European", "MANN HU 6013 z", MANN, "Shared EA888 Gen3 cartridge"),
            ],
            position="Top Filter Housing",
        ),
        make_part(
            "vag", "air-filter-ea211-c27009", "filters", "air_filter",
            "Engine Air Filter (EA211 1.4 TSI — Golf / Octavia / Tiguan / Kodiaq / Leon / A3)", "فلتر هواء موتور (1.4 TSI — جولف / أوكتافيا / تيجوان / كودياك / ليون / أودي A3)",
            MQB_MODELS,
            ["CZDA", "CZEA", "CHPA", "DJKA"],
            ["04E 129 620", "04E 129 620 D"],
            "Panel filter · 270 × 191 × 24 mm (EA211 1.4 TSI) · 1.6 MPI CWVA uses C 22 035 / C 30 004",
            [
                rep("MANN-FILTER", "C 27 009", MANN, "Verified in CarzBot catalog for EA211 1.4 TSI"),
                rep("MANN-FILTER", "C 30 005", MANN, "For MQB 1.8/2.0 TSI engines (5Q0 129 620 B)"),
                rep("BOSCH", "F 026 400 364", BOSCH, "Direct 04E 129 620 equivalent"),
            ],
            [
                donor("Volkswagen", "Golf VII/VIII · Passat B8 · Tiguan Mk2 · T-Roc", "2013–2026", "1.4 TSI EA211", "European", "04E 129 620 / C 27 009", MANN, "Exact MQB 1.4 TSI air box"),
                donor("Skoda", "Octavia A7/A8 · Kodiaq · Karoq · Superb", "2014–2026", "1.4 TSI EA211", "European", "MANN C 27 009", MANN, "Exact MQB 1.4 TSI air box"),
                donor("SEAT", "Leon · Ateca · Tarraco · Audi A3/Q3", "2014–2026", "1.4 TSI EA211", "European", "MANN C 27 009", MANN, "Exact MQB 1.4 TSI air box"),
            ],
            position="Engine Top Air Box",
        ),
        make_part(
            "vag", "cabin-filter-mqb-cuk26009", "filters", "cabin_filter",
            "Cabin A/C Filter (ALL MQB Cars: Golf / Octavia / Tiguan / Kodiaq / Passat / Leon / Audi A3 & Q3)", "فلتر تكييف كربون (كل سيارات MQB: جولف / أوكتافيا / تيجوان / كودياك / باسات / ليون / أودي A3)",
            MQB_MODELS,
            ["All"],
            ["5Q0 819 653", "5Q0 819 669", "5Q0 819 644 A"],
            "254 × 235 × 32 mm · One single filter fits nearly EVERY 2013–2026 VW, Skoda, SEAT, Audi & CUPRA MQB vehicle!",
            [
                rep("MANN-FILTER", "CUK 26 009", MANN, "Activated carbon MQB cabin filter"),
                rep("MANN-FILTER", "FP 26 009", MANN, "FreciousPlus anti-allergen (verified in CarzBot catalog!)"),
                rep("BOSCH", "1 987 432 543", BOSCH, "Activated carbon equivalent"),
            ],
            [
                donor("Volkswagen", "Golf VII/VIII · Passat B8 · Tiguan Mk2 · T-Roc", "2013–2026", "All MQB trims", "European", "5Q0 819 653 / CUK 26 009", MANN, "Universal MQB HVAC slot"),
                donor("Skoda", "Octavia A7/A8 · Superb · Kodiaq · Karoq", "2014–2026", "All MQB trims", "European", "MANN CUK 26 009 / FP 26 009", MANN, "Universal MQB HVAC slot"),
                donor("SEAT", "Leon · Ateca · Tarraco · CUPRA Formentor", "2014–2026", "All MQB trims", "European", "MANN CUK 26 009", MANN, "Universal MQB HVAC slot"),
                donor("Audi", "A3 8V/8Y · Q2 · Q3 F3", "2013–2026", "All MQB trims", "European", "MANN CUK 26 009", MANN, "Universal MQB HVAC slot"),
            ],
            position="Glovebox HVAC Slot",
        ),
        make_part(
            "vag", "cabin-filter-meb-id4-cuk36006", "filters", "cabin_filter",
            "Cabin A/C Filter (VW ID.4 / Audi Q4 e-tron / Skoda Enyaq — MEB Electric)", "فلتر تكييف (فولكس ID.4 / ID.6 / أودي Q4 / سكودا إنياك الكهرباء)",
            ["vw-id4"],
            ["APP310"],
            ["1EA 819 669", "1EA 819 653"],
            "MEB platform EV cabin filter · 354 × 197 × 32 mm",
            [
                rep("MANN-FILTER", "CUK 36 006", MANN, "Activated carbon MEB cabin filter"),
                rep("MANN-FILTER", "FP 36 006", MANN, "FreciousPlus PM2.5 filter"),
            ],
            [
                donor("Volkswagen", "ID.3 / ID.4 / ID.5 / ID.6", "2020–2026", "Electric MEB", "European", "1EA 819 669 / CUK 36 006", MANN, "Universal VW MEB EV cabin filter"),
                donor("Audi", "Q4 e-tron · Skoda Enyaq", "2021–2026", "Electric MEB", "European", "MANN CUK 36 006", MANN, "Shared MEB electric HVAC box"),
            ],
            position="Front Frunk Cowl Access",
        ),

        # === 2. IGNITION ===
        make_part(
            "vag", "spark-plug-ea211-pzker7a8egs", "ignition", "spark_plug",
            "Laser Platinum Spark Plugs (EA211 1.4 TSI — Set of 4)", "بوجيهات ليزر بلاتينيوم (1.4 TSI — جولف / أوكتافيا / تيجوان / كودياك / باسات / ليون / A3)",
            MQB_MODELS,
            ["CZDA", "CZEA", "CHPA", "DJKA"],
            ["04E 905 601 B", "04E 905 612 C"],
            "M12x1.25 · 19mm reach · 16mm hex · Gap 0.8mm · Verified in CarzBot master DB!",
            [
                rep("NGK", "PZKER7A8EGS", NGK, "Factory VAG EA211 Laser Platinum spark plug (verified in CarzBot DB!)"),
                rep("NGK", "IKER7A8EGS", NGK, "Updated NGK Iridium/Platinum EA211 revision"),
                rep("BOSCH", "0 241 145 515", BOSCH, "Double Platinum Y5KPP332S equivalent"),
            ],
            [
                donor("Volkswagen", "Golf VII/VIII · Passat B8 · Tiguan Mk2 · T-Roc", "2013–2026", "1.4 TSI EA211", "European", "NGK PZKER7A8EGS", NGK, "Universal EA211 1.4 TSI plug"),
                donor("Skoda", "Octavia A7/A8 · Kodiaq · Karoq · Superb", "2014–2026", "1.4 TSI EA211", "European", "NGK PZKER7A8EGS", NGK, "Universal EA211 1.4 TSI plug"),
                donor("SEAT", "Leon · Ateca · Tarraco · Audi A3/Q3", "2014–2026", "1.4 TSI EA211", "European", "NGK PZKER7A8EGS", NGK, "Universal EA211 1.4 TSI plug"),
            ],
            position="Cylinder Head (4 pcs)",
        ),
        make_part(
            "vag", "ignition-coil-ea211-04e905110k", "ignition", "ignition_coil",
            "Ignition Coil Pack (EA211 1.4 TSI / 1.6 MPI)", "موبينة إشعال (محركات EA211 — 1.4 TSI و 1.6 MPI)",
            EA211_MODELS,
            ["CZDA", "CZEA", "CHPA", "DJKA", "CWVA", "DKLA"],
            ["04E 905 110 K", "04E 905 110 E", "04E 905 110 B"],
            "4-pin pencil coil-on-plug for ALL EA211 engines across VW, Skoda, SEAT & Audi",
            [
                rep("NGK", "U5055", NGK, "Verified OE-grade NGK coil (Stock No. 48705)"),
                rep("BOSCH", "0 986 221 057", BOSCH, "Direct VAG EA211 coil"),
                rep("ELDOR", "04E 905 110 K", VW_EG, "Original VW factory coil manufacturer"),
            ],
            [
                donor("Volkswagen", "Golf VII/VIII · Passat B8 · Tiguan · T-Roc", "2013–2026", "EA211", "European", "04E 905 110 K / NGK U5055", NGK, "Universal EA211 coil"),
                donor("Skoda", "Octavia A7/A8 · Kodiaq · Karoq · Scala · SEAT Leon/Ibiza · Audi A3", "2014–2026", "EA211", "European", "NGK U5055", NGK, "Universal EA211 coil"),
            ],
            position="Cylinder Head (4 pcs)",
        ),

        # === 3. BRAKES ===
        make_part(
            "vag", "brake-pads-front-mqb-gdb1956", "brakes", "brake_pad",
            "Front Brake Pads (MQB — Golf VII/VIII / Octavia A7/A8 / Leon / Audi A3)", "تيل فرامل أمامي (جولف 7/8 / أوكتافيا A7/A8 / ليون / أودي A3)",
            MQB_MODELS,
            ["All"],
            ["5Q0 698 151 B", "5Q0 698 151 M", "8V0 698 151 B"],
            "With integrated wear sensor · 160.2 × 64.5 × 20.3 mm (verify PR code 1ZE/1ZP vs 1ZA 312mm)",
            [
                rep("TRW", "GDB1956", TRW, "Factory-spec MQB front pads with wear contact"),
                rep("BREMBO", "P 85 126", BREMBO, "Low-dust European ECE R90 certified"),
                rep("ATE", "13.0460-2785.2", "https://www.ate-brakes.com/", "Original German brake supplier"),
            ],
            [
                donor("Volkswagen", "Golf VII/VIII · Passat B8 · T-Roc", "2013–2026", "MQB", "European", "5Q0 698 151 / TRW GDB1956", TRW, "Shared MQB front caliper"),
                donor("Skoda", "Octavia A7/A8 · Superb · Karoq · SEAT Leon · Audi A3", "2013–2026", "MQB", "European", "TRW GDB1956", TRW, "Shared MQB front caliper"),
            ],
            position="Front Axle",
        ),
        make_part(
            "vag", "brake-pads-rear-mqb-gdb1957", "brakes", "brake_pad",
            "Rear Brake Pads (MQB — Golf / Octavia / Passat / Tiguan / Kodiaq / Leon / A3)", "تيل فرامل خلفي (منصة MQB: جولف / أوكتافيا / تيجوان / كودياك / باسات)",
            MQB_MODELS,
            ["All"],
            ["5Q0 698 451 C", "3Q0 698 451", "8V0 698 451 B"],
            "Rear disc pads (electronic parking brake requires diagnostic service mode before compressing piston!)",
            [
                rep("TRW", "GDB1957", TRW, "Verified TRW MQB rear brake pad set"),
                rep("BREMBO", "P 85 124", BREMBO, "Direct MQB rear replacement"),
                rep("BREMBO", "P 85 020", BREMBO, "PQ35/PQ34 rear pad (Octavia A5 / Golf IV-V — ALSO fits MG ZS rear!)"),
            ],
            [
                donor("MG", "MG ZS (Rear Axle — 10347032)", "2019–2026", "1.5L 15S4C", "Chinese", "Brembo P 85 020", BREMBO, "Cross-family link: PQ35 VAG rear brake pad (Brembo P 85 020) directly fits MG ZS rear!"),
                donor("Volkswagen", "Golf VII/VIII · Tiguan · Passat · Skoda Octavia/Kodiaq · Audi A3", "2013–2026", "MQB", "European", "5Q0 698 451 C / TRW GDB1957", TRW, "Shared MQB rear brake"),
            ],
            position="Rear Axle",
        ),
        make_part(
            "vag", "brake-disc-front-mqb-312mm", "brakes", "brake_disc",
            "Front Vented Brake Discs (312mm — Tiguan / Kodiaq / Passat / GTI / Audi Q3)", "طنابير فرامل أمامي (312 مم — تيجوان / كودياك / باسات / أودي Q3)",
            ["vw-tiguan-mk2", "vw-passat-b8", "vw-golf-vii", "skoda-kodiaq", "skoda-superb", "seat-ateca-tarraco", "audi-q3-cupra"],
            ["All"],
            ["5Q0 615 301 F", "1K0 615 301 AA"],
            "312mm × 25mm vented · 5x112 bolt pattern · High-carbon UV coated",
            [
                rep("BREMBO", "09.9772.11", BREMBO, "UV-coated 312mm vented disc"),
                rep("TRW", "DF4464", TRW, "312mm OE-spec vented disc"),
                rep("ATE", "24.0125-0158.1", "https://www.ate-brakes.com/", "Coated German disc"),
            ],
            [
                donor("Volkswagen", "Tiguan · Passat · Golf GTI", "2008–2026", "5x112 312mm", "European", "5Q0 615 301 F", BREMBO, "Universal VAG 312mm front disc"),
                donor("Skoda", "Kodiaq · Superb · SEAT Tarraco · Audi Q3/A3", "2013–2026", "5x112 312mm", "European", "5Q0 615 301 F", BREMBO, "Universal VAG 312mm front disc"),
            ],
            position="Front Axle (Pair)",
        ),

        # === 4. ENGINE, COOLING, SUSPENSION, DSG ===
        make_part(
            "vag", "timing-belt-kit-ea211-ct1167k1", "engine", "belt",
            "Timing Belt Kit (EA211 1.4 TSI / 1.6 MPI — Complete Kit)", "طقم سير كاتينة كامل (محرك 1.4 TSI و 1.6 MPI — جولف / أوكتافيا / تيجوان / كودياك)",
            EA211_MODELS,
            ["CZDA", "CZEA", "CHPA", "DJKA", "CWVA"],
            ["04E 198 119 A", "04E 109 119 F"],
            "163 teeth × 20mm belt + tensioner + idler pulley + bolts · Replace every 90,000–120,000 km in Egypt heat",
            [
                rep("CONTITECH", "CT1167K1", CONTITECH, "Complete German OE timing belt kit for EA211"),
                rep("GATES", "K01T354", "https://www.gates.com/", "PowerGrip complete kit"),
                rep("INA", "530 0592 10", "https://aftermarket.schaeffler.com/", "VAG OEM pulley supplier"),
            ],
            [
                donor("Volkswagen", "Golf VII/VIII · Tiguan Mk2 · Passat B8 · T-Roc", "2013–2026", "EA211 1.4 TSI", "European", "04E 198 119 A / CT1167K1", CONTITECH, "Universal EA211 timing kit"),
                donor("Skoda", "Octavia A7/A8 · Kodiaq · Karoq · Superb · SEAT Leon/Ibiza · Audi A3", "2014–2026", "EA211", "European", "ContiTech CT1167K1", CONTITECH, "Universal EA211 timing kit"),
            ],
            position="Engine Timing Side",
        ),
        make_part(
            "vag", "water-pump-ea211-04e121600cb", "cooling_ac", "water_pump",
            "Coolant Water Pump Module (EA211 1.4 TSI / 1.6 MPI)", "طرمبة مياه كاملة بالثرموستات (محرك EA211)",
            EA211_MODELS,
            ["CZDA", "CZEA", "CHPA", "DJKA", "CWVA"],
            ["04E 121 600 CB", "04E 121 600 AL", "04E 121 600 D"],
            "Gearbox-side integrated dual-thermostat water pump module (belt-driven from intake camshaft)",
            [
                rep("INA", "538 0360 10", "https://aftermarket.schaeffler.com/", "OE-grade complete module with thermostats"),
                rep("HEPU", "P670", "https://www.hepu.de/", "German metal-impeller pump"),
                rep("VW / Audi Genuine", "04E 121 600 CB", VW_EG, "Latest factory revision"),
            ],
            [
                donor("Volkswagen", "Golf VII/VIII · Tiguan · Passat · T-Roc", "2013–2026", "EA211", "European", "04E 121 600 CB", VW_EG, "Universal EA211 water pump"),
                donor("Skoda", "Octavia A7/A8 · Kodiaq · Karoq · SEAT Leon/Ateca · Audi A3", "2014–2026", "EA211", "European", "04E 121 600 CB", SKODA_EG, "Universal EA211 water pump"),
            ],
            position="Transmission Side of Cylinder Head",
        ),
        make_part(
            "vag", "stabilizer-link-mqb-5q0411315a", "suspension_steering", "stabilizer_link",
            "Front Stabilizer / Sway Bar Link (ALL MQB & PQ35 Cars)", "تيش ميزان أمامي (جولف / أوكتافيا / تيجوان / كودياك / ليون / أودي A3)",
            MQB_MODELS + PQ35_MODELS,
            ["All"],
            ["5Q0 411 315 A", "5Q0 411 315 D", "1K0 411 315 R"],
            "Length 335mm · M12x1.5 · Fits Golf V–VIII, Octavia A5–A8, Tiguan, Kodiaq, Leon, Audi A3 & Q3!",
            [
                rep("LEMFÖRDER", "26774 01", "https://aftermarket.zf.com/", "Original VAG OEM suspension supplier"),
                rep("TRW", "JTS483", TRW, "Direct OE replacement"),
                rep("FEBI BILSTEIN", "26074", FEBI, "Direct replacement"),
            ],
            [
                donor("Volkswagen", "Golf V–VIII · Jetta · Passat · Tiguan · T-Roc", "2005–2026", "PQ35 / MQB", "European", "5Q0 411 315 A / Lemförder 26774 01", "https://aftermarket.zf.com/", "Universal VAG front sway link"),
                donor("Skoda", "Octavia A5–A8 · Superb · Kodiaq · Karoq · SEAT Leon · Audi A3/Q3", "2005–2026", "PQ35 / MQB", "European", "5Q0 411 315 A", "https://aftermarket.zf.com/", "Universal VAG front sway link"),
            ],
            position="Front Left & Right",
        ),
        make_part(
            "vag", "wheel-bearing-front-mqb-vkba7011", "suspension_steering", "wheel_bearing",
            "Front Wheel Bearing & Hub Kit (MQB vs PQ35 — Verified Distinction)", "رمان بلي وصرة عجل أمامي (منصة MQB و PQ35)",
            MQB_MODELS + PQ35_MODELS,
            ["All"],
            ["5Q0 407 621 A", "8V0 498 625 A", "1T0 498 621"],
            "CRITICAL: MQB (Golf VII/VIII, Octavia A7/A8, Tiguan Mk2, Kodiaq) uses SKF VKBA 7011 · PQ35 (Golf V/VI, Octavia A5) uses SKF VKBA 3643!",
            [
                rep("SKF", "VKBA 7011", SKF, "Verified MQB front hub bearing kit (5Q0 407 621 A)"),
                rep("SKF", "VKBA 3643", SKF, "Verified PQ35 front hub bearing kit (Octavia A5 / Golf V-VI)"),
                rep("FAG", "713 6109 60", "https://aftermarket.schaeffler.com/", "German OE bearing supplier (MQB)"),
            ],
            [
                donor("Volkswagen", "Golf VII/VIII · Passat B8 · Tiguan Mk2", "2013–2026", "MQB", "European", "5Q0 407 621 A / SKF VKBA 7011", SKF, "Exact MQB front hub"),
                donor("Skoda", "Octavia A7/A8 · Kodiaq · SEAT Leon · Audi A3", "2013–2026", "MQB", "European", "SKF VKBA 7011", SKF, "Exact MQB front hub"),
            ],
            position="Front Hub (4-Bolt Flange)",
        ),
        make_part(
            "vag", "dsg-fluid-wet-g052182a2", "drivetrain", "transmission_fluid",
            "Wet DSG Transmission Fluid (DQ250 6-Speed / DQ381 7-Speed — Tiguan / Kodiaq / Tarraco / GTI)", "زيت فتيس DSG الرطب (تيجوان / كودياك / تاراكو / GTI)",
            ["vw-tiguan-mk1", "vw-tiguan-mk2", "vw-golf-vii", "vw-passat-b6-b7", "skoda-kodiaq", "skoda-superb", "seat-ateca-tarraco", "audi-q3-cupra"],
            ["DQ250", "DQ381"],
            ["G 052 182 A2", "02E 305 051 C"],
            "Change every 60,000 km with DSG cartridge filter (02E 305 051 C / MANN H 6003 z) · Capacity ~5.2–6.0L",
            [
                rep("VW / Audi Genuine", "G 052 182 A2", VW_EG, "Factory wet-DSG fluid (1L bottles)"),
                rep("FEBI BILSTEIN", "39070", FEBI, "German-made approved G 052 182 A2 fluid"),
                rep("MANN-FILTER", "H 6003 z", MANN, "DQ250 wet DSG transmission oil filter"),
            ],
            [
                donor("Chery", "Tiggo 7 Pro Max / Tiggo 8 Pro · Jetour Dashing 1.6T (7DCT300)", "2021–2026", "7DCT Wet Clutch", "Chinese", "Febi 39070 / Wet DCTF", FEBI, "Cross-family link: shared wet dual-clutch fluid spec!"),
                donor("Volkswagen", "Tiguan · Golf GTI · Skoda Kodiaq · SEAT Tarraco · Audi Q3", "2008–2026", "DQ250 / DQ381", "European", "G 052 182 A2", VW_EG, "Universal wet DSG service"),
            ],
            position="DSG Gearbox",
            warnings="DQ200 7-speed DRY clutch uses G 052 512 A2 (1.7L gear oil) + G 004 000 M2 (1L mechatronic) — NEVER pour wet DSG fluid into DQ200!",
        ),
        make_part(
            "vag", "engine-oil-vw504-507", "body_wheels_fluids", "coolant_fluid",
            "Engine Oil & Coolant Spec (VW 504 00 / 507 00 5W-30 + G12evo Coolant)", "مواصفات زيت الموتور (VW 504/507) ومياه التبريد G12evo",
            ALL_ICE,
            ["All"],
            ["G 052 195 M4", "G 12E 050 A2"],
            "EA211 / EA888: 5W-30 VW 504 00 / 507 00 (4.0L for 1.4 TSI · 5.7L for 2.0 TSI) · Coolant: G12evo / G13 Purple",
            [
                rep("LIQUI MOLY", "Top Tec 4200 5W-30", "https://www.liqui-moly.com/", "Official VW 504 00 / 507 00 approval"),
                rep("CASTROL", "Edge 5W-30 LL", "https://www.castrol.com/", "VW 504 00 / 507 00"),
                rep("MOBIL", "Mobil 1 ESP 5W-30", "https://www.mobil.com/", "VW 504 00 / 507 00"),
            ],
            [
                donor("Volkswagen", "All VAG Egypt Models (VW / Skoda / SEAT / Audi / CUPRA)", "2005–2026", "TSI / MPI", "European", "VW 504 00 / 507 00", "https://www.liqui-moly.com/", "Universal VAG factory oil standard"),
            ],
            position="Engine Crankcase & Cooling System",
        ),
        make_part(
            "vag", "brake-pads-front-id4-meb-1ea698151", "brakes", "brake_pad",
            "Front Brake Pads (VW ID.4 / ID.3 / Skoda Enyaq — MEB EV)", "تيل فرامل أمامي (فولكس ID.4 و ID.3 كهرباء — منصة MEB)",
            ["vw-id4"],
            ["APP310 EV"],
            ["1EA 698 151", "10A 698 151"],
            "MEB electric vehicle front disc pad set · Verify exact suffix (L/P) & disc size (330mm vs 340mm) by VIN!",
            [
                rep("VW Genuine", "1EA 698 151", VW_EG, "Factory MEB EV front brake pad set"),
            ],
            [
                donor("Volkswagen", "ID.3 / ID.4 / ID.5 / ID.6 · Skoda Enyaq · Audi Q4 e-tron", "2020–2026", "MEB EV", "European", "1EA 698 151", VW_EG, "Shared MEB EV braking platform"),
            ],
            position="Front Axle",
            warnings="ID.4 uses rear DRUM brakes (rarely wear due to regenerative braking) and front disc brakes — verify front disc diameter by VIN.",
        ),
        make_part(
            "vag", "wiper-blades-mqb-a863s", "wipers_lighting", "wiper",
            "Front Wiper Blade Set (Bosch Aerotwin A863S — 650/450mm MQB)", "طقم مساحات أمامي (بوش أيروتوين A863S — جولف 7 / أوكتافيا A7 / باسات / أودي A3)",
            MQB_MODELS,
            ["All"],
            ["3 397 007 863", "5G1 998 002"],
            "650mm Driver + 450mm Passenger flat beam wiper set · Top-Lock connector (LHD Egypt)",
            [
                rep("BOSCH", "Aerotwin A863S (3 397 007 863)", BOSCH, "Exact LHD OE-spec wiper pair for MQB"),
            ],
            [
                donor("Volkswagen", "Golf VII · Passat B8", "2013–2024", "MQB", "European", "Bosch A863S", BOSCH, "Direct flat wiper pair"),
                donor("Skoda", "Octavia A7 · Audi A3 8V", "2013–2020", "MQB", "European", "Bosch A863S", BOSCH, "Shared MQB windshield wiper spec"),
            ],
            position="Front Windshield",
        ),
        make_part(
            "vag", "battery-12v-vag-efb-n70", "electrical", "battery",
            "12V EFB / AGM Battery (VW / Skoda / SEAT / Audi & ID.4 12V Aux)", "بطارية 12 فولت (EFB / AGM — لجميع سيارات مجموعة فولكس و ID.4)",
            ALL_ICE + ["vw-id4"],
            ["All"],
            ["000 915 105 EC", "DIN60 / DIN70 EFB"],
            "MQB Start-Stop (Golf/Octavia/Tiguan/Kodiaq/Audi): 60Ah–70Ah EFB (VARTA N60 / N70) · ID.4 12V auxiliary battery requires exact DIN EFB coding!",
            [
                rep("VARTA", "Silver Dynamic EFB N70 (70Ah)", "https://www.varta-automotive.com/", "OE Start-Stop battery for Tiguan/Kodiaq/Passat/Octavia"),
                rep("VARTA", "Silver Dynamic EFB N60 (60Ah)", "https://www.varta-automotive.com/", "OE Start-Stop battery for Golf/Ibiza/Leon/A3"),
            ],
            [
                donor("Hyundai", "Tucson NX4 / Kia Sportage NQ5", "2021–2026", "1.6 T-GDi", "Japanese_Korean", "VARTA EFB N60 / N70", "https://www.varta-automotive.com/", "Cross-family DIN EFB battery"),
                donor("Geely", "Coolray / Okavango / Monjaro", "2021–2026", "1.5T / 2.0T", "Chinese", "VARTA EFB N60 / N70", "https://www.varta-automotive.com/", "Cross-family DIN EFB battery"),
            ],
            position="Engine Bay (or Front Bonnet on ID.4)",
            warnings="VAG vehicles with BMS (Battery Management System) should be coded via VCDS/OBD after replacing the 12V battery.",
        ),
    ]

    return finalize_family(
        slug="vag",
        primary_brand="Volkswagen",
        brands=["Volkswagen", "Skoda", "SEAT", "Audi", "CUPRA"],
        name_en="Volkswagen, Skoda, SEAT & Audi",
        name_ar="عائلة فولكس وسكودا وسيات وأودي",
        parent_company="Volkswagen Group (EATC & Kayan Egypt)",
        description_en="Complete Egypt master database covering 24 VW, Skoda, SEAT, Audi & CUPRA models from 2005 to 2026 (Golf V–VIII, Tiguan, Passat, ID.4, Octavia A5–A8, Kodiaq, Karoq, Superb, Ibiza, Leon, Arona, Ateca, Tarraco, Audi A3/A4/Q3/Q5) directly linked to VGV (W 719/45), MG (Brembo P 85 020) & Chery/Jetour.",
        description_ar="قاعدة البيانات الشاملة لمجموعة فولكس فاجن في مصر (24 موديل من 2005 حتى 2026: جولف، تيجوان، باسات، أوكتافيا A5–A8، كودياك، إبيزا، ليون، أودي A3 و Q5) متصلة مباشرة بعائلات VGV و MG وشيري.",
        models=models,
        parts=parts,
    )
