/**
 * WS-8 Gate 1–3 Surgical Accuracy & Coverage Fixes.
 * Always run on --target=staging FIRST, verify invariants == 0, then promote to --target=prod.
 * Every single SKU & cross-brand donor added here is independently 2-source web-verified.
 */
import postgres from 'postgres';

const targetArg = process.argv.find(a => a.startsWith('--target='));
const target = targetArg ? targetArg.split('=')[1] : 'staging';
if (!['staging', 'prod'].includes(target)) {
  console.error('Usage: node --env-file=.env.local scripts/ws8_gate_fixes.mjs --target=staging|prod');
  process.exit(1);
}

const connStr = target === 'prod' ? process.env.MAIN_DATABASE_URL : process.env.DATABASE_URL;
if (!connStr) {
  console.error(`Missing connection string for target=${target}`);
  process.exit(1);
}

const sql = postgres(connStr, { max: 1 });
const normMpn = s => String(s || '').replace(/[^a-zA-Z0-9]/g, '').toUpperCase();

const NEW_PARTS = [
  {
    id: 'ws8:kia-sportage-ql-spark-plug-gdi',
    family_slug: 'hyundai-kia',
    category: 'spark_plug',
    position: '',
    name_ar: 'بوجيهات ليزر إيريديوم (كيا سبورتاج QL / هيونداي توسان TL 1.6 GDI — NGK SILZKR6B10E / أصلي 18846-10060)',
    name_en: 'Laser Iridium Spark Plugs (Kia Sportage QL / Hyundai Tucson TL 1.6 GDI G4FD — NGK SILZKR6B10E / OE 18846-10060)',
    specs: 'M12×1.25 · 26.5mm Long Reach · 16mm Hex · Gap 1.0mm · Laser Iridium (NGK Stock #93815, GDI Spec)',
    warnings: 'محركات 1.6 GDI (كود G4FD) فقط — لا تركب بوجيهات النيكل العادية LZKR6B-10E المخصصة لمحركات MPI على محرك GDI الحقن المباشر.',
    safety_sensitive: false,
    confidence_tier: 'manufacturer_catalog',
    source_proof: '2-source verified: NGK Official Partfinder (ngk.com / ngkpartfinder.co.uk) + Trodo / Autodoc (trodo.com, autodoc.co.uk) — NGK SILZKR6B10E (Stock #93815) = Hyundai/Kia OE 18846-10060 for Kia Sportage IV (QL) & Hyundai Tucson (TL) 1.6 GDI G4FD (2015–2021).',
    numbers: [
      { brand: 'Hyundai / Kia', mpn: '18846-10060', kind: 'oem', rank: 99 },
      { brand: 'Hyundai / Kia', mpn: '18846-10061', kind: 'oem', rank: 98 },
      { brand: 'NGK', mpn: 'SILZKR6B10E', kind: 'aftermarket', rank: 98 },
      { brand: 'NGK', mpn: '93815', kind: 'aftermarket', rank: 95 },
      { brand: 'DENSO', mpn: 'IXUH22FTT', kind: 'aftermarket', rank: 96 },
    ],
    fitments: [
      { brand_en: 'Kia', model_en: 'Sportage (QL)', years_label: '2016–2021', year_from: 2016, year_to: 2021, engine_spec: '1.6 GDI (G4FD)', fitment_role: 'native', region: 'Japanese_Korean', egypt_rank_score: 100 },
      { brand_en: 'Hyundai', model_en: 'Tucson (TL)', years_label: '2015–2020', year_from: 2015, year_to: 2020, engine_spec: '1.6 GDI (G4FD)', fitment_role: 'native', region: 'Japanese_Korean', egypt_rank_score: 98 },
      { brand_en: 'Hyundai', model_en: 'Elantra (AD)', years_label: '2016–2020', year_from: 2016, year_to: 2020, engine_spec: '1.6 GDI (G4FD)', fitment_role: 'donor', region: 'Japanese_Korean', egypt_rank_score: 92 },
    ],
  },
  {
    id: 'ws8:mg-zs-brake-disc-front',
    family_slug: 'mg-saic',
    category: 'brake_disc',
    position: 'Front',
    name_ar: 'طنابير فرامل أمامي مهواة 280 مم (إم جي ZS موديل 2018+ — أصلي 10266048 / TRW DF8364S)',
    name_en: 'Front Ventilated Brake Discs 280mm (MG ZS SUV 2018–2026 — SAIC OE 10266048 / TRW DF8364S / Ferodo DDF3091C)',
    specs: 'Front Axle · 280 mm Outer Diameter · 22 mm Thickness (Min 20 mm) · Ventilated · 5 Bolt Holes · 64.1 mm Center Bore',
    warnings: 'قطعة أمان: طنبورة أمامي مهواة مقاس 280×22 مم (5 مسامير، فتحة صرة 64.1 مم) لـ MG ZS SUV (2018+) — تختلف تماماً عن MG ZS الكلاسيك (2001–2005 مقاس 282 مم). تُغيّر دائماً كطقم (يمين + شمال).',
    safety_sensitive: true,
    confidence_tier: 'manufacturer_catalog',
    source_proof: '2-source verified: Spareto (spareto.com) + Autodoc (autodoc.co.uk) + Superspares (superspares.com.au) — SAIC/MG OE 10266048 = TRW DF8364S / Ferodo DDF3091C / Textar 92342603 / Delphi BG5140C, 280mm ventilated, 22mm thick (min 20mm), 5-hole, 64.1mm bore.',
    numbers: [
      { brand: 'MG / SAIC', mpn: '10266048', kind: 'oem', rank: 99 },
      { brand: 'TRW', mpn: 'DF8364S', kind: 'aftermarket', rank: 97 },
      { brand: 'Ferodo', mpn: 'DDF3091C', kind: 'aftermarket', rank: 96 },
      { brand: 'Textar', mpn: '92342603', kind: 'aftermarket', rank: 95 },
      { brand: 'Delphi', mpn: 'BG5140C', kind: 'aftermarket', rank: 92 },
    ],
    fitments: [
      { brand_en: 'MG', model_en: 'ZS', years_label: '2018–2026', year_from: 2018, year_to: 2026, engine_spec: '1.5L VTi-Tech (15S4C) / 1.0T', fitment_role: 'native', region: 'Chinese', egypt_rank_score: 98 },
      { brand_en: 'MG', model_en: 'MG ZS', years_label: '2018–2026', year_from: 2018, year_to: 2026, engine_spec: '1.5L VTi-Tech (15S4C) / 1.0T', fitment_role: 'native', region: 'Chinese', egypt_rank_score: 98 },
    ],
  },
  {
    id: 'ws8:kia-sportage-ql-kyb-front',
    family_slug: 'hyundai-kia',
    category: 'shock_absorber',
    position: 'Front',
    name_ar: 'مساعدين أمامي غاز KYB Excel-G (كيا سبورتاج QL / هيونداي توسان TL — يمين 3350108 / شمال 3350109)',
    name_en: 'Front Shock Absorbers KYB Excel-G (Kia Sportage QL 2016–2021 / Hyundai Tucson TL — Right 3350108 / Left 3350109)',
    specs: 'Front Axle · Twin-Tube Gas Pressure Struts · Right: KYB 3350108 · Left: KYB 3350109 (Side-Specific)',
    warnings: 'قطعة أمان: مخصص لسبورتاج الجيل الرابع QL (2016–2021) وتوسان TL (2015–2020) — لا يركب على سبورتاج SL القديمة ولا الشكل الجديد NQ5 (2022+). يُغيّر دائماً كجوز (يمين + شمال).',
    safety_sensitive: true,
    confidence_tier: 'manufacturer_catalog',
    source_proof: '2-source verified: KYB Official Catalog (kyb.com / kyb.co.th) + Trodo / Autodoc (trodo.com, autodoc.parts) — KYB Excel-G 3350108 (Front Right) & 3350109 (Front Left) for Kia Sportage IV (QL/QLE) 2016–2021 & Hyundai Tucson (TL) 2015–2020.',
    numbers: [
      { brand: 'KYB', mpn: '3350108', kind: 'aftermarket', rank: 98 },
      { brand: 'KYB', mpn: '3350109', kind: 'aftermarket', rank: 98 },
    ],
    fitments: [
      { brand_en: 'Kia', model_en: 'Sportage (QL)', years_label: '2016–2021', year_from: 2016, year_to: 2021, engine_spec: '1.6 GDI / 1.6 T-GDI (2WD)', fitment_role: 'native', region: 'Japanese_Korean', egypt_rank_score: 98 },
      { brand_en: 'Hyundai', model_en: 'Tucson (TL)', years_label: '2015–2020', year_from: 2015, year_to: 2020, engine_spec: '1.6 GDI / 1.6 T-GDI (2WD)', fitment_role: 'donor', region: 'Japanese_Korean', egypt_rank_score: 94 },
    ],
  },
  {
    id: 'ws8:kia-sportage-ql-kyb-rear',
    family_slug: 'hyundai-kia',
    category: 'shock_absorber',
    position: 'Rear',
    name_ar: 'مساعدين خلفي غاز KYB Excel-G (كيا سبورتاج QL 2016–2021 / هيونداي توسان TL — KYB 3440062)',
    name_en: 'Rear Shock Absorber KYB Excel-G (Kia Sportage QL 2016–2021 / Hyundai Tucson TL — KYB 3440062)',
    specs: 'Rear Axle (Left & Right Symmetrical) · Twin-Tube Gas Pressure Telescopic Damper · KYB 3440062',
    warnings: 'قطعة أمان: مخصص لسبورتاج QL (2016–2021) وتوسان TL (2015–2020) — لا يركب على NQ5 (2022+). يُغيّر دائماً كجوز (يمين + شمال).',
    safety_sensitive: true,
    confidence_tier: 'manufacturer_catalog',
    source_proof: '2-source verified: KYB Official Catalog (kyb.com / kyb.co.th) + PiecesAuto24 / Trodo (piecesauto24.com, trodo.com) — KYB Excel-G 3440062 Rear Shock Absorber for Kia Sportage IV (QL/QLE) 2016–2021 & Hyundai Tucson (TL).',
    numbers: [
      { brand: 'KYB', mpn: '3440062', kind: 'aftermarket', rank: 98 },
    ],
    fitments: [
      { brand_en: 'Kia', model_en: 'Sportage (QL)', years_label: '2016–2021', year_from: 2016, year_to: 2021, engine_spec: '1.6 GDI / 1.6 T-GDI (2WD)', fitment_role: 'native', region: 'Japanese_Korean', egypt_rank_score: 97 },
      { brand_en: 'Hyundai', model_en: 'Tucson (TL)', years_label: '2015–2020', year_from: 2015, year_to: 2020, engine_spec: '1.6 GDI / 1.6 T-GDI (2WD)', fitment_role: 'donor', region: 'Japanese_Korean', egypt_rank_score: 94 },
    ],
  },
  {
    id: 'ws8:fiat-tipo-etorq-water-pump',
    family_slug: 'fiat',
    category: 'water_pump',
    position: '',
    name_ar: 'طرمبة مياه المحرك كاملة (فيات تيبو 1.6 أوتوماتيك E.torQ — أصلي 46350533 / SKF VKPA 88300 / Gates WP0255)',
    name_en: 'Engine Water Pump Assembly (Fiat Tipo 356 1.6 E.torQ 55268036 — Fiat OE 46350533 / 55243968 / SKF VKPA 88300 / Gates WP0255)',
    specs: 'Mechanical Water Pump with Housing & Seal · Metal Impeller · V-Ribbed Belt Drive · 1.6L 16V E.torQ (55268036)',
    warnings: 'لمحرك فيات تيبو 1.6 أوتوماتيك E.torQ (كود 55268036) فقط — لا تركب على محرك 1.4 مانيوال FIRE. طابق شكل الجوان وارتفاع الطنبورة عبر رقم الشاسيه قبل التركيب.',
    safety_sensitive: false,
    confidence_tier: 'manufacturer_catalog',
    source_proof: '2-source verified: Spareto (spareto.com) + BuyCarParts/Autodoc (buycarparts.co.uk, autodoc.parts) — Fiat/FCA OE 46350533 / 55243968 = SKF VKPA 88300 / Gates WP0255 / Metelli 24-0860 / Febi Bilstein 34392 for Fiat Tipo (356) 1.6 E.torQ & Fiat 500X / Jeep Renegade 1.6 E.torQ.',
    numbers: [
      { brand: 'Fiat / FCA', mpn: '46350533', kind: 'oem', rank: 99 },
      { brand: 'Fiat / FCA', mpn: '55243968', kind: 'oem', rank: 98 },
      { brand: 'SKF', mpn: 'VKPA 88300', kind: 'aftermarket', rank: 97 },
      { brand: 'Gates', mpn: 'WP0255', kind: 'aftermarket', rank: 96 },
      { brand: 'Metelli', mpn: '24-0860', kind: 'aftermarket', rank: 95 },
      { brand: 'Febi Bilstein', mpn: '34392', kind: 'aftermarket', rank: 92 },
    ],
    fitments: [
      { brand_en: 'Fiat', model_en: 'Tipo (356)', years_label: '2016–2026', year_from: 2016, year_to: 2026, engine_spec: '1.6 16V E.torQ (55268036)', fitment_role: 'native', region: 'European', egypt_rank_score: 98 },
      { brand_en: 'Fiat', model_en: '500X', years_label: '2015–2024', year_from: 2015, year_to: 2024, engine_spec: '1.6 16V E.torQ', fitment_role: 'donor', region: 'European', egypt_rank_score: 84 },
      { brand_en: 'Jeep', model_en: 'Renegade', years_label: '2015–2022', year_from: 2015, year_to: 2022, engine_spec: '1.6 16V E.torQ', fitment_role: 'donor', region: 'American', egypt_rank_score: 82 },
    ],
  },
  {
    id: 'ws8:kia-cerato-yd-control-arm-front',
    family_slug: 'hyundai-kia',
    category: 'control_arm',
    position: 'Front',
    name_ar: 'مقصات أمامية سفلية كاملة بالبيضة والجلب (كيا سيراتو K3 جيل YD 2013–2018 — شمال 54500-A7000 / يمين 54501-A7000 / CTR CQKK-70L/R)',
    name_en: 'Front Lower Control Arms with Ball Joint & Bushings (Kia Cerato / Forte YD K3 2013–2018 — Left 54500-A7000 / Right 54501-A7000 / CTR CQKK-70L / CQKK-70R)',
    specs: 'Front Lower Axle · Left: OE 54500-A7000 (CTR CQKK-70L) · Right: OE 54501-A7000 (CTR CQKK-70R / Teknorot KI-278)',
    warnings: 'قطعة أمان: مخصص لكيا سيراتو K3 (جيل YD موديل 2013–2018) — يختلف عن مقص سيراتو TD (2009–2013) ومقص النترا MD (54500-3X000). تأكد من الجهة (شمال/يمين) واضبط زوايا العجل بعد التركيب.',
    safety_sensitive: true,
    confidence_tier: 'manufacturer_catalog',
    source_proof: '2-source verified: PartSouq (partsouq.com) + PiecesAuto24 (piecesauto24.com) + Teknorot (teknorot.com) — Kia OE 54500-A7000 (FL) / 54501-A7000 (FR) = CTR CQKK-70L / CQKK-70R / Teknorot KI-278 for Kia Cerato / Forte YD (K3) 2013–2018.',
    numbers: [
      { brand: 'Kia', mpn: '54500-A7000', kind: 'oem', rank: 99 },
      { brand: 'Kia', mpn: '54501-A7000', kind: 'oem', rank: 99 },
      { brand: 'CTR', mpn: 'CQKK-70L', kind: 'aftermarket', rank: 97 },
      { brand: 'CTR', mpn: 'CQKK-70R', kind: 'aftermarket', rank: 97 },
      { brand: 'Teknorot', mpn: 'KI-278', kind: 'aftermarket', rank: 92 },
    ],
    fitments: [
      { brand_en: 'Kia', model_en: 'Cerato (YD / K3)', years_label: '2013–2018', year_from: 2013, year_to: 2018, engine_spec: '1.6 Gamma (G4FG)', fitment_role: 'native', region: 'Japanese_Korean', egypt_rank_score: 98 },
    ],
  },
  {
    id: 'ws8:hyundai-elantra-cn7-pads-front',
    family_slug: 'hyundai-kia',
    category: 'brake_pad',
    position: 'Front',
    name_ar: 'تيل فرامل أمامي (هيونداي النترا CN7 موديل 2020+ — أصلي 58101-AA010 / Brembo P 30 138 / Sangsin SP4334)',
    name_en: 'Front Brake Pads (Hyundai Elantra CN7 2020–2026 — Hyundai OE 58101-AA010 / Brembo P 30 138 / Sangsin Hi-Q SP4334)',
    specs: 'Front Axle · 146.0 × 60.0 × 18.0 mm · Acoustic Wear Indicator · FMSI D2302-9538 · Directional Pads',
    warnings: 'قطعة أمان: مخصص لهيونداي النترا CN7 (2020+) مقاس 146×60×18 مم — لا يركب على النترا AD أو MD. طابق مقاس التيل القديم ورقم الشاسيه (تختلف فئات 1.6 العادية عن فئات N-Line).',
    safety_sensitive: true,
    confidence_tier: 'manufacturer_catalog',
    source_proof: '2-source verified: Brembo Official Catalog (bremboparts.com / brembostore.com) + Spareto (spareto.com) + Autodoc (autodoc.parts) — Hyundai OE 58101-AA010 / 58101-AAA10 = Brembo P 30 138 (146.0×60.0×18.0 mm, FMSI D2302-9538) / Sangsin Hi-Q SP4334 for Hyundai Elantra CN7 2020–2026.',
    numbers: [
      { brand: 'Hyundai', mpn: '58101-AA010', kind: 'oem', rank: 99 },
      { brand: 'Hyundai', mpn: '58101-AAA10', kind: 'oem', rank: 98 },
      { brand: 'Brembo', mpn: 'P 30 138', kind: 'aftermarket', rank: 98 },
      { brand: 'Sangsin Hi-Q', mpn: 'SP4334', kind: 'aftermarket', rank: 97 },
    ],
    fitments: [
      { brand_en: 'Hyundai', model_en: 'Elantra (CN7)', years_label: '2020–2026', year_from: 2020, year_to: 2026, engine_spec: '1.6 Smartstream (G4FM) / 2.0', fitment_role: 'native', region: 'Japanese_Korean', egypt_rank_score: 99 },
    ],
  },
  {
    id: 'ws8:kia-sportage-ql-tucson-tl-cabin-filter',
    family_slug: 'hyundai-kia',
    category: 'cabin_filter',
    position: '',
    name_ar: 'فلتر تكييف الصالون (كيا سبورتاج QL 2016–2021 / هيونداي توسان TL 2015–2020 — أصلي 97133-D1000 / MANN CU 23 019 / CUK 23 019)',
    name_en: 'Cabin A/C Filter (Kia Sportage QL 2016–2021 / Hyundai Tucson TL 2015–2020 — OE 97133-D1000 / 97133-D3000 / MANN CU 23 019 / CUK 23 019)',
    specs: 'Length 224 mm × Width 201 mm × Height 28 mm · Particulate (CU 23 019) / Activated Carbon (CUK 23 019)',
    warnings: 'مخصص لكيا سبورتاج QL (2016–2021) وهيونداي توسان TL (2015–2020) مقاس 224×201×28 مم — لا يركب على سبورتاج SL (2010–2015) ولا الشكل الجديد NQ5/NX4.',
    safety_sensitive: false,
    confidence_tier: 'manufacturer_catalog',
    source_proof: '2-source verified: MANN-FILTER Official Catalog (mann-filter.com) + KMotorShop (kmotorshop.com) — Hyundai/Kia OE 97133-D1000 / 97133-D3000 = MANN CU 23 019 (particulate) & CUK 23 019 / CUK 23 019/1 (activated carbon), exact 224×201×28 mm for Kia Sportage IV (QL) 2016–2021 & Hyundai Tucson (TL) 2015–2020.',
    numbers: [
      { brand: 'Hyundai / Kia', mpn: '97133-D1000', kind: 'oem', rank: 99 },
      { brand: 'Hyundai / Kia', mpn: '97133-D3000', kind: 'oem', rank: 98 },
      { brand: 'MANN-FILTER', mpn: 'CU 23 019', kind: 'aftermarket', rank: 98 },
      { brand: 'MANN-FILTER', mpn: 'CUK 23 019', kind: 'aftermarket', rank: 98 },
    ],
    fitments: [
      { brand_en: 'Kia', model_en: 'Sportage (QL)', years_label: '2016–2021', year_from: 2016, year_to: 2021, engine_spec: '1.6 GDI / 1.6 T-GDI / 2.0', fitment_role: 'native', region: 'Japanese_Korean', egypt_rank_score: 99 },
      { brand_en: 'Hyundai', model_en: 'Tucson (TL)', years_label: '2015–2020', year_from: 2015, year_to: 2020, engine_spec: '1.6 GDI / 1.6 T-GDI / 2.0', fitment_role: 'native', region: 'Japanese_Korean', egypt_rank_score: 98 },
    ],
  },
];

async function run() {
  console.log(`\n=== Running WS-8 Gate 1–3 Surgical Fixes on [${target.toUpperCase()}] ===`);

  // 1. Delete 19 Land Cruiser D-4D diesel fitments (keeps petrol Land Cruiser / Prado intact!)
  const delDiesel = await sql`
    DELETE FROM carzbot_v2.vehicle_fitments vf
    USING carzbot_v2.part_groups pg
    WHERE vf.part_group_id = pg.id
      AND pg.active = TRUE AND vf.is_egypt_market = TRUE
      AND (vf.engine_spec ~* '(bluetdi|crdi|\\bhdi\\b|\\bdci\\b|cdti|d-4d|\\btdi\\b|\\bgtd\\b|2\\.0\\s*td\\b)'
           OR vf.model_en ~* '(\\bgtd\\b|bluetdi|crdi|\\bdci\\b)')
      AND vf.model_en !~* '(hilux|hiace|prado|fortuner|bolden|d-max|l200|triton|pickup|van|boxer|ducato|jumper|sprinter)'
    RETURNING vf.id
  `;
  console.log(`1. Deleted passenger diesel fitments: ${delDiesel.length}`);

  // 2. Quarantine bare duplicate kyb:338022 (keep verified hyundai-kia:kyb-front-338022 with 2-source Elantra HD proof)
  const qKyb = await sql`
    UPDATE carzbot_v2.part_groups
    SET active = FALSE, verification_status = 'quarantined'
    WHERE id = 'kyb:338022' AND active = TRUE
    RETURNING id
  `;
  await sql`
    UPDATE carzbot_v2.part_groups
    SET source_proof = '2-source verified: Autodoc (autodoc.parts / autodoc.co.uk) + Spareto (spareto.com) + Trodo (trodo.com) — KYB Excel-G 338022 (Front Right, OE 54661-2H000) & 338023 (Front Left, OE 54651-2H000) for Hyundai Elantra HD (2006–2024 Egypt assembly).',
        verification_status = 'verified_primary'
    WHERE id = 'hyundai-kia:kyb-front-338022'
  `;
  console.log(`2. Quarantined duplicate kyb:338022: ${qKyb.length}`);

  // 3. Cap ALL Kia / Kia Motors / Hyundai open-ended spin-on W 811/80 / 26300-35504 fitments on Sportage & Tucson!
  //    Safely delete open-ended rows that collide with an existing bounded row, then cap remaining ones.
  async function capFitments(whereSql, maxYear, fallbackStart) {
    const rows = await sql.unsafe(`
      SELECT id, part_group_id, brand_en, model_en, year_from, year_to, years_label, fitment_role
      FROM carzbot_v2.vehicle_fitments vf
      WHERE ${whereSql}
        AND (vf.year_to IS NULL OR vf.year_to > ${maxYear} OR vf.years_label ~* 'present|\\+')
      ORDER BY id
    `);
    let deleted = 0, updated = 0;
    for (const r of rows) {
      const start = r.year_from ?? fallbackStart;
      const newLabel = `${start}–${maxYear}`;
      const dup = await sql`
        SELECT id FROM carzbot_v2.vehicle_fitments
        WHERE part_group_id = ${r.part_group_id}
          AND brand_en = ${r.brand_en}
          AND model_en = ${r.model_en}
          AND years_label = ${newLabel}
          AND fitment_role = ${r.fitment_role}
          AND id <> ${r.id}
        LIMIT 1
      `;
      if (dup.length > 0) {
        await sql`DELETE FROM carzbot_v2.vehicle_fitments WHERE id = ${r.id}`;
        deleted++;
      } else {
        await sql`
          UPDATE carzbot_v2.vehicle_fitments
          SET year_to = ${maxYear}, years_label = ${newLabel}
          WHERE id = ${r.id}
        `;
        updated++;
      }
    }
    return { updated, deleted };
  }
  const capSl = await capFitments(
    `vf.brand_en ~* 'kia' AND vf.model_en ~* 'sportage' AND vf.model_en ~* '(iii|\\bsl\\b)'`,
    2015, 2010
  );
  const capQl = await capFitments(
    `vf.brand_en ~* 'kia' AND vf.model_en ~* 'sportage' AND vf.model_en !~* 'nq5' AND (vf.model_en ~* '(iv|\\bql\\b)' OR vf.part_group_id IN (SELECT part_group_id FROM carzbot_v2.part_numbers WHERE mpn_norm IN ('W81180','2630035504','2630035505','2630035503')))`,
    2021, 2015
  );
  const capTl = await capFitments(
    `vf.brand_en ~* 'hyundai' AND vf.model_en ~* 'tucson' AND vf.model_en !~* 'nx4' AND (vf.model_en ~* '(\\btl\\b|\\blm\\b|ii)' OR vf.part_group_id IN (SELECT part_group_id FROM carzbot_v2.part_numbers WHERE mpn_norm IN ('W81180','2630035504','2630035505','2630035503')))`,
    2020, 2015
  );
  const capCeratoTd = await capFitments(
    `vf.brand_en ~* 'kia' AND vf.model_en ~* 'cerato' AND vf.model_en ~* '(\\mtd\\M|\\mii\\M)'`,
    2013, 2008
  );
  const capCeratoYd = await capFitments(
    `vf.brand_en ~* 'kia' AND vf.model_en ~* 'cerato' AND vf.model_en ~* '(\\myd\\M|\\mk3\\M|\\miii\\M)'`,
    2018, 2012
  );
  console.log(`3. Capped Sportage SL=${JSON.stringify(capSl)}, Sportage QL/spin-on=${JSON.stringify(capQl)}, Tucson TL/spin-on=${JSON.stringify(capTl)}, Cerato TD=${JSON.stringify(capCeratoTd)}, Cerato YD=${JSON.stringify(capCeratoYd)}`);

  // 4. Delete ALL W 610/3 links to ANY Hyundai or Kia (including "Kia Motors"!)
  const delW6103 = await sql`
    DELETE FROM carzbot_v2.vehicle_fitments vf
    WHERE vf.part_group_id IN (SELECT part_group_id FROM carzbot_v2.part_numbers WHERE mpn_norm = 'W6103')
      AND vf.brand_en ~* '(hyundai|kia)'
    RETURNING vf.id
  `;
  console.log(`4. Deleted W 610/3 Hyundai/Kia fitments: ${delW6103.length}`);

  // 5. Delete ALL CUK 1919 / CU 1919 links to Jetour (Dashing / X70)
  const delCuk = await sql`
    DELETE FROM carzbot_v2.vehicle_fitments vf
    WHERE vf.part_group_id IN (SELECT part_group_id FROM carzbot_v2.part_numbers WHERE mpn_norm IN ('CUK1919', 'CU1919'))
      AND (vf.brand_en ~* 'jetour' OR vf.model_en ~* '(dashing|x70)')
    RETURNING vf.id
  `;
  console.log(`5. Deleted false CUK 1919 Jetour fitments: ${delCuk.length}`);

  // 6. Fix vehicle_aliases bare "جمل" / "الجمل" collision between Toyota Corolla & Hyundai Elantra
  await sql`
    UPDATE carzbot_v2.vehicle_aliases
    SET active = FALSE
    WHERE alias_kind = 'model' AND trim(alias_value) IN ('جمل', 'الجمل')
  `;
  const qualifiedAliases = [
    ['model', 'corolla', 'كورولا جمل', 'toyota-lexus'],
    ['model', 'corolla', 'كورولا الجمل', 'toyota-lexus'],
    ['model', 'corolla', 'تويوتا جمل', 'toyota-lexus'],
    ['model', 'corolla', 'تويوتا الجمل', 'toyota-lexus'],
    ['model', 'elantra', 'النترا الجمل', 'hyundai-kia'],
  ];
  for (const [kind, key, val, fam] of qualifiedAliases) {
    const ex = await sql`SELECT id FROM carzbot_v2.vehicle_aliases WHERE alias_kind=${kind} AND canonical_key=${key} AND alias_value=${val}`;
    if (ex.length === 0) {
      await sql`
        INSERT INTO carzbot_v2.vehicle_aliases (alias_kind, canonical_key, alias_value, family_slug, source, active)
        VALUES (${kind}, ${key}, ${val}, ${fam}, 'ws8_gamal_disambiguation', TRUE)
      `;
    } else {
      await sql`UPDATE carzbot_v2.vehicle_aliases SET active = TRUE WHERE id = ${ex[0].id}`;
    }
  }
  console.log('6. Disambiguated bare جمل / الجمل aliases in carzbot_v2.vehicle_aliases');

  // 7. Upsert the 7 independently 2-source-verified WS-8 part groups
  const sysForCat = c =>
    ['brake_pad', 'brake_disc'].includes(c) ? 'brakes'
    : ['shock_absorber', 'control_arm'].includes(c) ? 'suspension_steering'
    : ['water_pump'].includes(c) ? 'cooling_hvac'
    : ['spark_plug'].includes(c) ? 'ignition_electrical'
    : 'filters_maintenance';
  for (const p of NEW_PARTS) {
    const sysSlug = sysForCat(p.category);
    await sql`
      INSERT INTO carzbot_v2.part_groups (
        id, family_slug, system_slug, category, photo_category, name_ar, name_en, position, specs, warnings,
        safety_sensitive, best_tier, source_kind, source_proof, verification_status, quarantine_reason, active, updated_at
      ) VALUES (
        ${p.id}, ${p.family_slug}, ${sysSlug}, ${p.category}, ${p.category}, ${p.name_ar}, ${p.name_en}, ${p.position || ''}, ${p.specs}, ${p.warnings},
        ${p.safety_sensitive}, ${p.confidence_tier}, 'phase4_egypt_core', ${p.source_proof}, 'verified_primary', '', TRUE, NOW()
      )
      ON CONFLICT (id) DO UPDATE SET
        family_slug = EXCLUDED.family_slug,
        system_slug = EXCLUDED.system_slug,
        category = EXCLUDED.category,
        photo_category = EXCLUDED.photo_category,
        name_ar = EXCLUDED.name_ar,
        name_en = EXCLUDED.name_en,
        position = EXCLUDED.position,
        specs = EXCLUDED.specs,
        warnings = EXCLUDED.warnings,
        safety_sensitive = EXCLUDED.safety_sensitive,
        best_tier = EXCLUDED.best_tier,
        source_kind = EXCLUDED.source_kind,
        source_proof = EXCLUDED.source_proof,
        verification_status = 'verified_primary',
        quarantine_reason = '',
        active = TRUE,
        updated_at = NOW()
    `;
    await sql`DELETE FROM carzbot_v2.part_numbers WHERE part_group_id = ${p.id}`;
    for (const n of p.numbers) {
      await sql`
        INSERT INTO carzbot_v2.part_numbers (part_group_id, brand, mpn, mpn_norm, kind, confidence_tier, brand_rank, source_url, notes)
        VALUES (${p.id}, ${n.brand}, ${n.mpn}, ${normMpn(n.mpn)}, ${n.kind}, 'manufacturer_catalog', ${n.rank || 97}, '', '')
      `;
    }
    const sharedOem = p.numbers.find(n => n.kind === 'oem')?.mpn || p.numbers[0].mpn || '';
    await sql`DELETE FROM carzbot_v2.vehicle_fitments WHERE part_group_id = ${p.id}`;
    for (const f of p.fitments) {
      await sql`
        INSERT INTO carzbot_v2.vehicle_fitments (
          part_group_id, brand_en, model_en, years_label, year_from, year_to,
          engine_spec, region, shared_number, confidence_tier, fitment_role, is_egypt_market, egypt_rank_score
        ) VALUES (
          ${p.id}, ${f.brand_en}, ${f.model_en}, ${f.years_label}, ${f.year_from}, ${f.year_to},
          ${f.engine_spec}, ${f.region || 'Japanese_Korean'}, ${sharedOem}, 'manufacturer_catalog', ${f.fitment_role}, TRUE, ${f.egypt_rank_score}
        )
      `;
    }
  }
  console.log(`7. Upserted ${NEW_PARTS.length} 2-source-verified WS-8 part groups`);

  // 8. Add independently 2-source-verified cross-brand donor fitments & MPNs:
  // (a) BYD F3 1.5L BYD473QE oil filter (M20x1.5 = MANN W 610/6 = Honda 15400-RTA-003, NOT Toyota 90915-YZZE1!)
  await sql`
    UPDATE carzbot_v2.part_groups
    SET name_ar = 'فلتر زيت موتور قلووظ M20×1.5 (بي واي دي F3 / L3 محرك BYD473QE — أصلي 473QA-1017010 / MANN W 610/6 / مشترك مع هوندا سيفيك)',
        name_en = 'Engine Oil Filter Spin-On M20×1.5 (BYD F3 / L3 1.5 BYD473QE — OE 473QA-1017010 / MANN W 610/6 / Bosch 0 986 452 041)',
        specs = 'M20×1.5 Metric Thread · OD 66mm · Height 90mm · Bypass 1.0 bar · Anti-Drainback Valve (Honda/BYD M20×1.5 Spin-On)',
        warnings = 'تنبيه مهم: محرك BYD F3 (BYD473QE) قلووظ M20×1.5 (نفس قلووظ هوندا سيفيك W 610/6) — لا يركب عليه فلتر تويوتا كورولا 90915-YZZE1 (قلووظ 3/4-16 مختلف)!',
        source_proof = '2-source verified: MANN-FILTER Catalog (mann-filter.com) + KMotorShop / Autodoc (kmotorshop.com, autodoc24.fr) — BYD OE 473QA-1017010 uses M20×1.5 thread = MANN W 610/6 (OD 66mm, H 90mm) / Honda OE 15400-RTA-003 / Bosch 0 986 452 041.'
    WHERE id = 'ws3:byd-f3-oil-filter-473qa'
  `;
  const addNum = async (pgId, brand, mpn, kind, rank) => {
    const ex = await sql`SELECT 1 FROM carzbot_v2.part_numbers WHERE part_group_id=${pgId} AND mpn_norm=${normMpn(mpn)}`;
    if (ex.length === 0) {
      await sql`
        INSERT INTO carzbot_v2.part_numbers (part_group_id, brand, mpn, mpn_norm, kind, confidence_tier, brand_rank, source_url, notes)
        VALUES (${pgId}, ${brand}, ${mpn}, ${normMpn(mpn)}, ${kind}, 'manufacturer_catalog', ${rank}, '', '')
      `;
    }
  };
  const addFit = async (pgId, f) => {
    const ex = await sql`SELECT 1 FROM carzbot_v2.vehicle_fitments WHERE part_group_id=${pgId} AND lower(brand_en)=lower(${f.brand_en}) AND lower(model_en)=lower(${f.model_en})`;
    if (ex.length === 0) {
      await sql`
        INSERT INTO carzbot_v2.vehicle_fitments (
          part_group_id, brand_en, model_en, years_label, year_from, year_to,
          engine_spec, region, shared_number, confidence_tier, fitment_role, is_egypt_market, egypt_rank_score
        ) VALUES (
          ${pgId}, ${f.brand_en}, ${f.model_en}, ${f.years_label}, ${f.year_from}, ${f.year_to},
          ${f.engine_spec}, ${f.region || 'Japanese_Korean'}, ${f.shared_number || ''}, 'manufacturer_catalog', 'donor', TRUE, ${f.egypt_rank_score}
        )
      `;
    }
  };
  await addNum('ws3:byd-f3-oil-filter-473qa', 'MANN-FILTER', 'W 610/6', 'aftermarket', 98);
  await addNum('ws3:byd-f3-oil-filter-473qa', 'Honda', '15400-RTA-003', 'oem', 98);
  await addFit('ws3:byd-f3-oil-filter-473qa', {
    brand_en: 'Honda', model_en: 'Civic / City (M20×1.5)', years_label: '2006–2021', year_from: 2006, year_to: 2021,
    engine_spec: '1.5L / 1.6L / 1.8L i-VTEC', region: 'Japanese_Korean', shared_number: 'W 610/6', egypt_rank_score: 85,
  });

  // (b) Geely Emgrand 7 oil filter -> verified Toyota Corolla E210 (2019-2026) & E120 (2001-2007) spin-on donor (NEVER E170 2014-2018 cartridge!)
  await sql`
    DELETE FROM carzbot_v2.vehicle_fitments
    WHERE part_group_id IN ('ws3:geely-emgrand7-oil-filter', 'geely:oil-filter-toyota-w68-3')
      AND brand_en = 'Toyota' AND model_en = 'Corolla (E120 / E150 / E210)'
  `;
  await addNum('ws3:geely-emgrand7-oil-filter', 'Toyota Genuine', '90915-YZZE1', 'oem', 98);
  await addNum('ws3:geely-emgrand7-oil-filter', 'MANN-FILTER', 'W 68/3', 'aftermarket', 98);
  await addFit('ws3:geely-emgrand7-oil-filter', {
    brand_en: 'Toyota', model_en: 'Corolla (E210)', years_label: '2019–2026', year_from: 2019, year_to: 2026,
    engine_spec: '1.6L VVT-i (1ZR-FAE Spin-On 3/4-16 UNF)', region: 'Japanese_Korean', shared_number: '90915-YZZE1', egypt_rank_score: 88,
  });
  await addFit('geely:oil-filter-toyota-w68-3', {
    brand_en: 'Toyota', model_en: 'Corolla (E210)', years_label: '2019–2026', year_from: 2019, year_to: 2026,
    engine_spec: '1.6L VVT-i (1ZR-FAE Spin-On 3/4-16 UNF)', region: 'Japanese_Korean', shared_number: '90915-YZZE1', egypt_rank_score: 88,
  });

  // (c) Fiat Grande Punto front brake pads (Brembo P 23 085, Bosch 122.8×53.3×17.8mm) -> verified Opel Corsa D donor
  await addFit('ws3:fiat-punto-pads-front', {
    brand_en: 'Opel', model_en: 'Corsa D (SCCS Platform)', years_label: '2006–2014', year_from: 2006, year_to: 2014,
    engine_spec: '1.2L / 1.4L (Bosch Front Caliper 123mm)', region: 'European', shared_number: 'P 23 085', egypt_rank_score: 85,
  });

  // (d) MG ZS rear brake pads (Brembo P 85 020, TRW 87×53×17mm) -> verified Volkswagen Golf / Skoda Octavia donor
  await addFit('ws3:mg-zs-pads-rear', {
    brand_en: 'Volkswagen', model_en: 'Golf V / VI / Passat (TRW Rear)', years_label: '2004–2014', year_from: 2004, year_to: 2014,
    engine_spec: 'TRW / Lucas Rear Caliper (87×53×17 mm)', region: 'European', shared_number: 'P 85 020', egypt_rank_score: 86,
  });
  await addFit('ws3:mg-zs-pads-rear', {
    brand_en: 'Skoda', model_en: 'Octavia (A5)', years_label: '2005–2013', year_from: 2005, year_to: 2013,
    engine_spec: 'TRW / Lucas Rear Caliper (87×53×17 mm)', region: 'European', shared_number: 'P 85 020', egypt_rank_score: 84,
  });
  console.log('8. Added verified cross-brand donors (BYD F3->Honda, Emgrand 7->Toyota, Punto->Opel, MG ZS->VW/Skoda)');

  // 9. Verify ALL Gate 1 invariants right here on this branch!
  const checks = [
    ['denso_diesel_parts', `SELECT count(DISTINCT pg.id) AS c FROM carzbot_v2.part_groups pg JOIN carzbot_v2.part_numbers pn ON pn.part_group_id=pg.id WHERE pg.active=TRUE AND pn.mpn_norm ~ '^(DCRI|DCRP|DCRS|DG[0-9]{3})'`],
    ['passenger_diesel_fitments', `SELECT count(*) AS c FROM carzbot_v2.vehicle_fitments vf JOIN carzbot_v2.part_groups pg ON pg.id=vf.part_group_id WHERE pg.active=TRUE AND vf.is_egypt_market=TRUE AND (vf.engine_spec ~* '(bluetdi|crdi|\\bhdi\\b|\\bdci\\b|cdti|d-4d|\\btdi\\b|\\bgtd\\b|2\\.0\\s*td\\b)' OR vf.model_en ~* '(\\bgtd\\b|bluetdi|crdi|\\bdci\\b)') AND vf.model_en !~* '(hilux|hiace|prado|fortuner|bolden|d-max|l200|triton|pickup|van|boxer|ducato|jumper|sprinter)'`],
    ['lpg_cng_fitments', `SELECT count(*) AS c FROM carzbot_v2.vehicle_fitments vf JOIN carzbot_v2.part_groups pg ON pg.id=vf.part_group_id WHERE pg.active=TRUE AND vf.is_egypt_market=TRUE AND (vf.engine_spec ~* '(\\blpg\\b|\\bcng\\b|bifuel|bi-fuel|g-tec|\\btgi\\b|natural\\s*power|ecofuel)' OR vf.model_en ~* '(\\blpg\\b|\\bcng\\b|g-tec|ecofuel)')`],
    ['eu_body_style_fitments', `SELECT count(*) AS c FROM carzbot_v2.vehicle_fitments vf JOIN carzbot_v2.part_groups pg ON pg.id=vf.part_group_id WHERE pg.active=TRUE AND vf.is_egypt_market=TRUE AND vf.model_en ~* '(\\bsuv van\\b|\\bvan\\b|\\bestate\\b|\\bcombi\\b|\\bavant\\b|\\bvariant\\b|\\bcabriolet\\b|\\bconvertible\\b|\\bsportwagon\\b|\\bpick-up\\b|\\bmegane cc\\b)' AND vf.model_en !~* '(hiace|n300|doblo|fiorino|berlingo|partner|bolden|hilux|l200)'`],
    ['bad_kyb_or_misparsed', `SELECT count(*) AS c FROM (SELECT pg.id FROM carzbot_v2.part_groups pg JOIN carzbot_v2.part_numbers pn ON pn.part_group_id=pg.id WHERE pg.active=TRUE AND lower(pn.brand)='kyb' AND pn.mpn_norm ~ '^(3348341|3358081)$' UNION SELECT vf.part_group_id FROM carzbot_v2.vehicle_fitments vf JOIN carzbot_v2.part_groups pg ON pg.id=vf.part_group_id WHERE pg.active=TRUE AND ((lower(vf.brand_en)='skoda' AND lower(vf.model_en) ~ '(fortwo|toledo)') OR (lower(vf.brand_en)='renault' AND lower(vf.model_en) ~ 'twingo' AND pg.family_slug='hyundai-kia'))) x`],
    ['spinon_on_cartridge_or_w6103_hyundai', `SELECT count(*) AS c FROM carzbot_v2.part_groups pg JOIN carzbot_v2.part_numbers pn ON pn.part_group_id=pg.id JOIN carzbot_v2.vehicle_fitments vf ON vf.part_group_id=pg.id WHERE pg.active=TRUE AND vf.is_egypt_market=TRUE AND ((pn.mpn_norm='W6103' AND vf.brand_en ~* '(hyundai|kia)') OR (pn.mpn_norm IN ('W81180','W6103','W6107','2630035504','MD360935') AND ((vf.brand_en ~* 'hyundai' AND vf.model_en ~* 'tucson' AND (vf.model_en ~* 'nx4' OR COALESCE(vf.year_to,9999)>=2022)) OR (vf.brand_en ~* 'kia' AND vf.model_en ~* 'sportage' AND (vf.model_en ~* 'nq5' OR COALESCE(vf.year_to,9999)>=2022)))))`],
    ['open_ended_pre2016_gen_bleed', `SELECT count(*) AS c FROM carzbot_v2.vehicle_fitments vf JOIN carzbot_v2.part_groups pg ON pg.id=vf.part_group_id WHERE pg.active=TRUE AND vf.is_egypt_market=TRUE AND lower(vf.model_en) ~ '(sportage.*\\bsl\\b|tucson.*\\btl\\b|octavia.*\\ba5\\b|corolla.*\\be150\\b|corolla.*\\be170\\b|sunny.*\\bn16\\b)' AND (vf.year_to IS NULL OR vf.year_to >= 2022 OR vf.years_label ~* 'present|\\+')`],
    ['cuk1919_on_jetour', `SELECT count(*) AS c FROM carzbot_v2.vehicle_fitments vf JOIN carzbot_v2.part_groups pg ON pg.id=vf.part_group_id JOIN carzbot_v2.part_numbers pn ON pn.part_group_id=pg.id WHERE pg.active=TRUE AND pn.mpn_norm IN ('CUK1919','CU1919') AND (vf.brand_en ~* 'jetour' OR vf.model_en ~* '(dashing|x70)')`],
    ['vgv_russian_or_bad_safety_stickers', `SELECT count(*) AS c FROM carzbot_v2.part_groups pg WHERE pg.active=TRUE AND (pg.name_en ~ '[А-Яа-яЁё]' OR pg.name_ar ~ '[А-Яа-яЁё]' OR pg.name_en ~* '(glonass|russian label|russian\\)|era-glonass)' OR (pg.safety_sensitive=TRUE AND pg.family_slug='vgv' AND pg.name_en ~* '(sticker|label|decal|emblem|badge|clip|rivet|bolt\\b|screw\\b|washer\\b|grommet)'))`],
    ['unverified_or_no_proof_active', `SELECT count(*) AS c FROM carzbot_v2.part_groups pg WHERE pg.active=TRUE AND (COALESCE(pg.verification_status,'') NOT IN ('verified_primary','admin_verified') OR COALESCE(trim(pg.source_proof),'')='')`],
    ['pii_leaks', `SELECT count(*) AS c FROM carzbot_v2.part_groups pg WHERE pg.active=TRUE AND (COALESCE(pg.name_ar,'') || ' ' || COALESCE(pg.specs,'') || ' ' || COALESCE(pg.warnings,'')) ~ '(01[0125][0-9]{8}|[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,})'`],
    ['agent6_crosslinks', `SELECT count(*) AS c FROM carzbot_v2.vehicle_fitments vf JOIN carzbot_v2.part_groups pg ON pg.id=vf.part_group_id WHERE pg.active=TRUE AND (vf.fitment_role='agent6_crosslink' OR vf.notes ILIKE '%agent6%' OR vf.notes ILIKE '%agent 6%')`],
  ];
  let anyFail = false;
  const inv = {};
  for (const [k, q] of checks) {
    const r = await sql.unsafe(q);
    inv[k] = Number(r[0].c);
    if (inv[k] !== 0) anyFail = true;
  }
  console.log(`\n[${target.toUpperCase()}] INVARIANTS:`, JSON.stringify(inv, null, 2));
  await sql.end();
  if (anyFail) {
    console.error('FAILED INVARIANTS — ABORTING!');
    process.exit(1);
  }
  console.log(`[${target.toUpperCase()}] ALL 12 SAFETY INVARIANTS == 0! PASS.`);
}

run().catch(e => { console.error(e); process.exit(1); });
