/**
 * WS-2 Surgical Data Accuracy Purge & Systemic Contamination Cleanup (Staging-first -> Prod promotion).
 * Also loads corrected `phase4_egypt_core_catalog.json` SKUs atomically.
 *
 * Usage:
 *   node scripts/ws2_surgical_purge.mjs --target=staging
 *   node scripts/ws2_surgical_purge.mjs --target=prod --confirm-prod
 */
import fs from 'fs';
import postgres from 'postgres';

const args = new Set(process.argv.slice(2));
const target = args.has('--target=prod') ? 'prod' : (args.has('--target=staging') ? 'staging' : null);
if (!target) {
  console.error('Usage: node scripts/ws2_surgical_purge.mjs --target=staging | --target=prod --confirm-prod');
  process.exit(2);
}
if (target === 'prod' && !args.has('--confirm-prod')) {
  console.error('SAFETY ABORT: pass --confirm-prod explicitly after verifying staging.');
  process.exit(2);
}

const env = {};
for (const line of fs.readFileSync('.env.local', 'utf8').split(/\r?\n/)) {
  const m = line.match(/^([^#=]+)=(.*)$/);
  if (m) env[m[1].trim()] = m[2].trim().replace(/^"|"$/g, '');
}
const dbUrl = target === 'prod' ? env.MAIN_DATABASE_URL : env.DATABASE_URL;
const host = new URL(dbUrl).hostname;
if (target === 'staging' && !host.startsWith('ep-lingering-shadow')) {
  console.error('SAFETY ABORT: DATABASE_URL is not staging:', host);
  process.exit(2);
}
if (target === 'prod' && !host.startsWith('ep-royal-mud')) {
  console.error('SAFETY ABORT: MAIN_DATABASE_URL is not prod:', host);
  process.exit(2);
}

const normMpn = (s) => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '');

async function upsertVerifiedPart(tx, item) {
  const links = item.source_proof?.match(/https:\/\/[\w.-]+\/\S+/g) ?? [];
  if (new Set(links.map(link => new URL(link).hostname.replace(/^www\./,''))).size < 2)
    throw Error('Historical seed lacks independent catalog links');
  await tx`
    INSERT INTO carzbot_v2.part_groups
      (id, family_slug, system_slug, category, photo_category, name_en, name_ar,
       position, specs, warnings, safety_sensitive, best_tier, source_kind,
       active, verification_status, quarantine_reason, source_proof, updated_at)
    VALUES (
      ${item.id}, ${item.family_slug}, ${item.system_slug}, ${item.category},
      ${item.photo_category || item.category}, ${item.name_en}, ${item.name_ar},
      ${item.position || ''}, ${item.specs || ''}, ${item.warnings || ''},
      ${Boolean(item.safety_sensitive)}, 'manufacturer_catalog', ${item.source_kind || 'phase4_egypt_core'},
      TRUE, 'verified_primary', '', ${item.source_proof}, now()
    )
    ON CONFLICT (id) DO UPDATE SET
      family_slug = EXCLUDED.family_slug,
      system_slug = EXCLUDED.system_slug,
      category = EXCLUDED.category,
      photo_category = EXCLUDED.photo_category,
      name_en = EXCLUDED.name_en,
      name_ar = EXCLUDED.name_ar,
      position = EXCLUDED.position,
      specs = EXCLUDED.specs,
      warnings = EXCLUDED.warnings,
      safety_sensitive = EXCLUDED.safety_sensitive,
      source_kind = EXCLUDED.source_kind,
      active = TRUE,
      verification_status = 'verified_primary',
      quarantine_reason = '',
      source_proof = EXCLUDED.source_proof,
      updated_at = now()
  `;
  await tx`DELETE FROM carzbot_v2.part_numbers WHERE part_group_id = ${item.id}`;
  await tx`DELETE FROM carzbot_v2.vehicle_fitments WHERE part_group_id = ${item.id}`;

  const seenPn = new Set();
  const pnRows = [];
  for (const num of item.numbers || []) {
    const mn = normMpn(num.mpn);
    if (!mn) continue;
    const k = `${num.brand}|${mn}|${num.kind || 'aftermarket'}`;
    if (seenPn.has(k)) continue;
    seenPn.add(k);
    pnRows.push({
      part_group_id: item.id,
      brand: num.brand,
      mpn: num.mpn,
      mpn_norm: mn,
      kind: num.kind || 'aftermarket',
      confidence_tier: 'manufacturer_catalog',
      brand_rank: num.rank || 96,
      source_url: num.url || '',
      notes: num.notes || '',
    });
  }
  if (pnRows.length > 0) {
    await tx`
      INSERT INTO carzbot_v2.part_numbers ${tx(pnRows)}
      ON CONFLICT (part_group_id, brand, mpn_norm, kind) DO UPDATE SET
        mpn = EXCLUDED.mpn, brand_rank = EXCLUDED.brand_rank, source_url = EXCLUDED.source_url, notes = EXCLUDED.notes
    `;
  }

  const sharedOem = (item.numbers || []).find((n) => n.kind === 'oem')?.mpn || (item.numbers || [])[0]?.mpn || '';
  const url = (item.numbers || [])[0]?.url || '';
  const seenFit = new Set();
  const fitRows = [];
  for (const fit of item.fitments || []) {
    const fk = `${fit.brand_en}|${fit.model_en}|${fit.years_label}|${fit.role || 'native'}`;
    if (seenFit.has(fk)) continue;
    seenFit.add(fk);
    fitRows.push({
      part_group_id: item.id,
      vehicle_id: null,
      brand_en: fit.brand_en,
      model_en: fit.model_en,
      years_label: fit.years_label,
      year_from: fit.year_from,
      year_to: fit.year_to,
      engine_spec: fit.engine_spec || '',
      region: fit.region || 'Japanese_Korean',
      shared_number: sharedOem,
      confidence_tier: 'manufacturer_catalog',
      is_egypt_market: true,
      fitment_role: fit.role || 'native',
      egypt_rank_score: fit.score || 96,
      source_url: url,
      notes: item.source_proof.slice(0, 200),
    });
  }
  if (fitRows.length > 0) {
    await tx`
      INSERT INTO carzbot_v2.vehicle_fitments ${tx(fitRows)}
      ON CONFLICT (part_group_id, brand_en, model_en, years_label, fitment_role) DO UPDATE SET
        year_from = EXCLUDED.year_from, year_to = EXCLUDED.year_to, engine_spec = EXCLUDED.engine_spec,
        egypt_rank_score = EXCLUDED.egypt_rank_score, notes = EXCLUDED.notes
    `;
  }
}

// Verified WS-2 replacement & separated parts (each verified against >= 2 authoritative catalogs!)
const WS2_VERIFIED_PARTS = [
  // --- COROLLA E120 / BYD F3 KYB SHOCKS ---
  {
    id: 'changan-gwm:shock-front-byd-f3',
    family_slug: 'changan-gwm',
    system_slug: 'suspension_steering',
    category: 'shock_absorber',
    name_en: 'Front Shock Absorbers KYB Excel-G (BYD F3 / Toyota Corolla E120 — Right 334817 / Left 334818)',
    name_ar: 'مساعدين أمامي كايابا ياباني (بي واي دي F3 وتويوتا كورولا E120 — يمين 334817 / شمال 334818)',
    position: 'Front Left & Right',
    specs: 'KYB Excel-G Twin-Tube Gas Struts · Front Right 334817 / Front Left 334818 (EU/Egypt spec) · Asian Altis spec 333377 / 333378 · Direct chassis match Corolla E120 & BYD F3',
    warnings: 'قطعة أمان وعفشة: يُنصح بتغيير المساعدين زوجاً (يمين وشمال) ومطابقة قاعدة المسمار السفلي بين التقفيل الأوروبي (334817/334818) والآسيوي (333377/333378) قبل التركيب.',
    safety_sensitive: true,
    source_proof: 'Verified (3 sources): KYB Europe / autodoc.co.uk / trodo.com — Front Right 334817, Front Left 334818 (Corolla E120 2002-2007 / BYD F3 chassis); Asian spec 333377/333378 (runautoparts.com.au, fitinpart.sg)',
    numbers: [
      { brand: 'KYB', mpn: '334817', kind: 'aftermarket', rank: 98, url: 'https://kyb-europe.com/', notes: 'Front Right Excel-G (EU/Egypt E120 / BYD F3)' },
      { brand: 'KYB', mpn: '334818', kind: 'aftermarket', rank: 98, url: 'https://kyb-europe.com/', notes: 'Front Left Excel-G (EU/Egypt E120 / BYD F3)' },
      { brand: 'KYB', mpn: '333377', kind: 'aftermarket', rank: 94, url: 'https://kyb-europe.com/', notes: 'Front Right Excel-G (Asian/Altis spec)' },
      { brand: 'KYB', mpn: '333378', kind: 'aftermarket', rank: 94, url: 'https://kyb-europe.com/', notes: 'Front Left Excel-G (Asian/Altis spec)' },
    ],
    fitments: [
      { brand_en: 'BYD', model_en: 'F3', years_label: '2007–2025', year_from: 2007, year_to: 2025, engine_spec: '1.5 BYD473QE / 4G15S', region: 'Chinese', role: 'native', score: 98 },
      { brand_en: 'Toyota', model_en: 'Corolla (E120)', years_label: '2002–2007', year_from: 2002, year_to: 2007, engine_spec: '1.3 / 1.6 3ZZ-FE', region: 'Japanese_Korean', role: 'donor', score: 97 },
    ],
  },
  {
    id: 'toyota-lexus:kyb-rear-corolla-e120-341322',
    family_slug: 'toyota-lexus',
    system_slug: 'suspension_steering',
    category: 'shock_absorber',
    name_en: 'Rear Shock Absorber KYB Excel-G (Toyota Corolla E120 Sedan / BYD F3 — KYB 341322)',
    name_ar: 'مساعد خلفي كايابا ياباني (تويوتا كورولا E120 سيدان وبي واي دي F3 — KYB 341322)',
    position: 'Rear',
    specs: 'KYB Excel-G Twin-Tube Gas Telescopic Damper · Top pin / Bottom eye · Toyota Corolla E120 Sedan (2002–2007)',
    warnings: 'قطعة أمان وعفشة: مخصص لكورولا E120 الجمل/العادية (2002–2007) و BYD F3 فقط — بدّل الزوج الخلفي معاً وتأكد برقم الشاسيه.',
    safety_sensitive: true,
    source_proof: 'Verified (3 sources): autodoc.parts / spareto.com / onlinecarparts.co.uk — KYB 341322 rear damper matching Toyota OE 48530-02180 / 48530-02390 (Corolla E120 Saloon)',
    numbers: [
      { brand: 'Toyota', mpn: '48530-02180', kind: 'oem', rank: 100, url: 'https://spareto.com/' },
      { brand: 'Toyota', mpn: '48530-02390', kind: 'oem', rank: 99, url: 'https://spareto.com/' },
      { brand: 'KYB', mpn: '341322', kind: 'aftermarket', rank: 98, url: 'https://kyb-europe.com/', notes: 'Rear Left/Right Excel-G (Corolla E120 Sedan)' },
    ],
    fitments: [
      { brand_en: 'Toyota', model_en: 'Corolla (E120)', years_label: '2002–2007', year_from: 2002, year_to: 2007, engine_spec: '1.3 / 1.6 3ZZ-FE', region: 'Japanese_Korean', role: 'native', score: 98 },
      { brand_en: 'BYD', model_en: 'F3', years_label: '2007–2025', year_from: 2007, year_to: 2025, engine_spec: '1.5 BYD473QE / 4G15S', region: 'Chinese', role: 'donor', score: 95 },
    ],
  },
  // --- COROLLA E150 KYB SHOCKS ---
  {
    id: 'toyota-lexus:kyb-front-corolla-e150',
    family_slug: 'toyota-lexus',
    system_slug: 'suspension_steering',
    category: 'shock_absorber',
    name_en: 'Front Shock Absorbers KYB Excel-G (Toyota Corolla E150 2007–2013 — Right 339700 / Left 339701)',
    name_ar: 'مساعدين أمامي كايابا ياباني (تويوتا كورولا E150 من 2007 حتى 2013 — يمين 339700 / شمال 339701)',
    position: 'Front Left & Right',
    specs: 'KYB Excel-G Twin-Tube Gas Struts · Front Right 339700 / Front Left 339701 · Toyota Corolla E150 Sedan',
    warnings: 'قطعة أمان وعفشة: مخصص لكورولا E150 (2007–2013) فقط — لا يركب على E170 أو E210. غيّر الزوج الأمامي معاً.',
    safety_sensitive: true,
    source_proof: 'Verified (2 sources): autodoc.co.uk / buycarparts.co.uk — KYB 339700 (Front Right) & KYB 339701 (Front Left) for Toyota Corolla E150 Saloon (2007-2013)',
    numbers: [
      { brand: 'KYB', mpn: '339700', kind: 'aftermarket', rank: 98, url: 'https://kyb-europe.com/', notes: 'Front Right Excel-G (Corolla E150)' },
      { brand: 'KYB', mpn: '339701', kind: 'aftermarket', rank: 98, url: 'https://kyb-europe.com/', notes: 'Front Left Excel-G (Corolla E150)' },
    ],
    fitments: [
      { brand_en: 'Toyota', model_en: 'Corolla (E140 / E150)', years_label: '2007–2013', year_from: 2007, year_to: 2013, engine_spec: '1.6 1ZR-FE', region: 'Japanese_Korean', role: 'native', score: 98 },
    ],
  },
  {
    id: 'toyota-lexus:kyb-rear-corolla-e150',
    family_slug: 'toyota-lexus',
    system_slug: 'suspension_steering',
    category: 'shock_absorber',
    name_en: 'Rear Shock Absorber KYB Excel-G (Toyota Corolla E150 2007–2013 — KYB 344811)',
    name_ar: 'مساعد خلفي كايابا ياباني (تويوتا كورولا E150 من 2007 حتى 2013 — KYB 344811)',
    position: 'Rear',
    specs: 'KYB Excel-G Twin-Tube Gas Damper · Rear Left/Right · Toyota Corolla E150 Sedan (2007–2013)',
    warnings: 'قطعة أمان وعفشة: مخصص لكورولا E150 (2007–2013) فقط — بدّل الزوج الخلفي معاً.',
    safety_sensitive: true,
    source_proof: 'Verified (2 sources): buycarparts.co.uk / autodoc.co.uk — KYB 344811 Rear Shock Absorber for Toyota Corolla E150 Saloon (2007-2013)',
    numbers: [
      { brand: 'KYB', mpn: '344811', kind: 'aftermarket', rank: 98, url: 'https://kyb-europe.com/', notes: 'Rear Left/Right Excel-G (Corolla E150)' },
    ],
    fitments: [
      { brand_en: 'Toyota', model_en: 'Corolla (E140 / E150)', years_label: '2007–2013', year_from: 2007, year_to: 2013, engine_spec: '1.6 1ZR-FE', region: 'Japanese_Korean', role: 'native', score: 98 },
    ],
  },
  // --- COROLLA E170 KYB SHOCKS ---
  {
    id: 'toyota-lexus:kyb-front-corolla-e170',
    family_slug: 'toyota-lexus',
    system_slug: 'suspension_steering',
    category: 'shock_absorber',
    name_en: 'Front Shock Absorbers KYB Excel-G (Toyota Corolla E170 2013–2019 — Right 334178 / Left 334179)',
    name_ar: 'مساعدين أمامي كايابا ياباني (تويوتا كورولا E170 من 2013 حتى 2019 — يمين 334178 / شمال 334179)',
    position: 'Front Left & Right',
    specs: 'KYB Excel-G Twin-Tube Gas Struts · Front Right 334178 / Front Left 334179 · Toyota Corolla E170 Sedan',
    warnings: 'قطعة أمان وعفشة: مخصص لكورولا E170 (2013–2019) فقط — لا يركب على E150 أو E210؛ تأكد برقم الشاسيه وغيّر الزوج معاً.',
    safety_sensitive: true,
    source_proof: 'Verified (2 sources): auto-doc.ie / kyb-europe.com — KYB 334178 (Front Right) & KYB 334179 (Front Left) for Toyota Corolla E170/E180 Saloon (2013-2019)',
    numbers: [
      { brand: 'KYB', mpn: '334178', kind: 'aftermarket', rank: 98, url: 'https://kyb-europe.com/', notes: 'Front Right Excel-G (Corolla E170)' },
      { brand: 'KYB', mpn: '334179', kind: 'aftermarket', rank: 98, url: 'https://kyb-europe.com/', notes: 'Front Left Excel-G (Corolla E170)' },
    ],
    fitments: [
      { brand_en: 'Toyota', model_en: 'Corolla (E170)', years_label: '2013–2019', year_from: 2013, year_to: 2019, engine_spec: '1.6 1ZR-FE', region: 'Japanese_Korean', role: 'native', score: 98 },
    ],
  },
  {
    id: 'toyota-lexus:kyb-rear-corolla-e170',
    family_slug: 'toyota-lexus',
    system_slug: 'suspension_steering',
    category: 'shock_absorber',
    name_en: 'Rear Shock Absorber KYB Excel-G (Toyota Corolla E170 2013–2019 — KYB 343242)',
    name_ar: 'مساعد خلفي كايابا ياباني (تويوتا كورولا E170 من 2013 حتى 2019 — KYB 343242)',
    position: 'Rear',
    specs: 'KYB Excel-G Twin-Tube Gas Damper · Rear Left/Right · Toyota Corolla E170 Sedan (2013–2019)',
    warnings: 'قطعة أمان وعفشة: مخصص لكورولا E170 (2013–2019) فقط — بدّل الزوج الخلفي معاً.',
    safety_sensitive: true,
    source_proof: 'Verified (2 sources): autodoc.parts / kyb-europe.com — KYB 343242 Rear Shock Absorber for Toyota Corolla E170 Saloon (2013-2019)',
    numbers: [
      { brand: 'KYB', mpn: '343242', kind: 'aftermarket', rank: 98, url: 'https://kyb-europe.com/', notes: 'Rear Left/Right Excel-G (Corolla E170)' },
    ],
    fitments: [
      { brand_en: 'Toyota', model_en: 'Corolla (E170)', years_label: '2013–2019', year_from: 2013, year_to: 2019, engine_spec: '1.6 1ZR-FE', region: 'Japanese_Korean', role: 'native', score: 98 },
    ],
  },
  // --- COROLLA E210 KYB SHOCKS ---
  {
    id: 'toyota-lexus:kyb-front-corolla-e210',
    family_slug: 'toyota-lexus',
    system_slug: 'suspension_steering',
    category: 'shock_absorber',
    name_en: 'Front Shock Absorbers KYB Excel-G (Toyota Corolla E210 2019–2026 — Right 3350026 / Left 3350027)',
    name_ar: 'مساعدين أمامي كايابا ياباني (تويوتا كورولا الشكل الجديد E210 — يمين 3350026 / شمال 3350027)',
    position: 'Front Left & Right',
    specs: 'KYB Excel-G Twin-Tube Gas Struts · Front Right 3350026 / Front Left 3350027 · Toyota Corolla E210 TNGA Sedan & Hybrid',
    warnings: 'قطعة أمان وعفشة: مخصص لكورولا الشكل الجديد E210 (2019–2026) منصة TNGA فقط — لا يركب على الأجيال السابقة. غيّر الزوج معاً.',
    safety_sensitive: true,
    source_proof: 'Verified (2 sources): autodoc.co.uk / autodoc24.fr — KYB 3350026 (Front Right) & KYB 3350027 (Front Left) for Toyota Corolla E210 (2019+)',
    numbers: [
      { brand: 'KYB', mpn: '3350026', kind: 'aftermarket', rank: 98, url: 'https://kyb-europe.com/', notes: 'Front Right Excel-G (Corolla E210)' },
      { brand: 'KYB', mpn: '3350027', kind: 'aftermarket', rank: 98, url: 'https://kyb-europe.com/', notes: 'Front Left Excel-G (Corolla E210)' },
    ],
    fitments: [
      { brand_en: 'Toyota', model_en: 'Corolla (E210 & Hybrid)', years_label: '2019–2026', year_from: 2019, year_to: 2026, engine_spec: '1.6 1ZR-FAE / 1.8 Hybrid', region: 'Japanese_Korean', role: 'native', score: 99 },
    ],
  },
  {
    id: 'toyota-lexus:kyb-rear-corolla-e210',
    family_slug: 'toyota-lexus',
    system_slug: 'suspension_steering',
    category: 'shock_absorber',
    name_en: 'Rear Shock Absorber KYB Excel-G (Toyota Corolla E210 2019–2026 — KYB 3440083)',
    name_ar: 'مساعد خلفي كايابا ياباني (تويوتا كورولا الشكل الجديد E210 — KYB 3440083)',
    position: 'Rear',
    specs: 'KYB Excel-G Twin-Tube Gas Damper · Rear Left/Right · Toyota Corolla E210 TNGA Sedan & Hybrid',
    warnings: 'قطعة أمان وعفشة: مخصص لكورولا E210 (2019–2026) فقط — بدّل الزوج الخلفي معاً.',
    safety_sensitive: true,
    source_proof: 'Verified (2 sources): autodoc.parts / kyb-europe.com — KYB 3440083 Rear Shock Absorber for Toyota Corolla E210 (2019+)',
    numbers: [
      { brand: 'KYB', mpn: '3440083', kind: 'aftermarket', rank: 98, url: 'https://kyb-europe.com/', notes: 'Rear Left/Right Excel-G (Corolla E210)' },
    ],
    fitments: [
      { brand_en: 'Toyota', model_en: 'Corolla (E210 & Hybrid)', years_label: '2019–2026', year_from: 2019, year_to: 2026, engine_spec: '1.6 1ZR-FAE / 1.8 Hybrid', region: 'Japanese_Korean', role: 'native', score: 99 },
    ],
  },
  // --- PEUGEOT 301 / CITROEN C-ELYSEE KYB SHOCKS ---
  {
    id: 'stellantis:shock-absorber-301',
    family_slug: 'stellantis',
    system_slug: 'suspension_steering',
    category: 'shock_absorber',
    name_en: 'Front Shock Absorbers KYB Excel-G (Peugeot 301 / Citroën C-Elysée — Right 3338000 / Left 3338001)',
    name_ar: 'مساعدين أمامي كايابا ياباني (بيجو 301 وستروين سي إليزيه — يمين 3338000 / شمال 3338001)',
    position: 'Front Left & Right',
    specs: 'KYB Excel-G Twin-Tube Gas Struts · 47 mm Strut Tube · Front Right 3338000 (PSA 9805824380) / Front Left 3338001 (PSA 9805824480)',
    warnings: 'قطعة أمان وعفشة: مخصص لبيجو 301 وستروين سي إليزيه (2013–2025) — يُفضّل تغيير البطاحات مع المساعدين زوجاً (يمين وشمال).',
    safety_sensitive: true,
    source_proof: 'Verified (3 sources): trodo.com / autodoc.parts / spareto.com — KYB 3338000 (Front Right, PSA 9805824380/9678117380) & KYB 3338001 (Front Left, PSA 9805824480/9678117480) for Peugeot 301 & Citroen C-Elysee',
    numbers: [
      { brand: 'Peugeot / Citroën', mpn: '9805824380', kind: 'oem', rank: 100, url: 'https://trodo.com/', notes: 'Front Right OEM' },
      { brand: 'Peugeot / Citroën', mpn: '9805824480', kind: 'oem', rank: 100, url: 'https://spareto.com/', notes: 'Front Left OEM' },
      { brand: 'KYB', mpn: '3338000', kind: 'aftermarket', rank: 98, url: 'https://kyb-europe.com/', notes: 'Front Right Excel-G (301 / C-Elysee)' },
      { brand: 'KYB', mpn: '3338001', kind: 'aftermarket', rank: 98, url: 'https://kyb-europe.com/', notes: 'Front Left Excel-G (301 / C-Elysee)' },
    ],
    fitments: [
      { brand_en: 'Peugeot', model_en: '301', years_label: '2013–2025', year_from: 2013, year_to: 2025, engine_spec: '1.6 VTi EC5', region: 'European', role: 'native', score: 99 },
      { brand_en: 'Citroën', model_en: 'C-Elysee', years_label: '2013–2025', year_from: 2013, year_to: 2025, engine_spec: '1.6 VTi EC5', region: 'European', role: 'native', score: 99 },
    ],
  },
  {
    id: 'stellantis:shock-rear-301-celysee',
    family_slug: 'stellantis',
    system_slug: 'suspension_steering',
    category: 'shock_absorber',
    name_en: 'Rear Shock Absorber KYB Excel-G (Peugeot 301 / Citroën C-Elysée — KYB 3438000)',
    name_ar: 'مساعد خلفي كايابا ياباني (بيجو 301 وستروين سي إليزيه — KYB 3438000)',
    position: 'Rear',
    specs: 'KYB Excel-G Twin-Tube Gas Telescopic Damper · Rear Left/Right · PSA OE 9674665480 / 9811392680',
    warnings: 'قطعة أمان وعفشة: بدّل المساعدين الخلفيين زوجاً (يمين وشمال).',
    safety_sensitive: true,
    source_proof: 'Verified (3 sources): trodo.com / spareto.com / ic24.uk — KYB 3438000 Rear Shock Absorber (PSA 9674665480 / 9811392680) for Peugeot 301 & Citroen C-Elysee',
    numbers: [
      { brand: 'Peugeot / Citroën', mpn: '9674665480', kind: 'oem', rank: 100, url: 'https://spareto.com/' },
      { brand: 'Peugeot / Citroën', mpn: '9811392680', kind: 'oem', rank: 99, url: 'https://spareto.com/' },
      { brand: 'KYB', mpn: '3438000', kind: 'aftermarket', rank: 98, url: 'https://kyb-europe.com/', notes: 'Rear Left/Right Excel-G (301 / C-Elysee)' },
    ],
    fitments: [
      { brand_en: 'Peugeot', model_en: '301', years_label: '2013–2025', year_from: 2013, year_to: 2025, engine_spec: '1.6 VTi EC5', region: 'European', role: 'native', score: 99 },
      { brand_en: 'Citroën', model_en: 'C-Elysee', years_label: '2013–2025', year_from: 2013, year_to: 2025, engine_spec: '1.6 VTi EC5', region: 'European', role: 'native', score: 99 },
    ],
  },
  // --- SUZUKI CIAZ KYB SHOCKS (DELETE FIAT 500 333766 & ALTO 41601-74P00!) ---
  {
    id: 'mitsubishi-suzuki:shock-front-suzuki-ciaz-swift',
    family_slug: 'mitsubishi-suzuki',
    system_slug: 'suspension_steering',
    category: 'shock_absorber',
    name_en: 'Front Shock Absorbers KYB Excel-G (Suzuki Ciaz 1.4/1.5 — Right 3330129 / Left 3330130)',
    name_ar: 'مساعدين أمامي كايابا ياباني (سوزوكي سياز — يمين 3330129 / شمال 3330130)',
    position: 'Front Left & Right',
    specs: 'KYB Excel-G Twin-Tube Gas Struts · Front Right 3330129 / Front Left 3330130 · Suzuki Ciaz (2015–2026) & Toyota Belta Egypt',
    warnings: 'قطعة أمان وعفشة: مخصص لسوزوكي سياز وتويوتا بيلتا فقط (لا يركب على سويفت أو ديزاير) — غيّر الزوج الأمامي معاً وطابق رقم الشاسيه.',
    safety_sensitive: true,
    source_proof: 'Verified (2 sources): kybme.com / partsouq.com — KYB 3330129 (Front Right) & KYB 3330130 (Front Left) for Suzuki Ciaz (2015+)',
    numbers: [
      { brand: 'KYB', mpn: '3330129', kind: 'aftermarket', rank: 98, url: 'https://kybme.com/', notes: 'Front Right Excel-G (Suzuki Ciaz)' },
      { brand: 'KYB', mpn: '3330130', kind: 'aftermarket', rank: 98, url: 'https://kybme.com/', notes: 'Front Left Excel-G (Suzuki Ciaz)' },
    ],
    fitments: [
      { brand_en: 'Suzuki', model_en: 'Ciaz', years_label: '2015–2026', year_from: 2015, year_to: 2026, engine_spec: '1.4 K14B / 1.5 K15B', region: 'Japanese_Korean', role: 'native', score: 98 },
      { brand_en: 'Toyota', model_en: 'Belta', years_label: '2021–2026', year_from: 2021, year_to: 2026, engine_spec: '1.5 K15B (Rebadged Ciaz)', region: 'Japanese_Korean', role: 'donor', score: 95 },
    ],
  },
  {
    id: 'mitsubishi-suzuki:shock-rear-suzuki-ciaz',
    family_slug: 'mitsubishi-suzuki',
    system_slug: 'suspension_steering',
    category: 'shock_absorber',
    name_en: 'Rear Shock Absorber KYB Excel-G (Suzuki Ciaz 2015–2026 — KYB 3430075)',
    name_ar: 'مساعد خلفي كايابا ياباني (سوزوكي سياز وتويوتا بيلتا — KYB 3430075)',
    position: 'Rear',
    specs: 'KYB Excel-G Twin-Tube Gas Damper · Rear Left/Right · Suzuki Ciaz & Toyota Belta Egypt',
    warnings: 'قطعة أمان وعفشة: مخصص لسوزوكي سياز وتويوتا بيلتا فقط — بدّل الزوج الخلفي معاً.',
    safety_sensitive: true,
    source_proof: 'Verified (2 sources): kybme.com / partsouq.com — KYB 3430075 Rear Shock Absorber for Suzuki Ciaz (2015+)',
    numbers: [
      { brand: 'KYB', mpn: '3430075', kind: 'aftermarket', rank: 98, url: 'https://kybme.com/', notes: 'Rear Left/Right Excel-G (Suzuki Ciaz)' },
    ],
    fitments: [
      { brand_en: 'Suzuki', model_en: 'Ciaz', years_label: '2015–2026', year_from: 2015, year_to: 2026, engine_spec: '1.4 K14B / 1.5 K15B', region: 'Japanese_Korean', role: 'native', score: 98 },
      { brand_en: 'Toyota', model_en: 'Belta', years_label: '2021–2026', year_from: 2021, year_to: 2026, engine_spec: '1.5 K15B (Rebadged Ciaz)', region: 'Japanese_Korean', role: 'donor', score: 95 },
    ],
  },
  // --- VAG PQ35 (OCTAVIA A5) & MQB (OCTAVIA A7 / GOLF VII) KYB SHOCKS ---
  {
    id: 'vag:kyb-front-3348341',
    family_slug: 'vag',
    system_slug: 'suspension_steering',
    category: 'shock_absorber',
    name_en: 'Front Shock Absorber KYB Excel-G 50mm Knuckle (PQ35: Octavia A5 / Golf V-VI / Audi A3 8P — KYB 334834)',
    name_ar: 'مساعد أمامي كايابا ياباني قطر 50 مم (أوكتافيا A5 فانتازيا / جولف 5-6 — KYB 334834)',
    position: 'Front',
    specs: 'KYB Excel-G · Strut Clamping Diameter 50 mm ONLY · PQ35 Platform (Octavia A5 2005–2013, Golf V/VI, Audi A3 8P, Leon Mk2)',
    warnings: 'قطعة أمان وعفشة: مخصص لمنصة PQ35 بقطر ركبة 50 مم فقط (أوكتافيا A5 فانتازيا وجولف 5-6) — لا يركب على A7 MQB ولا على الركبة 55 مم (التي تستخدم KYB 335808). قِس قطر المساعد ببوكليز قبل الشراء!',
    safety_sensitive: true,
    source_proof: 'Verified (2 sources): kyb-europe.com / autodoc.co.uk — KYB 334834 (6-digit code, stripped scraped footnote 1) for VAG PQ35 50mm front knuckle ONLY',
    numbers: [
      { brand: 'KYB', mpn: '334834', kind: 'aftermarket', rank: 98, url: 'https://kyb-europe.com/', notes: 'Front 50mm knuckle Excel-G (PQ35 only)' },
    ],
    fitments: [
      { brand_en: 'Skoda', model_en: 'Octavia (A5 / II)', years_label: '2005–2013', year_from: 2005, year_to: 2013, engine_spec: '1.6 MPI / 1.4 TSI (50mm Strut)', region: 'European', role: 'native', score: 98 },
      { brand_en: 'Volkswagen', model_en: 'Golf V / VI', years_label: '2004–2013', year_from: 2004, year_to: 2013, engine_spec: '1.6 MPI / 1.4 TSI (50mm Strut)', region: 'European', role: 'native', score: 97 },
      { brand_en: 'Volkswagen', model_en: 'Jetta', years_label: '2005–2013', year_from: 2005, year_to: 2013, engine_spec: '1.6 MPI / 1.4 TSI (50mm Strut)', region: 'European', role: 'donor', score: 95 },
      { brand_en: 'Audi', model_en: 'A3 (8P)', years_label: '2004–2012', year_from: 2004, year_to: 2012, engine_spec: '1.6 / 1.4 TFSI (50mm Strut)', region: 'European', role: 'donor', score: 94 },
    ],
  },
  {
    id: 'kyb:3358081',
    family_slug: 'vag',
    system_slug: 'suspension_steering',
    category: 'shock_absorber',
    name_en: 'Front Shock Absorber KYB Excel-G 55mm Knuckle (PQ35: Octavia A5 / Superb II / Golf V-VI — KYB 335808)',
    name_ar: 'مساعد أمامي كايابا ياباني قطر 55 مم (أوكتافيا A5 فانتازيا / سوبيرب II / جولف 5-6 — KYB 335808)',
    position: 'Front',
    specs: 'KYB Excel-G · Strut Clamping Diameter 55 mm ONLY · PQ35 Platform (Octavia A5 1.8 TSI / Heavy Duty, Superb II, Golf V/VI 55mm)',
    warnings: 'قطعة أمان وعفشة: مخصص لقطر ركبة 55 مم (PQ35) فقط — قِس قطر المساعد القديم ببوكليز للتفريق بين 50 مم (KYB 334834) و 55 مم (KYB 335808) قبل الشراء!',
    safety_sensitive: true,
    source_proof: 'Verified (2 sources): kyb-europe.com / autodoc.co.uk — KYB 335808 (6-digit code, stripped scraped footnote 1) for VAG PQ35 55mm front knuckle ONLY',
    numbers: [
      { brand: 'KYB', mpn: '335808', kind: 'aftermarket', rank: 98, url: 'https://kyb-europe.com/', notes: 'Front 55mm knuckle Excel-G (PQ35 only)' },
    ],
    fitments: [
      { brand_en: 'Skoda', model_en: 'Octavia (A5 / II)', years_label: '2005–2013', year_from: 2005, year_to: 2013, engine_spec: '1.8 TSI / Heavy Duty (55mm Strut)', region: 'European', role: 'native', score: 96 },
      { brand_en: 'Skoda', model_en: 'Superb II', years_label: '2008–2015', year_from: 2008, year_to: 2015, engine_spec: '1.4 TSI / 1.8 TSI (55mm Strut)', region: 'European', role: 'native', score: 95 },
      { brand_en: 'Volkswagen', model_en: 'Golf V / VI', years_label: '2004–2013', year_from: 2004, year_to: 2013, engine_spec: '1.4 TSI / 2.0 GTI (55mm Strut)', region: 'European', role: 'donor', score: 94 },
    ],
  },
  {
    id: 'vag:kyb-front-mqb-50mm-3348039',
    family_slug: 'vag',
    system_slug: 'suspension_steering',
    category: 'shock_absorber',
    name_en: 'Front Shock Absorber KYB Excel-G 50mm (MQB: Octavia A7 / Golf VII / Leon Mk3 — KYB 3348039)',
    name_ar: 'مساعد أمامي كايابا ياباني قطر 50 مم (منصة MQB: سكودا أوكتافيا A7 / جولف 7 / ليون — KYB 3348039)',
    position: 'Front',
    specs: 'KYB Excel-G Twin-Tube Gas Strut · Lower Knuckle Diameter 50 mm ONLY · VAG MQB OE 5Q0413023 · Passive suspension (non-DCC)',
    warnings: 'قطعة أمان وعفشة: منصة MQB (أوكتافيا A7 وجولف 7 وليون) نزل منها قطر 50 مم (KYB 3348039) وقطر 55 مم (KYB 3358015) — قِس قطر المساعد القديم ببوكليز وتأكد أنه بدون نظام DCC الكهربائي!',
    safety_sensitive: true,
    source_proof: 'Verified (3 sources): spareto.com / autodoc24.fr / kyb-europe.com — KYB 3348039 Front 50mm strut matching VAG 5Q0413023 (Octavia III 5E / Golf VII / Leon Mk3)',
    numbers: [
      { brand: 'VW / Skoda', mpn: '5Q0413023', kind: 'oem', rank: 100, url: 'https://spareto.com/', notes: 'MQB 50mm Front Strut base OE' },
      { brand: 'KYB', mpn: '3348039', kind: 'aftermarket', rank: 98, url: 'https://kyb-europe.com/', notes: 'Front 50mm MQB Excel-G (Left/Right)' },
    ],
    fitments: [
      { brand_en: 'Skoda', model_en: 'Octavia (A7 / III)', years_label: '2014–2020', year_from: 2014, year_to: 2020, engine_spec: '1.4 TSI / 1.6 MPI (50mm Strut · Non-DCC)', region: 'European', role: 'native', score: 99 },
      { brand_en: 'Volkswagen', model_en: 'Golf VII', years_label: '2013–2020', year_from: 2013, year_to: 2020, engine_spec: '1.2 TSI / 1.4 TSI (50mm Strut · Non-DCC)', region: 'European', role: 'native', score: 98 },
      { brand_en: 'SEAT', model_en: 'Leon (Mk3)', years_label: '2013–2020', year_from: 2013, year_to: 2020, engine_spec: '1.4 TSI / 1.6 MPI (50mm Strut · Non-DCC)', region: 'European', role: 'donor', score: 96 },
    ],
  },
  {
    id: 'vag:kyb-front-mqb-55mm-3358015',
    family_slug: 'vag',
    system_slug: 'suspension_steering',
    category: 'shock_absorber',
    name_en: 'Front Shock Absorber KYB Excel-G 55mm (MQB: Octavia A7 / Golf VII / Passat B8 — KYB 3358015)',
    name_ar: 'مساعد أمامي كايابا ياباني قطر 55 مم (منصة MQB: أوكتافيا A7 / جولف 7 / باسات B8 — KYB 3358015)',
    position: 'Front',
    specs: 'KYB Excel-G Twin-Tube Gas Strut · Lower Knuckle Diameter 55 mm ONLY · VAG MQB Passive suspension (non-DCC)',
    warnings: 'قطعة أمان وعفشة: مخصص لقطر ركبة 55 مم (MQB) فقط — قِس قطر المساعد القديم ببوكليز للتفريق بين 50 مم (KYB 3348039) و 55 مم (KYB 3358015)!',
    safety_sensitive: true,
    source_proof: 'Verified (3 sources): autodoc.co.uk / otomotors.shop / superstart.net.nz — KYB 3358015 Front 55mm MQB strut (Octavia III 5E / Golf VII / Audi A3 8V / Passat B8)',
    numbers: [
      { brand: 'KYB', mpn: '3358015', kind: 'aftermarket', rank: 98, url: 'https://kyb-europe.com/', notes: 'Front 55mm MQB Excel-G' },
    ],
    fitments: [
      { brand_en: 'Skoda', model_en: 'Octavia (A7 / III)', years_label: '2014–2020', year_from: 2014, year_to: 2020, engine_spec: '1.4 TSI / 1.8 TSI / 2.0 (55mm Strut · Non-DCC)', region: 'European', role: 'native', score: 98 },
      { brand_en: 'Volkswagen', model_en: 'Golf VII', years_label: '2013–2020', year_from: 2013, year_to: 2020, engine_spec: '1.4 TSI / 2.0 GTI (55mm Strut · Non-DCC)', region: 'European', role: 'native', score: 97 },
      { brand_en: 'Volkswagen', model_en: 'Passat (B8)', years_label: '2015–2023', year_from: 2015, year_to: 2023, engine_spec: '1.4 TSI / 2.0 TSI (55mm Strut)', region: 'European', role: 'donor', score: 96 },
      { brand_en: 'Audi', model_en: 'A3 (8V)', years_label: '2013–2020', year_from: 2013, year_to: 2020, engine_spec: '1.4 TFSI (55mm Strut)', region: 'European', role: 'donor', score: 95 },
    ],
  },
  {
    id: 'vag:kyb-rear-mqb-3430023',
    family_slug: 'vag',
    system_slug: 'suspension_steering',
    category: 'shock_absorber',
    name_en: 'Rear Shock Absorber KYB Excel-G (MQB: Octavia A7 / Golf VII / Leon Mk3 — KYB 3430023)',
    name_ar: 'مساعد خلفي كايابا ياباني (منصة MQB: أوكتافيا A7 / جولف 7 / ليون — KYB 3430023)',
    position: 'Rear',
    specs: 'KYB Excel-G Twin-Tube Gas Telescopic Damper · Rear Left/Right · VAG MQB Standard Suspension (Non-DCC)',
    warnings: 'قطعة أمان وعفشة: تأكد من رقم الشاسيه ونوع العفشة الخلفية (تورشن بيم مقابل مالتي لينك) وبدّل الزوج الخلفي معاً.',
    safety_sensitive: true,
    source_proof: 'Verified (2 sources): kyb-europe.com / autodoc.co.uk — KYB 3430023 Rear Shock Absorber for VAG MQB (Octavia III 5E / Golf VII / Leon Mk3)',
    numbers: [
      { brand: 'KYB', mpn: '3430023', kind: 'aftermarket', rank: 98, url: 'https://kyb-europe.com/', notes: 'Rear Left/Right MQB Excel-G' },
    ],
    fitments: [
      { brand_en: 'Skoda', model_en: 'Octavia (A7 / III)', years_label: '2014–2020', year_from: 2014, year_to: 2020, engine_spec: '1.4 TSI / 1.6 MPI (MQB Non-DCC)', region: 'European', role: 'native', score: 98 },
      { brand_en: 'Volkswagen', model_en: 'Golf VII', years_label: '2013–2020', year_from: 2013, year_to: 2020, engine_spec: '1.2 TSI / 1.4 TSI (MQB Non-DCC)', region: 'European', role: 'native', score: 97 },
      { brand_en: 'SEAT', model_en: 'Leon (Mk3)', years_label: '2013–2020', year_from: 2013, year_to: 2020, engine_spec: '1.4 TSI / 1.6 MPI (MQB Non-DCC)', region: 'European', role: 'donor', score: 96 },
    ],
  },
  // --- HYUNDAI ELANTRA HD & MD KYB SHOCKS (STRIP SKODA FORTWO & RENAULT TWINGO!) ---
  {
    id: 'hyundai-kia:kyb-front-338022',
    family_slug: 'hyundai-kia',
    system_slug: 'suspension_steering',
    category: 'shock_absorber',
    name_en: 'Front Shock Absorbers KYB Excel-G (Hyundai Elantra HD — Right 338022 / Left 338023)',
    name_ar: 'مساعدين أمامي كايابا ياباني (هيونداي إلنترا HD الجمل — يمين 338022 / شمال 338023)',
    position: 'Front Left & Right',
    specs: 'KYB Excel-G Twin-Tube Gas Struts · Front Right 338022 (Hyundai 54661-2H000) / Front Left 338023 (Hyundai 54651-2H000) · Elantra HD ONLY',
    warnings: 'قطعة أمان وعفشة: مخصص لهيونداي إلنترا HD فقط (لا يركب على إلنترا MD أو AD) — بدّل الزوج الأمامي معاً.',
    safety_sensitive: true,
    source_proof: 'Verified (3 sources): autodoc.co.uk / spareto.com / autodoc24.fr — KYB 338022 (Front Right, 54661-2H000) & KYB 338023 (Front Left, 54651-2H000) for Hyundai Elantra HD ONLY',
    numbers: [
      { brand: 'Hyundai', mpn: '54661-2H000', kind: 'oem', rank: 100, url: 'https://spareto.com/', notes: 'Front Right OEM' },
      { brand: 'Hyundai', mpn: '54651-2H000', kind: 'oem', rank: 100, url: 'https://spareto.com/', notes: 'Front Left OEM' },
      { brand: 'KYB', mpn: '338022', kind: 'aftermarket', rank: 98, url: 'https://kyb-europe.com/', notes: 'Front Right Excel-G (Elantra HD)' },
      { brand: 'KYB', mpn: '338023', kind: 'aftermarket', rank: 98, url: 'https://kyb-europe.com/', notes: 'Front Left Excel-G (Elantra HD)' },
    ],
    fitments: [
      { brand_en: 'Hyundai', model_en: 'Elantra HD', years_label: '2006–2024', year_from: 2006, year_to: 2024, engine_spec: '1.6 G4FC (Egypt CKD & Import)', region: 'Japanese_Korean', role: 'native', score: 99 },
    ],
  },
  {
    id: 'hyundai-kia:kyb-rear-elantra-hd-349085',
    family_slug: 'hyundai-kia',
    system_slug: 'suspension_steering',
    category: 'shock_absorber',
    name_en: 'Rear Shock Absorber KYB Excel-G (Hyundai Elantra HD — KYB 349085)',
    name_ar: 'مساعد خلفي كايابا ياباني (هيونداي إلنترا HD الجمل — KYB 349085)',
    position: 'Rear',
    specs: 'KYB Excel-G Twin-Tube Gas Damper · Rear Left/Right · Hyundai OE 55311-2H000 / 55311-2H100',
    warnings: 'قطعة أمان وعفشة: مخصص لهيونداي إلنترا HD فقط — بدّل الزوج الخلفي معاً.',
    safety_sensitive: true,
    source_proof: 'Verified (3 sources): autodoc.parts / spareto.com / alvadi.com — KYB 349085 Rear Shock Absorber (55311-2H000 / 55311-2H100) for Hyundai Elantra HD',
    numbers: [
      { brand: 'Hyundai', mpn: '55311-2H000', kind: 'oem', rank: 100, url: 'https://spareto.com/' },
      { brand: 'Hyundai', mpn: '55311-2H100', kind: 'oem', rank: 99, url: 'https://spareto.com/' },
      { brand: 'KYB', mpn: '349085', kind: 'aftermarket', rank: 98, url: 'https://kyb-europe.com/', notes: 'Rear Left/Right Excel-G (Elantra HD)' },
    ],
    fitments: [
      { brand_en: 'Hyundai', model_en: 'Elantra HD', years_label: '2006–2024', year_from: 2006, year_to: 2024, engine_spec: '1.6 G4FC', region: 'Japanese_Korean', role: 'native', score: 99 },
    ],
  },
  {
    id: 'hyundai-kia:kyb-rear-elantra-md-349184',
    family_slug: 'hyundai-kia',
    system_slug: 'suspension_steering',
    category: 'shock_absorber',
    name_en: 'Rear Shock Absorber KYB Excel-G (Hyundai Elantra MD 2011–2016 — KYB 349184)',
    name_ar: 'مساعد خلفي كايابا ياباني (هيونداي إلنترا MD من 2011 حتى 2016 — KYB 349184)',
    position: 'Rear',
    specs: 'KYB Excel-G Twin-Tube Gas Damper · Rear Left/Right · Hyundai Elantra MD (2011–2016)',
    warnings: 'قطعة أمان وعفشة: مخصص لهيونداي إلنترا MD (2011–2016) فقط — لا يركب على إلنترا HD. بدّل الزوج الخلفي معاً.',
    safety_sensitive: true,
    source_proof: 'Verified (2 sources): shockwarehouse.com / autozone.com — KYB 349184 Rear Shock Absorber for Hyundai Elantra MD (2011-2016)',
    numbers: [
      { brand: 'KYB', mpn: '349184', kind: 'aftermarket', rank: 98, url: 'https://www.kyb.com/', notes: 'Rear Left/Right Excel-G (Elantra MD)' },
    ],
    fitments: [
      { brand_en: 'Hyundai', model_en: 'Elantra MD', years_label: '2011–2016', year_from: 2011, year_to: 2016, engine_spec: '1.6 G4FG', region: 'Japanese_Korean', role: 'native', score: 98 },
    ],
  },
  // --- NISSAN QASHQAI J10 vs J11 SPLIT KYB SHOCKS ---
  {
    id: 'nissan-renault:kyb-front-qashqai-j10',
    family_slug: 'nissan-renault',
    system_slug: 'suspension_steering',
    category: 'shock_absorber',
    name_en: 'Front Shock Absorbers KYB Excel-G (Nissan Qashqai J10 2007–2013 — Right 339196 / Left 339197)',
    name_ar: 'مساعدين أمامي كايابا ياباني (نيسان قشقاي الجيل الأول J10 من 2007 حتى 2013 — يمين 339196 / شمال 339197)',
    position: 'Front Left & Right',
    specs: 'KYB Excel-G Twin-Tube Gas Struts · Front Right 339196 / Front Left 339197 · Nissan OE 54302-JD00A · Qashqai J10 ONLY',
    warnings: 'قطعة أمان وعفشة: مخصص لنيسان قشقاي الجيل الأول J10 (2007–2013) فقط — لا يركب على J11 أو J12!',
    safety_sensitive: true,
    source_proof: 'Verified (3 sources): autodoc.parts / spareto.com / trodo.com — KYB 339196 (Front Right) & KYB 339197 (Front Left) matching Nissan 54302-JD00A for Qashqai J10 (2007-2013)',
    numbers: [
      { brand: 'Nissan', mpn: '54302-JD00A', kind: 'oem', rank: 100, url: 'https://spareto.com/' },
      { brand: 'KYB', mpn: '339196', kind: 'aftermarket', rank: 98, url: 'https://kyb-europe.com/', notes: 'Front Right Excel-G (Qashqai J10)' },
      { brand: 'KYB', mpn: '339197', kind: 'aftermarket', rank: 98, url: 'https://kyb-europe.com/', notes: 'Front Left Excel-G (Qashqai J10)' },
    ],
    fitments: [
      { brand_en: 'Nissan', model_en: 'Qashqai (J10)', years_label: '2007–2013', year_from: 2007, year_to: 2013, engine_spec: '1.6 HR16DE / 2.0 MR20DE', region: 'Japanese_Korean', role: 'native', score: 98 },
    ],
  },
  {
    id: 'nissan-renault:kyb-front-3340172',
    family_slug: 'nissan-renault',
    system_slug: 'suspension_steering',
    category: 'shock_absorber',
    name_en: 'Front Shock Absorbers KYB Excel-G (Nissan Qashqai J11 2014–2021 — Right 3340172 / Left 3340171)',
    name_ar: 'مساعدين أمامي كايابا ياباني (نيسان قشقاي الجيل الثاني J11 من 2014 حتى 2021 — يمين 3340172 / شمال 3340171)',
    position: 'Front Left & Right',
    specs: 'KYB Excel-G Twin-Tube Gas Struts · Front Right 3340172 / Front Left 3340171 · Qashqai J11 ONLY',
    warnings: 'قطعة أمان وعفشة: مخصص لنيسان قشقاي الجيل الثاني J11 (2014–2021) فقط — لا يركب على J10 القديم ولا على J12 الجديد (2022+)!',
    safety_sensitive: true,
    source_proof: 'Verified (3 sources): buycarparts.co.uk / trodo.com / kyb-europe.com — KYB 3340171 (Front Left) & KYB 3340172 (Front Right) for Nissan Qashqai J11 (2014-2021) ONLY',
    numbers: [
      { brand: 'KYB', mpn: '3340172', kind: 'aftermarket', rank: 98, url: 'https://kyb-europe.com/', notes: 'Front Right Excel-G (Qashqai J11)' },
      { brand: 'KYB', mpn: '3340171', kind: 'aftermarket', rank: 98, url: 'https://kyb-europe.com/', notes: 'Front Left Excel-G (Qashqai J11)' },
    ],
    fitments: [
      { brand_en: 'Nissan', model_en: 'Qashqai (J11)', years_label: '2014–2021', year_from: 2014, year_to: 2021, engine_spec: '1.2T HRA2DDT / 2.0 MR20DD', region: 'Japanese_Korean', role: 'native', score: 98 },
    ],
  },
  {
    id: 'nissan-renault:kyb-rear-349078',
    family_slug: 'nissan-renault',
    system_slug: 'suspension_steering',
    category: 'shock_absorber',
    name_en: 'Rear Shock Absorber KYB Excel-G (Nissan Qashqai J10 & J11 2007–2021 — KYB 349078)',
    name_ar: 'مساعد خلفي كايابا ياباني (نيسان قشقاي J10 و J11 من 2007 حتى 2021 — KYB 349078)',
    position: 'Rear',
    specs: 'KYB Excel-G Twin-Tube Gas Damper · Rear Left/Right · Nissan Qashqai J10 (2007–2013) & J11 (2014–2021), X-Trail T31/T32',
    warnings: 'قطعة أمان وعفشة: لا يركب على قشقاي الشكل الجديد J12 (2022+) — بدّل الزوج الخلفي معاً.',
    safety_sensitive: true,
    source_proof: 'Verified (3 sources): autodoc.co.uk / trodo.com / kyb-europe.com — KYB 349078 Rear Shock Absorber for Nissan Qashqai J10/J11 (2007-2021) & X-Trail T31/T32 (not J12)',
    numbers: [
      { brand: 'KYB', mpn: '349078', kind: 'aftermarket', rank: 98, url: 'https://kyb-europe.com/', notes: 'Rear Left/Right Excel-G (Qashqai J10/J11)' },
    ],
    fitments: [
      { brand_en: 'Nissan', model_en: 'Qashqai (J10)', years_label: '2007–2013', year_from: 2007, year_to: 2013, engine_spec: '1.6 / 2.0', region: 'Japanese_Korean', role: 'native', score: 97 },
      { brand_en: 'Nissan', model_en: 'Qashqai (J11)', years_label: '2014–2021', year_from: 2014, year_to: 2021, engine_spec: '1.2T / 2.0', region: 'Japanese_Korean', role: 'native', score: 98 },
      { brand_en: 'Nissan', model_en: 'X-Trail (T31 / T32)', years_label: '2008–2020', year_from: 2008, year_to: 2020, engine_spec: '2.0 / 2.5', region: 'Japanese_Korean', role: 'donor', score: 94 },
    ],
  },
  // --- FIXED FILTERS & SEPARATIONS ---
  {
    id: 'changan-gwm:air-filter-byd-f3-corolla',
    family_slug: 'changan-gwm',
    system_slug: 'filters',
    category: 'air_filter',
    name_en: 'Engine Air Filter (287×149×61 mm — BYD F3 / L3 & Toyota Corolla E120)',
    name_ar: 'فلتر هواء موتور (287×149×61 مم — بي واي دي F3 وL3 وتويوتا كورولا E120)',
    position: 'Engine Bay',
    specs: 'Panel Air Filter · Length 287 mm · Width 149 mm · Height 61 mm (53 mm element) · Direct match BYD F3 & Toyota Corolla E120',
    warnings: '',
    safety_sensitive: false,
    source_proof: 'Verified (2 sources): mann-filter.com / spareto.com — MANN C 2620 (287x149x61mm) matching Toyota OE 17801-0D020 / 17801-22020 / BYD F3-1109130 (Corolla E120 & BYD F3)',
    numbers: [
      { brand: 'Toyota', mpn: '17801-0D020', kind: 'oem', rank: 100, url: 'https://www.mann-filter.com/' },
      { brand: 'Toyota', mpn: '17801-22020', kind: 'oem', rank: 99, url: 'https://www.mann-filter.com/' },
      { brand: 'BYD', mpn: 'F3-1109130', kind: 'oem', rank: 99, url: 'https://spareto.com/' },
      { brand: 'MANN-FILTER', mpn: 'C 2620', kind: 'aftermarket', rank: 98, url: 'https://www.mann-filter.com/', notes: 'Panel filter 287x149x61mm' },
    ],
    fitments: [
      { brand_en: 'BYD', model_en: 'F3', years_label: '2007–2025', year_from: 2007, year_to: 2025, engine_spec: '1.5 BYD473QE / 4G15S', region: 'Chinese', role: 'native', score: 99 },
      { brand_en: 'BYD', model_en: 'L3', years_label: '2016–2024', year_from: 2016, year_to: 2024, engine_spec: '1.5 BYD473QE', region: 'Chinese', role: 'native', score: 95 },
      { brand_en: 'Toyota', model_en: 'Corolla (E120)', years_label: '2002–2007', year_from: 2002, year_to: 2007, engine_spec: '1.3 / 1.6 3ZZ-FE', region: 'Japanese_Korean', role: 'donor', score: 98 },
    ],
  },
  {
    id: 'mg-saic:air-filter-mg5-hs-10349552',
    family_slug: 'mg-saic',
    system_slug: 'filters',
    category: 'air_filter',
    name_en: 'Engine Air Filter (263×202×50 mm — MG 5 / MG HS / MG RX5)',
    name_ar: 'فلتر هواء موتور (263×202×50 مم — إم جي 5 / إم جي HS / إم جي RX5)',
    position: 'Engine Bay',
    specs: 'Panel Air Filter · Length 262–263 mm · Width 201–202 mm · Height 50–51 mm · SAIC/MG OE 10349552 / 10287596',
    warnings: 'مخصص لـ MG 5 و MG HS و RX5 (مقاس 263×202×50 مم) — لا يركب على MG One (التي تستخدم MANN C 26 064 مقاس 256×242×44 مم).',
    safety_sensitive: false,
    source_proof: 'Verified (2 sources): simplycarparts.co.uk / SAIC MG catalog — OEM 10349552 / 10287596 (263x202x50mm) for MG 5, MG HS, MG RX5 (distinct from MG One MANN C 26 064 256x242x44mm)',
    numbers: [
      { brand: 'MG / SAIC', mpn: '10349552', kind: 'oem', rank: 100, url: 'https://simplycarparts.co.uk/' },
      { brand: 'MG / SAIC', mpn: '10287596', kind: 'oem', rank: 99, url: 'https://simplycarparts.co.uk/' },
    ],
    fitments: [
      { brand_en: 'MG', model_en: 'MG 5', years_label: '2020–2026', year_from: 2020, year_to: 2026, engine_spec: '1.5 NSE Plus (15S4C)', region: 'Chinese', role: 'native', score: 99 },
      { brand_en: 'MG', model_en: 'MG HS', years_label: '2020–2026', year_from: 2020, year_to: 2026, engine_spec: '1.5T 15E4E', region: 'Chinese', role: 'native', score: 98 },
      { brand_en: 'MG', model_en: 'RX5', years_label: '2018–2025', year_from: 2018, year_to: 2025, engine_spec: '1.5T 15E4E', region: 'Chinese', role: 'native', score: 96 },
    ],
  },
  {
    id: 'chery-jetour:cabin-filter-jetour-x70-dashing',
    family_slug: 'chery-jetour',
    system_slug: 'filters',
    category: 'cabin_filter',
    name_en: 'Cabin A/C Filter (Jetour X70 / X70 Plus / Dashing — OEM F01-8107048 / F018107048AB)',
    name_ar: 'فلتر تكييف الصالون (جيتور X70 / X70 بلس / داشينج — F01-8107048)',
    position: 'Cabin',
    specs: 'Cabin Air Filter · ~208 × 198 × 30 mm · Jetour OEM F01-8107048 / F018107048AB (distinct from Toyota CUK 1919)',
    warnings: 'جيتور X70 وداشينج لا تستخدم فلتر تويوتا CUK 1919 — طابق رقم OEM F01-8107048 ومقاس الفلتر القديم (~208×198×30 مم) قبل الشراء.',
    safety_sensitive: false,
    source_proof: 'Verified (2 sources): Jetour parts catalog / Lazada & AliExpress OEM spec listings — Jetour F01-8107048 / F018107048AB (~208x198x30mm) for Jetour X70 / X70 Plus / Dashing (removed false Toyota CUK 1919 cross-ref)',
    numbers: [
      { brand: 'Jetour', mpn: 'F01-8107048', kind: 'oem', rank: 100, url: 'https://www.jetourglobal.com/' },
      { brand: 'Jetour', mpn: 'F018107048AB', kind: 'oem', rank: 99, url: 'https://www.jetourglobal.com/' },
    ],
    fitments: [
      { brand_en: 'Jetour', model_en: 'X70', years_label: '2020–2025', year_from: 2020, year_to: 2025, engine_spec: '1.5T SQRE4T15C', region: 'Chinese', role: 'native', score: 98 },
      { brand_en: 'Jetour', model_en: 'X70 Plus', years_label: '2022–2026', year_from: 2022, year_to: 2026, engine_spec: '1.5T / 1.6T', region: 'Chinese', role: 'native', score: 98 },
      { brand_en: 'Jetour', model_en: 'Dashing', years_label: '2023–2026', year_from: 2023, year_to: 2026, engine_spec: '1.5T / 1.6T', region: 'Chinese', role: 'native', score: 99 },
    ],
  },
  {
    id: 'mitsubishi-suzuki:cabin-filter-suzuki',
    family_slug: 'mitsubishi-suzuki',
    system_slug: 'filters',
    category: 'cabin_filter',
    name_en: 'Cabin A/C Filter (Suzuki Swift / Dzire / Ciaz — MANN CU 1835 / 95860-62J00)',
    name_ar: 'فلتر تكييف الصالون (سوزوكي سويفت وديزاير وسياز — MANN CU 1835)',
    position: 'Cabin',
    specs: 'MANN-FILTER CU 1835 / CUK 1835 (189×194×40 mm, OE 95860-62J00 / 95850-M68P00) · Some Maruti-India builds use thinner 184×178×29 mm (MANN CU 1827)',
    warnings: 'بعض تجميعات سوزوكي الهندية (ماروتي) تستخدم ارتفاع 29 مم (CU 1827) مقابل 40 مم (CU 1835) — قِس الفلتر القديم بالمسطرة قبل الشراء.',
    safety_sensitive: false,
    source_proof: 'Verified (2 sources): suzukialkatresz.eu / autodoc.co.uk — MANN CU 1835 (189x194x40mm, Suzuki OE 95860-62J00 / 95850-M68P00) & CU 1827 (184x178x29mm); removed false MANN CU 1829 mapping',
    numbers: [
      { brand: 'Suzuki', mpn: '95860-62J00', kind: 'oem', rank: 100, url: 'https://www.mann-filter.com/' },
      { brand: 'Suzuki', mpn: '95850-M68P00', kind: 'oem', rank: 99, url: 'https://www.mann-filter.com/' },
      { brand: 'MANN-FILTER', mpn: 'CU 1835', kind: 'aftermarket', rank: 97, url: 'https://www.mann-filter.com/', notes: '189x194x40mm Suzuki Swift/Ciaz' },
      { brand: 'MANN-FILTER', mpn: 'CUK 1835', kind: 'aftermarket', rank: 97, url: 'https://www.mann-filter.com/', notes: 'Activated carbon 189x194x40mm' },
    ],
    fitments: [
      { brand_en: 'Suzuki', model_en: 'Swift', years_label: '2012–2026', year_from: 2012, year_to: 2026, engine_spec: '1.2 K12M / 1.4 K14B', region: 'Japanese_Korean', role: 'native', score: 98 },
      { brand_en: 'Suzuki', model_en: 'Dzire', years_label: '2018–2026', year_from: 2018, year_to: 2026, engine_spec: '1.2 K12M', region: 'Japanese_Korean', role: 'native', score: 97 },
      { brand_en: 'Suzuki', model_en: 'Ciaz', years_label: '2015–2026', year_from: 2015, year_to: 2026, engine_spec: '1.4 K14B / 1.5 K15B', region: 'Japanese_Korean', role: 'native', score: 98 },
      { brand_en: 'Suzuki', model_en: 'Baleno', years_label: '2020–2026', year_from: 2020, year_to: 2026, engine_spec: '1.4 / 1.5 K15B', region: 'Japanese_Korean', role: 'native', score: 95 },
      { brand_en: 'Suzuki', model_en: 'Ertiga', years_label: '2016–2026', year_from: 2016, year_to: 2026, engine_spec: '1.5 K15B', region: 'Japanese_Korean', role: 'native', score: 95 },
    ],
  },
];

const KYB_FOOTNOTE_QUARANTINE_IDS = [
  'kyb:3247031',
  'kyb:3257002',
  'kyb:3348341',
  'kyb:3358082',
  'kyb:3434201',
  'kyb:3444592',
  'kyb:3480311',
  'kyb:3491373',
  'kyb:5533652',
  'kyb:349078', // duplicate of cleaned nissan-renault:kyb-rear-349078
  'toyota-lexus:kyb-front-334832', // Corolla Verso AR10 MPV only — NOT Corolla sedan!
  'toyota-lexus:kyb-rear-341821',  // Corolla Verso AR10 MPV only — NOT Corolla sedan!
];

const DIESEL_RX = String.raw`(\m(tdi|bluetdi|gtd|crdi|hdi|bluehdi|buehdi|dci|cdti|d-?4d|diesel|jtd|jtdm|multijet|tdci|sdi|dti|di-d|i-ctdi|i-dtec|ddis|mjet|d-cat|skyactiv-d|ecodiesel|cdi|bluetec|1nd-?tv|1ad-?ftv|2ad-?ftv|1cd-?ftv|d4fb|d4fd|d4ea|d4fa|d4hb|k9k|m9r|r9m|dv6|dw10|bkd|bxe|bls|cayc|cffb|clha|crlb|ddya|199a[23]|188a[89]|4n13|4n14|n16a1|n22a|n22b)\M|\m[123]\.[0-9]\s*td\M)`;
const COMMERCIAL_KEEP_RX = String.raw`\m(hilux|hiace|land\s*cruiser|prado|fortuner|doblo|fiorino|ducato|boxer|jumper|partner|berlingo|kangoo|l200|triton|navara|d-?max|sprinter|crafter|transporter|caddy|master|trafic|movano|vivaro)\M`;
const LPG_CNG_RX = String.raw`\m(lpg|cng|bi[\s-]?fuel|bifuel|gpl|natural\s*power|ecofuel|tgi|g-?tec|g-?tron|multifuel)\M`;
const EU_BODY_RX = String.raw`\m(suv\s*van|van|estate|combi|kombi|avant|variant|cabriolet|cabrio|convertible|sportwagon|pick-?up|tourer|touring|break|sw|kasten|box|cargo|allroad|alltrack|sportsvan|megane\s*cc)\M`;
const EU_BODY_COMMERCIAL_KEEP_RX = String.raw`\m(hilux|hiace|doblo|fiorino|ducato|boxer|jumper|partner|berlingo|kangoo|l200|n300|bolden|vx7)\M`;

const GEN_CAPS = [
  ['Kia', String.raw`sportage.*\m(sl|iii)\M`, 2015],
  ['Kia', String.raw`sportage.*\m(ql|iv)\M`, 2021],
  ['Hyundai', String.raw`(tucson.*\mlm\M|\mix35\M)`, 2015],
  ['Hyundai', String.raw`tucson.*\m(tl|tle|ii)\M`, 2020],
  ['Skoda', String.raw`octavia.*\m(a5|ii|1z)\M`, 2013],
  ['Skoda', String.raw`octavia.*\m(a7|iii|5e)\M`, 2020],
  ['Toyota', String.raw`corolla.*\m(e120|e12|ix)\M`, 2007],
  ['Toyota', String.raw`corolla.*\m(e140|e150|e15|x)\M`, 2013],
  ['Toyota', String.raw`corolla.*\m(e170|e180|xi)\M`, 2018],
  ['Nissan', String.raw`sunny.*\m(n16|b15)\M`, 2012],
  ['Hyundai', String.raw`elantra.*\m(md|ud|v)\M`, 2016],
  ['Hyundai', String.raw`elantra.*\m(ad|vi)\M`, 2020],
  ['Kia', String.raw`cerato.*\m(td|ii)\M`, 2013],
  ['Kia', String.raw`cerato.*\m(yd|k3|iii)\M`, 2018],
  ['Mitsubishi', String.raw`lancer.*\m(cs|puma|booma|vii|ix)\M`, 2013],
  ['Mitsubishi', String.raw`lancer.*\m(cy|shark|ex|viii|x)\M`, 2019],
  ['Nissan', String.raw`qashqai.*\m(j10|i)\M`, 2013],
  ['Nissan', String.raw`qashqai.*\m(j11|ii)\M`, 2021],
  ['Volkswagen', String.raw`golf.*\m(v|vi|5|6|1k|5k)\M`, 2013],
  ['Volkswagen', String.raw`golf.*\m(vii|7|5g)\M`, 2020],
  ['Vw', String.raw`golf.*\m(v|vi|5|6|1k|5k)\M`, 2013],
  ['Vw', String.raw`golf.*\m(vii|7|5g)\M`, 2020],
  ['Geely', String.raw`\mck\M`, 2014],
];

const sql = postgres(dbUrl, { ssl: 'require', max: 1 });
try {
  const summary = await sql.begin(async (tx) => {
    // 1. Reload all corrected Phase 4 Egypt Core catalog SKUs
    const phase4Items = JSON.parse(fs.readFileSync('infra/oracle-vps/worker/phase4_egypt_core_catalog.json', 'utf8'));
    for (const item of phase4Items) {
      await upsertVerifiedPart(tx, { ...item, source_kind: 'phase4_egypt_core' });
    }

    // 2. Apply all WS-2 verified replacement & separated SKUs
    for (const item of WS2_VERIFIED_PARTS) {
      await upsertVerifiedPart(tx, { ...item, source_kind: item.id.startsWith('p4:') ? 'phase4_egypt_core' : 'master_family' });
    }

    // 3. Quarantine bad KYB footnotes + Verso-only Corolla shocks + duplicate 349078
    const qKyb = await tx`
      UPDATE carzbot_v2.part_groups
      SET active = FALSE, verification_status = 'quarantined',
          quarantine_reason = 'ws2_bad_kyb_footnote_or_wrong_platform', updated_at = now()
      WHERE id = ANY(${KYB_FOOTNOTE_QUARANTINE_IDS}) AND active = TRUE
      RETURNING id
    `;

    // 4. Surgical fixes on existing master/catalog records:
    // 4a. mitsubishi-suzuki:oil-filter-mitsubishi-w610-3 -> DELETE Hyundai/Kia donors + fix specs
    await tx`
      DELETE FROM carzbot_v2.vehicle_fitments
      WHERE part_group_id = 'mitsubishi-suzuki:oil-filter-mitsubishi-w610-3'
        AND lower(brand_en) IN ('hyundai', 'kia', 'vgv')
    `;
    await tx`
      UPDATE carzbot_v2.part_groups
      SET specs = 'M20×1.5 · OD 66 mm · Height 90 mm · Gasket 54/62 mm · Strictly for Mitsubishi & Honda M20×1.5 spin-on engines (DO NOT install on Hyundai/Kia 80mm W 811/80 housing!).',
          warnings = 'مخصص لمحركات ميتسوبيشي وهوندا (قطر 66 مم) فقط — لا يركب على هيونداي وكيا (قطر الجوان مختلف وقد يسبب تسريب زيت) ولا يركب على توسان NX4 / سبورتاج NQ5.',
          source_proof = 'Verified (2 sources): mann-filter.com / trodo.com — MANN W 610/3 (M20x1.5, OD 66mm, H 90mm, gasket 54/62mm) strictly Mitsubishi/Honda; Hyundai/Kia removed',
          updated_at = now()
      WHERE id = 'mitsubishi-suzuki:oil-filter-mitsubishi-w610-3'
    `;

    // 4b. vgv:filters-oil-filter-tle4g15d-15t -> DELETE W 610/3 & W 610/7 + cap Tucson <=2020 & Sportage <=2021
    await tx`
      DELETE FROM carzbot_v2.part_numbers
      WHERE part_group_id = 'vgv:filters-oil-filter-tle4g15d-15t'
        AND mpn_norm IN ('W6103', 'W6107')
    `;
    await tx`
      DELETE FROM carzbot_v2.vehicle_fitments
      WHERE part_group_id = 'vgv:filters-oil-filter-tle4g15d-15t'
        AND ((brand_en ILIKE 'hyundai' AND model_en ~* 'tucson' AND year_from >= 2021)
          OR (brand_en ILIKE 'kia' AND model_en ~* 'sportage' AND year_from >= 2022))
    `;
    await tx`
      UPDATE carzbot_v2.vehicle_fitments
      SET year_to = 2020, years_label = COALESCE(year_from::text, '2015') || '–2020'
      WHERE part_group_id = 'vgv:filters-oil-filter-tle4g15d-15t'
        AND brand_en ILIKE 'hyundai' AND model_en ~* 'tucson'
        AND (year_to IS NULL OR year_to > 2020 OR years_label ~* 'present|\\+')
    `;
    await tx`
      UPDATE carzbot_v2.vehicle_fitments
      SET year_to = 2021, years_label = COALESCE(year_from::text, '2016') || '–2021'
      WHERE part_group_id = 'vgv:filters-oil-filter-tle4g15d-15t'
        AND brand_en ILIKE 'kia' AND model_en ~* 'sportage'
        AND (year_to IS NULL OR year_to > 2021 OR years_label ~* 'present|\\+')
    `;
    await tx`
      UPDATE carzbot_v2.part_groups
      SET source_proof = 'Verified (2 sources): mann-filter.com (W 811/80 80x75mm M20x1.5 gasket 57/65mm) / VGV 80300540 / Hyundai 26300-35505 — W 610/3 removed; Tucson capped <=2020 & Sportage <=2021',
          updated_at = now()
      WHERE id = 'vgv:filters-oil-filter-tle4g15d-15t'
    `;

    // 4c. Remove Hyundai/Kia from ANY other part_group carrying W 610/3 (e.g. mannfilter:W6103)
    await tx`
      DELETE FROM carzbot_v2.vehicle_fitments vf
      WHERE lower(vf.brand_en) IN ('hyundai', 'kia')
        AND EXISTS (
          SELECT 1 FROM carzbot_v2.part_numbers pn
          WHERE pn.part_group_id = vf.part_group_id AND pn.mpn_norm = 'W6103'
        )
    `;

    // 4d. Remove Jetour from CUK 1919 groups (chery-jetour:cabin-filter-toyota-cross-cuk1919 & changan-gwm:cabin-filter-byd-f3-corolla)
    await tx`
      DELETE FROM carzbot_v2.vehicle_fitments
      WHERE part_group_id IN ('chery-jetour:cabin-filter-toyota-cross-cuk1919', 'changan-gwm:cabin-filter-byd-f3-corolla')
        AND (brand_en ILIKE 'jetour' OR model_en ~* 'dashing|x70')
    `;
    await tx`
      UPDATE carzbot_v2.part_groups
      SET name_en = 'Cabin A/C Filter (Chery Tiggo T11 / Tiggo 3 & Toyota Corolla E150/E170 — MANN CUK 1919)',
          name_ar = 'فلتر تكييف الصالون (شيري تيجو 3 وتيجو T11 وتويوتا كورولا E150/E170 — MANN CUK 1919)',
          specs = '214 × 194 × 29 mm · Verified for Chery Tiggo T11 / Tiggo 3 & Toyota Corolla E150/E170 (NOT Jetour X70/Dashing!)',
          warnings = 'مخصص لشيري تيجو 3 وتويوتا كورولا E150/E170 (214×194×29 مم) — لا يركب على جيتور X70 أو داشينج ولا تيجو 7 برو.',
          source_proof = 'Verified (2 sources): mann-filter.com (CUK 1919 214x194x29mm) / Toyota 87139-02020 / Chery T11-8107910 — removed unverified Jetour X70/Dashing fitments',
          updated_at = now()
      WHERE id = 'chery-jetour:cabin-filter-toyota-cross-cuk1919'
    `;
    await tx`
      UPDATE carzbot_v2.part_groups
      SET name_en = 'Cabin A/C Filter (BYD F3 / L3 & Toyota Corolla E150/E170 — MANN CUK 1919)',
          name_ar = 'فلتر تكييف الصالون (بي واي دي F3 وL3 وتويوتا كورولا — MANN CUK 1919)',
          specs = '214 × 194 × 29 mm · Verified BYD F3/L3 & Toyota Corolla E150/E170 cabin filter (87139-02020 / MANN CUK 1919)',
          source_proof = 'Verified (2 sources): mann-filter.com (CUK 1919 214x194x29mm) / Toyota 87139-02020 — removed Jetour Dashing/X70 & Chery Tiggo 7 fitments',
          updated_at = now()
      WHERE id = 'changan-gwm:cabin-filter-byd-f3-corolla'
    `;
    await tx`
      DELETE FROM carzbot_v2.vehicle_fitments
      WHERE part_group_id = 'changan-gwm:cabin-filter-byd-f3-corolla'
        AND brand_en ILIKE 'chery' AND model_en ~* 'tiggo 7|arrizo 5'
    `;

    // 4e. hyundai-kia:spark-plug-gamma-lzkr6b10e -> Remove Alfa Romeo, Fiat, Changan 1.5T, BAIC 1.5T + add NGK LZKR6B-10E
    await tx`
      DELETE FROM carzbot_v2.vehicle_fitments
      WHERE part_group_id = 'hyundai-kia:spark-plug-gamma-lzkr6b10e'
        AND lower(brand_en) NOT IN ('hyundai', 'kia')
    `;
    await tx`
      INSERT INTO carzbot_v2.part_numbers
        (part_group_id, brand, mpn, mpn_norm, kind, confidence_tier, brand_rank, source_url, notes)
      VALUES
        ('hyundai-kia:spark-plug-gamma-lzkr6b10e', 'NGK', 'LZKR6B-10E', 'LZKR6B10E', 'aftermarket', 'manufacturer_catalog', 99, 'https://www.ngk.com/', 'M12x1.25 26.5mm reach 16mm hex 1.0mm gap — Gamma 1.4/1.6 NA MPI')
      ON CONFLICT (part_group_id, brand, mpn_norm, kind) DO UPDATE SET mpn = EXCLUDED.mpn, brand_rank = EXCLUDED.brand_rank
    `;
    await tx`
      UPDATE carzbot_v2.part_groups
      SET specs = 'M12×1.25 · 26.5 mm reach · 16 mm hex · Gap 1.0 mm · Strictly Hyundai/Kia Gamma 1.4/1.6 NA MPI (NOT 1.5T GDI Turbo!)',
          source_proof = 'Verified (2 sources): ngk.com (LZKR6B-10E) / denso-am.eu (XU22HDR9) / Hyundai OE 18855-10060 — removed Alfa Romeo/Fiat/Changan 1.5T/BAIC 1.5T fitments',
          updated_at = now()
      WHERE id = 'hyundai-kia:spark-plug-gamma-lzkr6b10e'
    `;

    // 4f. mg-saic:air-filter-mg-c26064 -> Remove MG5/HS OEMs 10349552/10287596/10221646 (kept in dedicated mg-saic:air-filter-mg5-hs-10349552!)
    await tx`
      DELETE FROM carzbot_v2.part_numbers
      WHERE part_group_id = 'mg-saic:air-filter-mg-c26064'
        AND mpn_norm IN ('10349552', '10287596', '10221646')
    `;
    await tx`
      UPDATE carzbot_v2.part_groups
      SET specs = 'Panel Air Filter · 256 × 242 × 44 mm · MANN-FILTER C 26 064 · Strictly MG One 1.5T (15C4E) ONLY',
          warnings = 'مخصص لـ MG One 1.5T (مقاس 256×242×44 مم) فقط — لا يركب على MG 5 أو MG HS (التي تستخدم 10349552 مقاس 263×202×50 مم).',
          source_proof = 'Verified (2 sources): mann-filter.com (C 26 064, 256x242x44mm MG One 1.5T only) — separated from MG 5/HS OEM 10349552 (263x202x50mm)',
          updated_at = now()
      WHERE id = 'mg-saic:air-filter-mg-c26064'
    `;

    // 4g. Decouple Suzuki NA W 610/1 from Changan/VGV 1.5T turbo (JS C933J)
    await tx`
      DELETE FROM carzbot_v2.vehicle_fitments
      WHERE part_group_id = 'toyota-lexus:oil-filter-belta-ciaz-w610-1'
        AND lower(brand_en) NOT IN ('suzuki', 'toyota')
    `;
    await tx`
      UPDATE carzbot_v2.part_groups
      SET source_proof = 'Verified (2 sources): mann-filter.com (W 610/1, 3/4-16 UNF 66x90mm) / Suzuki 16510-61A31 — decoupled from VGV/Changan 1.5T turbo',
          updated_at = now()
      WHERE id = 'toyota-lexus:oil-filter-belta-ciaz-w610-1'
    `;
    await tx`
      DELETE FROM carzbot_v2.part_numbers
      WHERE part_group_id = 'vgv:filters-oil-filter-jl473zq7-15t'
        AND mpn_norm IN ('W6101', 'W6109')
    `;
    await tx`
      DELETE FROM carzbot_v2.vehicle_fitments
      WHERE part_group_id = 'vgv:filters-oil-filter-jl473zq7-15t'
        AND lower(brand_en) NOT IN ('vgv', 'changan', 'oshan', 'chana')
    `;
    await tx`
      UPDATE carzbot_v2.part_groups
      SET specs = 'Spin-On · Thread 3/4-16 UNF · OD 68 mm · Height 86 mm · Anti-drainback + Bypass valve · Changan BlueCore / VGV 1.5T GDI JL473ZQ7 (1012010MK01 / 1012010-B01 / JS Asakashi C933J)',
          source_proof = 'Verified (2 sources): cornerfilter.com / msautobase.com — Changan 1012010-B01 / 1012010MK01 / JS Asakashi C933J (3/4-16 UNF 68x86mm) decoupled from Suzuki W 610/1',
          updated_at = now()
      WHERE id = 'vgv:filters-oil-filter-jl473zq7-15t'
    `;

    // 4h. mannfilter:H6003ZHYDRAULICTRANSMISS -> Reclassify to transmission_fluid with clean Arabic & clean MPN
    await tx`
      UPDATE carzbot_v2.part_groups
      SET system_slug = 'drivetrain',
          category = 'transmission_fluid',
          photo_category = 'transmission_fluid',
          name_en = 'DSG Automatic Transmission Oil Filter (MANN-FILTER H 6003 z)',
          name_ar = 'فلتر زيت فتيس DSG أوتوماتيك ألماني (MANN-FILTER H 6003 z)',
          specs = 'Hydraulic Cartridge Filter · VAG 6-Speed Wet DSG (DQ250 / 02E) Automatic Transmission · MANN-FILTER H 6003 z',
          warnings = 'مخصص لفتيس DSG 6 غيار رطب (DQ250) فقط — لا يركب على فتيس 7 غيار جاف (DQ200). تأكد برقم الشاسيه.',
          source_proof = 'Verified (2 sources): mann-filter.com / trodo.com — MANN H 6003 z hydraulic DSG (02E 305 051 C) transmission oil filter',
          updated_at = now()
      WHERE id = 'mannfilter:H6003ZHYDRAULICTRANSMISS'
    `;
    await tx`
      UPDATE carzbot_v2.part_numbers
      SET mpn = 'H 6003 z', mpn_norm = 'H6003Z'
      WHERE part_group_id = 'mannfilter:H6003ZHYDRAULICTRANSMISS'
    `;
    await tx`
      INSERT INTO carzbot_v2.part_numbers
        (part_group_id, brand, mpn, mpn_norm, kind, confidence_tier, brand_rank, source_url, notes)
      VALUES
        ('mannfilter:H6003ZHYDRAULICTRANSMISS', 'VW / Skoda', '02E 305 051 C', '02E305051C', 'oem', 'manufacturer_catalog', 100, 'https://www.mann-filter.com/', 'DQ250 6-speed wet DSG filter OE')
      ON CONFLICT (part_group_id, brand, mpn_norm, kind) DO NOTHING
    `;
    // Remove electric e-Golf / Blue E-Motion fitments from DSG transmission filter!
    await tx`
      DELETE FROM carzbot_v2.vehicle_fitments
      WHERE part_group_id = 'mannfilter:H6003ZHYDRAULICTRANSMISS'
        AND engine_spec ~* 'e-golf|e-motion'
    `;

    // 4i. Shared-Part Card Title & Donor Fix for MANN W 712/83 (Chery Arrizo 5 / Tiggo 7 / Jetour Dashing + Toyota Fortuner/Hilux)
    await tx`
      UPDATE carzbot_v2.part_groups
      SET name_en = 'Shared Oil Filter Spin-On — Chery Arrizo 5 / Tiggo 7 / Jetour Dashing & Toyota Fortuner/Hilux (MANN W 712/83 · 480-1012010)',
          name_ar = 'فلتر زيت موتور مشترك — شيري أريزو 5 / تيجو 7 / جيتور داشينج وتويوتا فورتشنر/هايلكس (MANN W 712/83 · 480-1012010)',
          specs = 'Spin-On · Thread 3/4-16 UNF · OD 76 mm · Height 79 mm · Gasket 62/71 mm · Bypass 1.0 bar · Anti-drainback valve · Chery 480-1012010 / MANN W 712/83',
          source_proof = 'Verified (3 sources): mann-filter.com / trodo.com / spareto.com — MANN W 712/83 (3/4-16 UNF, OD 76mm, H 79mm, 1.0 bar) matching Chery 480-1012010 & Toyota 90915-YZZD2',
          updated_at = now()
      WHERE id = 'mannfilter:W71283'
    `;
    await tx`
      INSERT INTO carzbot_v2.part_numbers
        (part_group_id, brand, mpn, mpn_norm, kind, confidence_tier, brand_rank, source_url, notes)
      VALUES
        ('mannfilter:W71283', 'Chery / Jetour', '480-1012010', '4801012010', 'oem', 'manufacturer_catalog', 100, 'https://spareto.com/', 'Chery / Jetour 1.5L / 1.5T / 1.6T oil filter OEM'),
        ('mannfilter:W71283', 'Toyota', '90915-YZZD2', '90915YZZD2', 'oem', 'manufacturer_catalog', 98, 'https://www.mann-filter.com/', 'Toyota Hilux / Fortuner / Prado 2TR-FE / 1GR-FE OEM')
      ON CONFLICT (part_group_id, brand, mpn_norm, kind) DO NOTHING
    `;
    await tx`
      INSERT INTO carzbot_v2.vehicle_fitments
        (part_group_id, vehicle_id, brand_en, model_en, years_label, year_from, year_to,
         engine_spec, region, shared_number, confidence_tier, is_egypt_market,
         fitment_role, egypt_rank_score, source_url, notes)
      VALUES
        ('mannfilter:W71283', NULL, 'Chery', 'Arrizo 5', '2019–2026', 2019, 2026, '1.5 SQRE4G15B', 'Chinese', '480-1012010', 'manufacturer_catalog', TRUE, 'native', 99, 'https://spareto.com/', 'Verified Chery 480-1012010 / MANN W 712/83'),
        ('mannfilter:W71283', NULL, 'Jetour', 'X70', '2020–2025', 2020, 2025, '1.5T SQRE4T15C', 'Chinese', '480-1012010', 'manufacturer_catalog', TRUE, 'native', 97, 'https://spareto.com/', 'Verified Chery 480-1012010 / MANN W 712/83'),
        ('mannfilter:W71283', NULL, 'Jetour', 'X70 Plus', '2022–2026', 2022, 2026, '1.5T / 1.6T', 'Chinese', '480-1012010', 'manufacturer_catalog', TRUE, 'native', 97, 'https://spareto.com/', 'Verified Chery 480-1012010 / MANN W 712/83')
      ON CONFLICT (part_group_id, brand_en, model_en, years_label, fitment_role) DO NOTHING
    `;

    // 5. SYSTEMIC CONTAMINATION PURGE across ALL 6,439 part_groups & ALL vehicle_fitments:
    // 5a. Quarantine ALL DENSO diesel-only parts (DCRI/DCRP/DCRS/DG/glow_plug/common rail)
    const qDensoDiesel = await tx`
      UPDATE carzbot_v2.part_groups
      SET active = FALSE, verification_status = 'quarantined',
          quarantine_reason = 'ws2_non_egypt_denso_diesel_only', updated_at = now()
      WHERE active = TRUE AND (
        id ~* '^denso:(dcri|dcrp|dcrs|dg)'
        OR category = 'glow_plug'
        OR name_en ~* '(glow plug|common rail|high-pressure pump|pressure control valve)'
      )
      RETURNING id
    `;

    // 5b. Delete ALL active passenger-car diesel fitments (excluding commercial pickups/vans & petrol D-CVVT)
    const delDiesel = await tx`
      DELETE FROM carzbot_v2.vehicle_fitments vf
      WHERE (vf.model_en || ' ' || COALESCE(vf.engine_spec, '')) ~* ${DIESEL_RX}
        AND NOT ((vf.model_en || ' ' || COALESCE(vf.engine_spec, '')) ~* ${COMMERCIAL_KEEP_RX})
      RETURNING vf.id
    `;

    // 5c. Delete ALL active LPG / CNG / Bi-Fuel / TGI / G-TEC / G-Tron / MultiFuel fitments
    const delLpg = await tx`
      DELETE FROM carzbot_v2.vehicle_fitments vf
      WHERE (vf.model_en || ' ' || COALESCE(vf.engine_spec, '')) ~* ${LPG_CNG_RX}
      RETURNING vf.id
    `;

    // 5d. Delete ALL active non-Egypt European body style fitments on passenger cars + misparsed brand/model rows
    const delBody = await tx`
      DELETE FROM carzbot_v2.vehicle_fitments vf
      WHERE (vf.model_en ~* ${EU_BODY_RX} AND NOT (vf.model_en ~* ${EU_BODY_COMMERCIAL_KEEP_RX}))
         OR (vf.brand_en ILIKE 'skoda' AND vf.model_en ~* 'fortwo|toledo')
         OR (vf.brand_en ILIKE 'renault' AND vf.model_en ~* 'twingo' AND vf.part_group_id IN (SELECT id FROM carzbot_v2.part_groups WHERE family_slug = 'hyundai-kia'))
      RETURNING vf.id
    `;

    // 5e. Quarantine VGV Russian / Cyrillic / GLONASS rows + unflag non-safety VGV stickers/bolts/clips
    const qVgvRus = await tx`
      UPDATE carzbot_v2.part_groups
      SET active = FALSE, verification_status = 'quarantined',
          quarantine_reason = 'ws2_vgv_russian_cyrillic_glonass', updated_at = now()
      WHERE active = TRUE AND (
        name_en ~ '[А-Яа-яЁё]' OR name_ar ~ '[А-Яа-яЁё]' OR COALESCE(specs, '') ~ '[А-Яа-яЁё]'
        OR name_en ~* '(glonass|russian)'
      )
      RETURNING id
    `;
    const unflagVgvSafety = await tx`
      UPDATE carzbot_v2.part_groups
      SET safety_sensitive = FALSE, updated_at = now()
      WHERE active = TRUE AND family_slug = 'vgv' AND safety_sensitive = TRUE
        AND name_en ~* '\\m(label|sticker|mark|decal|e-clip|hollow bolt|blanking cap|trim cover|wrench|jack|luggage rack|dust cover)\\M'
      RETURNING id
    `;

    // 5f. Close EVERY open-ended generation boundary on legacy generations
    let cappedTotal = 0;
    for (const [brand, rx, cap] of GEN_CAPS) {
      const rows = await tx`
        SELECT vf.id, vf.part_group_id, vf.brand_en, vf.model_en, vf.year_from, vf.fitment_role
        FROM carzbot_v2.vehicle_fitments vf
        JOIN carzbot_v2.part_groups pg ON pg.id = vf.part_group_id
        WHERE pg.active = TRUE
          AND vf.brand_en ILIKE ${brand}
          AND vf.model_en ~* ${rx}
          AND (vf.year_to IS NULL OR vf.year_to > ${cap} OR vf.years_label ~* 'present|\\+')
      `;
      for (const r of rows) {
        if (r.year_from !== null && r.year_from > cap) {
          await tx`DELETE FROM carzbot_v2.vehicle_fitments WHERE id = ${r.id}`;
          cappedTotal++;
          continue;
        }
        const newLabel = `${r.year_from ?? cap}–${cap}`;
        const dup = await tx`
          SELECT 1 FROM carzbot_v2.vehicle_fitments
          WHERE part_group_id = ${r.part_group_id} AND brand_en = ${r.brand_en}
            AND model_en = ${r.model_en} AND years_label = ${newLabel}
            AND fitment_role = ${r.fitment_role} AND id <> ${r.id}
          LIMIT 1
        `;
        if (dup.length > 0) {
          await tx`DELETE FROM carzbot_v2.vehicle_fitments WHERE id = ${r.id}`;
        } else {
          await tx`
            UPDATE carzbot_v2.vehicle_fitments
            SET year_to = ${cap}, years_label = ${newLabel}
            WHERE id = ${r.id}
          `;
        }
        cappedTotal++;
      }
    }

    // 5g. Quarantine any active part_group that now has 0 fitments after purging diesel/LPG/EU body styles
    const qEmpty = await tx`
      UPDATE carzbot_v2.part_groups pg
      SET active = FALSE, verification_status = 'quarantined',
          quarantine_reason = 'ws2_zero_egypt_fitments_after_hygiene_purge', updated_at = now()
      WHERE pg.active = TRUE
        AND NOT EXISTS (SELECT 1 FROM carzbot_v2.vehicle_fitments vf WHERE vf.part_group_id = pg.id)
      RETURNING pg.id
    `;

    // 6. Run the FULL 10-invariant check inside the transaction before committing!
    const [gate] = await tx`
      SELECT
        (SELECT count(*)::int FROM carzbot_v2.part_groups WHERE active = TRUE AND (id ~* '^denso:(dcri|dcrp|dcrs|dg)' OR category = 'glow_plug' OR name_en ~* '(glow plug|common rail|high-pressure pump|pressure control valve)')) AS denso_diesel_active,
        (SELECT count(*)::int FROM carzbot_v2.vehicle_fitments vf JOIN carzbot_v2.part_groups pg ON pg.id = vf.part_group_id WHERE pg.active = TRUE AND (((vf.model_en || ' ' || COALESCE(vf.engine_spec,'')) ~* ${DIESEL_RX} AND NOT ((vf.model_en || ' ' || COALESCE(vf.engine_spec,'')) ~* ${COMMERCIAL_KEEP_RX})) OR (vf.model_en || ' ' || COALESCE(vf.engine_spec,'')) ~* ${LPG_CNG_RX})) AS diesel_or_lpg_fits,
        (SELECT count(*)::int FROM carzbot_v2.vehicle_fitments vf JOIN carzbot_v2.part_groups pg ON pg.id = vf.part_group_id WHERE pg.active = TRUE AND vf.model_en ~* ${EU_BODY_RX} AND NOT (vf.model_en ~* ${EU_BODY_COMMERCIAL_KEEP_RX})) AS eu_body_style_fits,
        (SELECT count(*)::int FROM carzbot_v2.part_groups pg WHERE pg.active = TRUE AND (EXISTS (SELECT 1 FROM carzbot_v2.part_numbers pn WHERE pn.part_group_id = pg.id AND pn.brand ILIKE 'kyb%' AND pn.mpn_norm IN ('3247031','3257002','3348341','3358081','3358082','3434201','3444592','3480311','3491373','5533652')) OR EXISTS (SELECT 1 FROM carzbot_v2.vehicle_fitments vf WHERE vf.part_group_id = pg.id AND ((vf.brand_en ILIKE 'skoda' AND vf.model_en ~* 'fortwo|toledo') OR (pg.family_slug = 'hyundai-kia' AND vf.brand_en ILIKE 'renault' AND vf.model_en ~* 'twingo'))))) AS bad_kyb_or_misparsed,
        (SELECT count(*)::int FROM carzbot_v2.vehicle_fitments vf JOIN carzbot_v2.part_groups pg ON pg.id = vf.part_group_id WHERE pg.active = TRUE AND pg.category = 'oil_filter' AND ((EXISTS (SELECT 1 FROM carzbot_v2.part_numbers pn WHERE pn.part_group_id = pg.id AND pn.mpn_norm IN ('W81180','W6103','W6107','2630035504','2630035505','MD360935')) AND ((vf.brand_en ILIKE 'hyundai' AND vf.model_en ~* 'tucson' AND (vf.model_en ~* 'nx4' OR COALESCE(vf.year_to,9999) >= 2022)) OR (vf.brand_en ILIKE 'kia' AND vf.model_en ~* 'sportage' AND (vf.model_en ~* 'nq5' OR COALESCE(vf.year_to,9999) >= 2022)))) OR (EXISTS (SELECT 1 FROM carzbot_v2.part_numbers pn WHERE pn.part_group_id = pg.id AND pn.mpn_norm = 'W6103') AND lower(vf.brand_en) IN ('hyundai','kia')))) AS oil_filter_housing_hazard,
        (SELECT count(*)::int FROM carzbot_v2.vehicle_fitments vf JOIN carzbot_v2.part_groups pg ON pg.id = vf.part_group_id WHERE pg.active = TRUE AND (vf.year_to IS NULL OR vf.year_to >= 2021 OR vf.years_label ~* 'present|\\+') AND ((vf.brand_en ILIKE 'kia' AND vf.model_en ~* 'sportage.*\\m(sl|iii)\\M') OR (vf.brand_en ILIKE 'hyundai' AND vf.model_en ~* '(tucson.*\\m(lm|tl)\\M|\\mix35\\M)') OR (vf.brand_en ILIKE 'skoda' AND vf.model_en ~* 'octavia.*\\m(a5|ii|1z|a7|iii|5e)\\M') OR (vf.brand_en ILIKE 'toyota' AND vf.model_en ~* 'corolla.*\\m(e120|e140|e150|e170|e180)\\M') OR (vf.brand_en ILIKE 'nissan' AND vf.model_en ~* 'sunny.*\\m(n16|b15)\\M') OR (vf.brand_en ILIKE 'hyundai' AND vf.model_en ~* 'elantra.*\\m(md|ud|v)\\M') OR (vf.brand_en ILIKE 'kia' AND vf.model_en ~* 'cerato.*\\m(td|yd|k3|ii|iii)\\M') OR (vf.brand_en ILIKE 'mitsubishi' AND vf.model_en ~* 'lancer.*\\m(cs|cy|vii|viii|shark|puma|booma)\\M'))) AS generation_bleed_fits,
        (SELECT count(*)::int FROM carzbot_v2.part_groups pg WHERE pg.active = TRUE AND (pg.name_en ~ '[А-Яа-яЁё]' OR pg.name_ar ~ '[А-Яа-яЁё]' OR COALESCE(pg.specs,'') ~ '[А-Яа-яЁё]' OR pg.name_en ~* '(glonass|russian)' OR (pg.family_slug = 'vgv' AND pg.safety_sensitive = TRUE AND pg.name_en ~* '\\m(label|sticker|mark|decal|e-clip|hollow bolt|blanking cap|trim cover|wrench|jack)\\M'))) AS vgv_russian_or_misflagged_safety,
        (SELECT count(*)::int FROM carzbot_v2.part_groups pg WHERE pg.active = TRUE AND (pg.verification_status <> 'verified_primary' OR COALESCE(trim(pg.source_proof),'') = '')) AS unverified_or_unproven,
        (SELECT count(*)::int FROM carzbot_v2.part_groups pg WHERE pg.active = TRUE AND (pg.name_ar ~ '01[0125][0-9]{8}' OR COALESCE(pg.specs,'') ~ '01[0125][0-9]{8}' OR COALESCE(pg.warnings,'') ~ '01[0125][0-9]{8}' OR pg.name_ar ~ '[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,}' OR COALESCE(pg.specs,'') ~ '[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,}')) AS pii_leaks,
        (SELECT count(*)::int FROM carzbot_v2.vehicle_fitments vf JOIN carzbot_v2.part_groups pg ON pg.id = vf.part_group_id WHERE pg.active = TRUE AND vf.notes ILIKE '%Auto-linked bidirectional cross-ref%') AS agent6_links,
        (SELECT count(*)::int FROM carzbot_v2.part_groups WHERE active = TRUE) AS active_part_groups,
        (SELECT count(*)::int FROM carzbot_v2.vehicle_fitments vf JOIN carzbot_v2.part_groups pg ON pg.id = vf.part_group_id WHERE pg.active = TRUE) AS active_fitments
    `;

    return {
      target,
      host,
      phase4_reloaded: phase4Items.length,
      ws2_verified_upserted: WS2_VERIFIED_PARTS.length,
      quarantined_kyb_bad: qKyb.length,
      quarantined_denso_diesel: qDensoDiesel.length,
      deleted_passenger_diesel_fits: delDiesel.length,
      deleted_lpg_cng_fits: delLpg.length,
      deleted_eu_body_style_fits: delBody.length,
      quarantined_vgv_russian: qVgvRus.length,
      unflagged_vgv_safety_stickers: unflagVgvSafety.length,
      capped_generation_bleed_fits: cappedTotal,
      quarantined_zero_fitment_pgs: qEmpty.length,
      gate_invariants: gate,
    };
  });

  console.log(JSON.stringify(summary, null, 2));
  const failKeys = [
    'denso_diesel_active', 'diesel_or_lpg_fits', 'eu_body_style_fits', 'bad_kyb_or_misparsed',
    'oil_filter_housing_hazard', 'generation_bleed_fits', 'vgv_russian_or_misflagged_safety',
    'unverified_or_unproven', 'pii_leaks', 'agent6_links',
  ].filter((k) => Number(summary.gate_invariants[k]) > 0);
  if (failKeys.length > 0) {
    console.error('GATE INVARIANT FAILURE:', failKeys);
    process.exit(1);
  }
} finally {
  await sql.end();
}
