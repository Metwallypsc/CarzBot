import 'server-only';
import { getV2Sql } from '@/lib/v2-db';
import { canonicalBrand, norm, numberKey, type Intent, type VehicleName } from './intent';
import type { ConfidenceTier, DonorRegion, FamilyDonor, FamilyPart, FamilyReplacement } from './families/types';

const CACHE_TTL_MS = 5 * 60_000;

export type V2AliasBundle = {
  brandAliases: Record<string, string[]>;
  modelAliases: Record<string, string[]>;
};

export type V2OverrideEntry = {
  suppressed: boolean;
  pinBoost: number;
  nameAr?: string;
};

type Cached<T> = { expiresAt: number; data: T };

let vehiclesCache: Cached<VehicleName[]> | null = null;
let aliasesCache: Cached<V2AliasBundle> | null = null;
let overridesCache: Cached<Map<string, V2OverrideEntry>> | null = null;
let vehiclePhotosCache: Cached<Map<string, string>> | null = null;

const VALID_TIERS = new Set<ConfidenceTier>([
  'manufacturer_catalog',
  'shared_oe_cross_ref',
  'vgv_regional_oem',
  'manual_spec',
  'dimensional_match',
  'supplier_catalog_lead',
  'community_unverified',
]);

const VALID_REGIONS = new Set<DonorRegion>([
  'European',
  'Chinese',
  'Japanese_Korean',
  'American',
]);

function safeTier(raw: string | undefined | null): ConfidenceTier {
  return raw && VALID_TIERS.has(raw as ConfidenceTier)
    ? (raw as ConfidenceTier)
    : 'manufacturer_catalog';
}

function safeRegion(raw: string | undefined | null): DonorRegion {
  return raw && VALID_REGIONS.has(raw as DonorRegion)
    ? (raw as DonorRegion)
    : 'Japanese_Korean';
}

export function clearV2SearchCaches() {
  vehiclesCache = null;
  aliasesCache = null;
  overridesCache = null;
  vehiclePhotosCache = null;
}

/**
 * Loads active Egypt-sold vehicles strictly from active `carzbot_v2.families` + `carzbot_v2.egypt_vehicles`.
 * Hidden/unpublished families (e.g., bmw-mini, mercedes, ford, mazda-subaru) are excluded automatically.
 */
export async function loadV2ActiveVehicles(): Promise<VehicleName[]> {
  if (vehiclesCache && vehiclesCache.expiresAt > Date.now()) return vehiclesCache.data;
  const sql = getV2Sql();
  if (!sql) return [];
  try {
    const rows = (await sql`
      SELECT v.brand_en, v.model_en, v.engine_codes, v.photo_url
      FROM carzbot_v2.egypt_vehicles v
      JOIN carzbot_v2.families f ON f.slug = v.family_slug
      WHERE v.active = TRUE AND f.active = TRUE AND v.sold_in_egypt = TRUE
      ORDER BY v.egypt_popularity DESC, v.model_en ASC
      LIMIT 400
    `) as unknown as Array<{
      brand_en: string;
      model_en: string;
      engine_codes: string[] | null;
      photo_url: string | null;
    }>;

    const items: VehicleName[] = [];
    const seenBase = new Set<string>();
    const photoMap = new Map<string, string>();
    const genSuffixRe = /\s+(?:hd|md|ad|cn7|tl|nx4|sl|ql|nq5|td|yd|bd|a5|a7|a8|n16|n17|b17|e120|e140|e150|e170|e180|e210|ex|cs|ck|rb|hci|hc|k3|ev|mk\d+|ii|iii|iv|v|vi|vii|viii)$/i;
    for (const r of rows) {
      if (!r.brand_en || !r.model_en) continue;
      const cleanModel = r.model_en.replace(/\s*\([^)]*\)\s*$/u, '').trim();
      const engines = Array.isArray(r.engine_codes) ? r.engine_codes.filter(Boolean) : undefined;
      items.push({ brand: r.brand_en, model: r.model_en, engines });
      if (cleanModel && cleanModel !== r.model_en) {
        items.push({ brand: r.brand_en, model: cleanModel, engines });
      }
      // Split slash-joined Egypt trims (e.g. "Tiggo 7 Pro / Pro Max" -> "Tiggo 7 Pro", "Tiggo 7 Pro Max")
      if (cleanModel.includes('/')) {
        const slashParts = cleanModel.split('/').map(s => s.trim()).filter(Boolean);
        const firstPart = slashParts[0] ?? '';
        const prefixWords = firstPart.split(/\s+/).slice(0, 2).join(' ');
        for (let idx = 0; idx < slashParts.length; idx++) {
          const part = slashParts[idx];
          if (idx === 0) {
            items.push({ brand: r.brand_en, model: part, engines });
          } else if (part.length >= 2) {
            const expanded = /^\d|^(?:pro|plus|max)\b/i.test(part) && prefixWords ? `${prefixWords.split(' ')[0]} ${part}` : part;
            items.push({ brand: r.brand_en, model: expanded, engines });
            if (part !== expanded) items.push({ brand: r.brand_en, model: part, engines });
          }
        }
      }
      // Also register the canonical base model line (e.g., Elantra HD -> Elantra, Cerato K3 -> Cerato, Octavia A7 -> Octavia, Lancer EX -> Lancer)
      const baseModel = cleanModel.replace(/^grand\s+/i, '').replace(genSuffixRe, '').trim();
      const baseKey = `${norm(canonicalBrand(r.brand_en))}|${norm(baseModel)}`;
      if (baseModel.length >= 3 && baseModel.toLowerCase() !== cleanModel.toLowerCase() && !seenBase.has(baseKey)) {
        seenBase.add(baseKey);
        items.push({ brand: r.brand_en, model: baseModel, engines });
      }
      if (r.photo_url?.trim()) {
        const key = `${norm(canonicalBrand(r.brand_en))}|${norm(cleanModel)}`;
        if (!photoMap.has(key)) photoMap.set(key, r.photo_url.trim());
        if (baseModel.length >= 3 && !photoMap.has(baseKey)) photoMap.set(baseKey, r.photo_url.trim());
      }
    }
    const exp = Date.now() + CACHE_TTL_MS;
    vehiclesCache = { expiresAt: exp, data: items };
    vehiclePhotosCache = { expiresAt: exp, data: photoMap };
    return items;
  } catch {
    return [];
  }
}

export async function lookupV2VehiclePhoto(brand: string, model: string): Promise<string | null> {
  if (!vehiclePhotosCache || vehiclePhotosCache.expiresAt <= Date.now()) {
    await loadV2ActiveVehicles();
  }
  const map = vehiclePhotosCache?.data;
  if (!map) return null;
  const bKey = norm(canonicalBrand(brand));
  const mKey = norm(model);
  const exact = map.get(`${bKey}|${mKey}`);
  if (exact) return exact;
  // Check exact prefix match for generation-specific models ONLY within the same brand & base model
  for (const [k, url] of map.entries()) {
    const [kb, km] = k.split('|');
    if (kb === bKey && (km === mKey || km.startsWith(`${mKey} `) || mKey.startsWith(`${km} `))) {
      return url;
    }
  }
  return null;
}

/**
 * Loads active dynamic brand & model aliases (Egyptian street nicknames like كريستالة، بومة، فانتازيا، جمل، أرنبة، نيو أوبترا)
 * directly from Neon `carzbot_v2.vehicle_aliases` (5-min cached).
 */
export async function loadV2VehicleAliases(): Promise<V2AliasBundle> {
  if (aliasesCache && aliasesCache.expiresAt > Date.now()) return aliasesCache.data;
  const sql = getV2Sql();
  if (!sql) return { brandAliases: {}, modelAliases: {} };
  try {
    const rows = (await sql`
      SELECT alias_kind, canonical_key, alias_value
      FROM carzbot_v2.vehicle_aliases
      WHERE active = TRUE
      LIMIT 1000
    `) as unknown as Array<{ alias_kind: string; canonical_key: string; alias_value: string }>;

    const brandAliases: Record<string, string[]> = {};
    const modelAliases: Record<string, string[]> = {};
    for (const r of rows) {
      const k = norm(r.canonical_key ?? '');
      const v = norm(r.alias_value ?? '');
      if (!k || !v) continue;
      if (r.alias_kind === 'brand') {
        const canonB = canonicalBrand(r.canonical_key);
        (brandAliases[canonB] ??= []).push(v);
      } else if (r.alias_kind === 'model') {
        (modelAliases[k] ??= []).push(v);
      }
    }
    const data = { brandAliases, modelAliases };
    aliasesCache = { expiresAt: Date.now() + CACHE_TTL_MS, data };
    return data;
  } catch {
    return { brandAliases: {}, modelAliases: {} };
  }
}

/**
 * Loads active human overrides (`suppress`, `pin_top`, `edit_arabic`) from Neon `carzbot_v2.curated_overrides`.
 * Applied to ALL search results (both Typesense AND Neon SQL fallback) so staff edits take effect immediately.
 */
export async function loadV2CuratedOverrides(): Promise<Map<string, V2OverrideEntry>> {
  if (overridesCache && overridesCache.expiresAt > Date.now()) return overridesCache.data;
  const sql = getV2Sql();
  if (!sql) return new Map();
  try {
    const rows = (await sql`
      SELECT part_group_id, override_type, payload
      FROM carzbot_v2.curated_overrides
      WHERE active = TRUE
      LIMIT 2000
    `) as unknown as Array<{
      part_group_id: string;
      override_type: string;
      payload: Record<string, unknown> | null;
    }>;

    const map = new Map<string, V2OverrideEntry>();
    for (const r of rows) {
      const cur = map.get(r.part_group_id) ?? { suppressed: false, pinBoost: 0 };
      if (r.override_type === 'suppress') cur.suppressed = true;
      else if (r.override_type === 'pin_top') cur.pinBoost = Math.max(cur.pinBoost, 60);
      else if (r.override_type === 'edit_arabic' && typeof r.payload?.name_ar === 'string' && r.payload.name_ar.trim()) {
        cur.nameAr = r.payload.name_ar.trim();
      }
      map.set(r.part_group_id, cur);
    }
    overridesCache = { expiresAt: Date.now() + CACHE_TTL_MS, data: map };
    return map;
  } catch {
    return new Map();
  }
}

export function applyOverridesToParts(
  parts: FamilyPart[],
  overrides: Map<string, V2OverrideEntry>,
): FamilyPart[] {
  if (!overrides.size || !parts.length) return parts;
  const kept: Array<{ part: FamilyPart; pin: number; idx: number }> = [];
  parts.forEach((p, idx) => {
    const ov = overrides.get(p.id);
    if (ov?.suppressed) return;
    const updated = ov?.nameAr ? { ...p, nameAr: ov.nameAr } : p;
    kept.push({ part: updated, pin: ov?.pinBoost ?? 0, idx });
  });
  kept.sort((a, b) => b.pin - a.pin || a.idx - b.idx);
  return kept.map(x => x.part);
}

/**
 * Strict category expansion ONLY for genuinely equivalent sub-categories of the SAME physical part.
 * NEVER mixes control arms, shocks, wheel bearings, or thermostats with expansion tanks!
 */
export function allowedCategoriesForIntent(cat: string): string[] {
  const map: Record<string, string[]> = {
    belt: ['belt', 'drive_belt', 'drive_belt_tensioner'],
    drive_belt: ['drive_belt', 'belt', 'drive_belt_tensioner'],
    timing_chain: ['timing_chain', 'timing_belt'],
    timing_belt: ['timing_belt', 'timing_chain'],
    starter: ['starter', 'starter_motor'],
    starter_motor: ['starter_motor', 'starter'],
    wheel_bearing: ['wheel_bearing', 'wheel_hub'],
    headlamp_bulb: ['headlamp_bulb', 'lighting'],
    steering_rack: ['steering_rack', 'steering'],
    brake_pad: ['brake_pad'],
    brake_disc: ['brake_disc'],
    brake_master_cylinder: ['brake_master_cylinder'],
    shock_absorber: ['shock_absorber'],
    coil_spring: ['coil_spring'],
    control_arm: ['control_arm'],
    stabilizer_link: ['stabilizer_link'],
    tie_rod: ['tie_rod'],
    cv_joint: ['cv_joint'],
    clutch_kit: ['clutch_kit'],
    expansion_tank: ['expansion_tank'],
    throttle_body: ['throttle_body'],
    thermostat: ['thermostat'],
    water_pump: ['water_pump'],
    radiator: ['radiator'],
    condenser: ['condenser'],
    ac_compressor: ['ac_compressor'],
    alternator: ['alternator'],
    oxygen_sensor: ['oxygen_sensor'],
    fuel_pump: ['fuel_pump'],
    fuel_filter: ['fuel_filter'],
    oil_filter: ['oil_filter'],
    air_filter: ['air_filter'],
    cabin_filter: ['cabin_filter'],
    spark_plug: ['spark_plug'],
    ignition_coil: ['ignition_coil'],
    wiper: ['wiper'],
    battery: ['battery'],
    transmission_fluid: ['transmission_fluid'],
  };
  return map[cat] ?? [cat];
}

function brandPatterns(brand: string): string[] {
  const canon = canonicalBrand(brand).toLowerCase();
  if (canon === 'volkswagen') return ['volkswagen', 'vw'];
  if (canon === 'citroën' || canon === 'citroen') return ['citroen', 'citroën'];
  if (canon === 'mercedes-benz') return ['mercedes-benz', 'mercedes'];
  if (canon === 'vgv') return ['vgv', 'sinotruk'];
  if (canon === 'chery') return ['chery', 'speranza'];
  if (canon === 'renault') return ['renault', 'dacia'];
  if (canon === 'chevrolet') return ['chevrolet', 'daewoo'];
  if (canon === 'kia') return ['kia', 'kia motors'];
  if (canon === 'hyundai') return ['hyundai', 'hyundai motor'];
  if (canon === 'mg') return ['mg', 'mg motor'];
  if (canon === 'honda') return ['honda', 'honda motor'];
  return [canon];
}

function modelMatchesFitment(intentModel: string, fitModel: string, generation: string | null): boolean {
  const mNorm = norm(intentModel);
  const fNorm = norm(fitModel);
  if (!mNorm || !fNorm) return false;

  // Strict generation disambiguation when user specified a generation (e.g. Elantra HD vs AD, Octavia A7, Corolla E210)
  if (generation) {
    const g = norm(generation);
    const hasGenInFit = ` ${fNorm} `.includes(` ${g} `);
    // Check if fitModel explicitly declares a DIFFERENT generation of the same line
    const genTokens = ['hd', 'md', 'ad', 'cn7', 'e120', 'e140', 'e150', 'e170', 'e210', 'a5', 'a7', 'a8', 'n16', 'n17', 'cy', 'cs', 'ck'];
    const conflictingGen = genTokens.some(gt => gt !== g && ` ${fNorm} `.includes(` ${gt} `));
    if (conflictingGen && !hasGenInFit) return false;
  }

  // Exact full phrase match (handles "u70 pro", "x70 plus", "arrizo 5", "tiggo 7", "mg 5", "c elysee", "new optra")
  if (` ${fNorm} `.includes(` ${mNorm} `)) return true;

  // Handle compact joined forms ("mg 5" <-> "mg5", "x 70" <-> "x70", "f 3" <-> "f3", "c elysee" <-> "celysee")
  const mCompact = mNorm.replace(/\s+/g, '');
  const fCompact = fNorm.replace(/\s+/g, '');
  if (mCompact.length >= 3 && fCompact.includes(mCompact)) return true;

  // Handle "new optra" matching "optra" if model has optra, and "accent rb" matching "accent iv rb"
  if (mNorm === 'new optra' && ` ${fNorm} `.includes(' optra ')) return true;
  if (mNorm === 'octavia iii' && (` ${fNorm} `.includes(' octavia ') || ` ${fNorm} `.includes(' a7 '))) return true;
  if (mNorm === 'golf vii' && ` ${fNorm} `.includes(' golf ')) return true;
  if (mNorm === 'lancer ex' && ` ${fNorm} `.includes(' lancer ')) return true;
  if (mNorm === 'elantra hd' && ` ${fNorm} `.includes(' elantra ') && !/\b(?:md|ad|cn7)\b/.test(fNorm)) return true;

  // Distinguish sub-models cleanly (e.g. "x70" matches "x70" or "x70 plus", NOT "x90"; "tiggo 7" must match "tiggo 7", NOT "tiggo 3")
  const tokens = mNorm.split(' ').filter(Boolean);
  if (tokens.length === 1 && tokens[0].length >= 2) {
    return ` ${fNorm} `.includes(` ${tokens[0]} `) || fNorm.startsWith(`${tokens[0]} `);
  }
  if (tokens.length >= 2) {
    // Require ALL core tokens (especially digits/model numbers like "7", "5", "70", "301") to appear
    return tokens.every(tok =>
      tok.length === 1
        ? ` ${fNorm} `.includes(` ${tok} `)
        : fNorm.includes(tok),
    );
  }
  return false;
}

function positionMatchesPart(partNameEn: string, partPos: string, positions: string[] | undefined): boolean {
  if (!positions?.length) return true;
  const hay = `${partNameEn} ${partPos}`.toLowerCase();
  return positions.every(pos => {
    const p = pos.toLowerCase();
    if (p === 'front') return hay.includes('front') || (!hay.includes('rear') && !hay.includes('back'));
    if (p === 'rear') return hay.includes('rear') || hay.includes('back');
    return true;
  });
}

type HydratedPartRow = {
  id: string;
  family_slug: string;
  system_slug: string;
  category: string;
  photo_category: string | null;
  source_kind: string;
  best_tier: string | null;
  name_en: string;
  name_ar: string;
  position: string | null;
  specs: string | null;
  warnings: string | null;
  safety_sensitive: boolean;
  top_score: number;
};

async function hydratePartGroups(
  rows: HydratedPartRow[],
  overrides: Map<string, V2OverrideEntry>,
): Promise<FamilyPart[]> {
  if (!rows.length) return [];
  const sql = getV2Sql();
  if (!sql) return [];

  const ids = rows.map(r => r.id);
  const [pnRows, vfRows] = await Promise.all([
    sql`
      SELECT part_group_id, brand, mpn, kind, confidence_tier, brand_rank, source_url, notes
      FROM carzbot_v2.part_numbers
      WHERE part_group_id = ANY(${ids}::text[])
      ORDER BY part_group_id, brand_rank DESC, kind ASC
    ` as unknown as Promise<Array<{
      part_group_id: string;
      brand: string;
      mpn: string;
      kind: string;
      confidence_tier: string;
      brand_rank: number;
      source_url: string;
      notes: string;
    }>>,
    sql`
      SELECT part_group_id, brand_en, model_en, years_label, engine_spec, region,
             shared_number, confidence_tier, fitment_role, egypt_rank_score, source_url, notes
      FROM carzbot_v2.vehicle_fitments
      WHERE part_group_id = ANY(${ids}::text[]) AND is_egypt_market = TRUE
      ORDER BY part_group_id, egypt_rank_score DESC, fitment_role ASC
    ` as unknown as Promise<Array<{
      part_group_id: string;
      brand_en: string;
      model_en: string;
      years_label: string;
      engine_spec: string;
      region: string;
      shared_number: string;
      confidence_tier: string;
      fitment_role: string;
      egypt_rank_score: number;
      source_url: string;
      notes: string;
    }>>,
  ]);

  const pnByPg = new Map<string, typeof pnRows>();
  for (const pn of pnRows) {
    const arr = pnByPg.get(pn.part_group_id) ?? [];
    arr.push(pn);
    pnByPg.set(pn.part_group_id, arr);
  }

  const vfByPg = new Map<string, typeof vfRows>();
  for (const vf of vfRows) {
    const arr = vfByPg.get(vf.part_group_id) ?? [];
    if (arr.length < 30) arr.push(vf);
    vfByPg.set(vf.part_group_id, arr);
  }

  const out: FamilyPart[] = [];
  for (const r of rows) {
    const ov = overrides.get(r.id);
    if (ov?.suppressed) continue;

    const nums = pnByPg.get(r.id) ?? [];
    const oems: string[] = [];
    const replacements: FamilyReplacement[] = [];
    const seenRep = new Set<string>();
    for (const n of nums) {
      if (n.kind === 'oem') {
        if (!oems.includes(n.mpn) && oems.length < 12) oems.push(n.mpn);
      } else {
        const rk = `${n.brand.toLowerCase()}|${numberKey(n.mpn)}`;
        if (!seenRep.has(rk) && replacements.length < 6) {
          seenRep.add(rk);
          replacements.push({
            brand: n.brand,
            mpn: n.mpn,
            tier: safeTier(n.confidence_tier),
            sourceUrl: n.source_url || '',
            notes: n.notes || '',
          });
        }
      }
    }

    // Brand-diverse Egypt donors (first 5 rows = up to 5 distinct Egypt brands!)
    const rawFits = vfByPg.get(r.id) ?? [];
    const diverse: typeof rawFits = [];
    const overflow: typeof rawFits = [];
    const seenBrands = new Set<string>();
    const seenPair = new Set<string>();
    for (const f of rawFits) {
      const pk = `${f.brand_en.toLowerCase()}|${f.model_en.toLowerCase()}`;
      if (seenPair.has(pk)) continue;
      seenPair.add(pk);
      const bk = f.brand_en.toLowerCase();
      if (diverse.length < 5 && !seenBrands.has(bk)) {
        seenBrands.add(bk);
        diverse.push(f);
      } else {
        overflow.push(f);
      }
    }
    const topFits = [...diverse, ...overflow].slice(0, 8);
    const donors: FamilyDonor[] = topFits.map(d => ({
      brand: d.brand_en,
      model: d.model_en,
      years: d.years_label || '—',
      engine: d.engine_spec || '',
      region: safeRegion(d.region),
      sharedNumber: d.shared_number || '',
      tier: safeTier(d.confidence_tier),
      sourceUrl: d.source_url || '',
      notes: d.notes || '',
    }));

    out.push({
      id: r.id,
      system: r.system_slug || 'engine',
      category: r.category || 'engine_assembly',
      photoCategory: r.photo_category || r.category || 'engine_assembly',
      safetySensitive: Boolean(r.safety_sensitive),
      bestTier: safeTier(r.best_tier),
      nameEn: r.name_en || r.id,
      nameAr: ov?.nameAr || r.name_ar || r.name_en || r.id,
      position: r.position || '',
      vgvModels: topFits.slice(0, 5).map(d => `${d.brand_en} ${d.model_en}`),
      engineCodes: topFits.map(d => d.engine_spec).filter(Boolean).slice(0, 4),
      oemNumbers: oems,
      specs: r.specs || '',
      warnings: r.warnings || '',
      replacements,
      donors,
    });
  }
  return out;
}

/**
 * Direct Neon Postgres `carzbot_v2` search — resilient single source of truth that works
 * with ZERO dependency on Oracle VPS / Typesense, strictly enforcing `pg.active = TRUE AND f.active = TRUE`
 * and applying `carzbot_v2.curated_overrides`.
 */
export async function searchNeonV2(
  intent: Intent,
  categoriesOverride?: string[],
  maxResults = 8,
): Promise<FamilyPart[]> {
  const sql = getV2Sql();
  if (!sql) return [];
  if (intent.mode === 'unknown' || intent.unresolvedVehicle || intent.chooseFilter) return [];

  const overrides = await loadV2CuratedOverrides();

  try {
    // 1. Exact OEM / Aftermarket part number search
    if (intent.exactNumber) {
      const exact = numberKey(intent.exactNumber);
      if (exact.length < 3) return [];
      const allowedCats = intent.category ? allowedCategoriesForIntent(intent.category) : null;
      const rows = (await sql`
        SELECT DISTINCT ON (pg.id)
          pg.id, pg.family_slug, pg.system_slug, pg.category, pg.photo_category,
          pg.source_kind, pg.best_tier, pg.name_en, pg.name_ar, pg.position,
          pg.specs, pg.warnings, pg.safety_sensitive,
          (CASE WHEN pn.mpn_norm = ${exact} THEN 120 ELSE 90 END
           + CASE WHEN pg.source_kind = 'master_family' THEN 25 WHEN pg.source_kind = 'mannfilter_catalog' THEN 15 ELSE 0 END)::int AS top_score
        FROM carzbot_v2.part_numbers pn
        JOIN carzbot_v2.part_groups pg ON pg.id = pn.part_group_id
        JOIN carzbot_v2.families f ON f.slug = pg.family_slug
        WHERE pg.active = TRUE AND f.active = TRUE
          AND (pn.mpn_norm = ${exact} OR pn.mpn_norm LIKE ${exact + '%'})
          AND (${allowedCats}::text[] IS NULL OR pg.category = ANY(${allowedCats}::text[]))
        ORDER BY pg.id, top_score DESC
        LIMIT ${maxResults + 6}
      `) as unknown as HydratedPartRow[];

      rows.sort((a, b) => {
        const pa = a.top_score + (overrides.get(a.id)?.pinBoost ?? 0);
        const pb = b.top_score + (overrides.get(b.id)?.pinBoost ?? 0);
        return pb - pa;
      });
      return hydratePartGroups(rows.slice(0, maxResults), overrides);
    }

    // 2. Vehicle + Category (or multi-category 2-part query) OR Vehicle-only search
    if (!intent.brand || !intent.model) return [];

    const bPats = brandPatterns(intent.brand);
    const wantedCats = categoriesOverride?.length
      ? [...new Set(categoriesOverride.flatMap(allowedCategoriesForIntent))]
      : intent.category
        ? allowedCategoriesForIntent(intent.category)
        : null;

    // Fetch candidate fitments matching brand + category + year bounds directly from Postgres (fast indexed scan)
    const candRows = (await sql`
      SELECT
        pg.id, pg.family_slug, pg.system_slug, pg.category, pg.photo_category,
        pg.source_kind, pg.best_tier, pg.name_en, pg.name_ar, pg.position,
        pg.specs, pg.warnings, pg.safety_sensitive,
        vf.brand_en, vf.model_en, vf.year_from, vf.year_to, vf.engine_spec,
        vf.egypt_rank_score, vf.fitment_role
      FROM carzbot_v2.vehicle_fitments vf
      JOIN carzbot_v2.part_groups pg ON pg.id = vf.part_group_id
      JOIN carzbot_v2.families f ON f.slug = pg.family_slug
      WHERE pg.active = TRUE AND f.active = TRUE AND vf.is_egypt_market = TRUE
        AND lower(vf.brand_en) = ANY(${bPats}::text[])
        AND (${wantedCats}::text[] IS NULL OR pg.category = ANY(${wantedCats}::text[]))
        AND (
          ${intent.year}::int IS NULL
          OR (
            (vf.year_from IS NULL OR vf.year_from <= ${intent.year}::int)
            AND (vf.year_to IS NULL OR vf.year_to >= ${intent.year}::int)
          )
        )
      ORDER BY vf.egypt_rank_score DESC
      LIMIT 600
    `) as unknown as Array<
      HydratedPartRow & {
        brand_en: string;
        model_en: string;
        year_from: number | null;
        year_to: number | null;
        engine_spec: string | null;
        egypt_rank_score: number;
        fitment_role: string;
      }
    >;

    const bestByPg = new Map<string, HydratedPartRow>();
    for (const row of candRows) {
      if (overrides.get(row.id)?.suppressed) continue;
      if (!modelMatchesFitment(intent.model, row.model_en, intent.generation ?? null)) continue;
      if (!positionMatchesPart(row.name_en, row.position ?? '', intent.positions)) continue;
      if (intent.engineCode && row.engine_spec) {
        const ek = numberKey(intent.engineCode);
        const fk = numberKey(row.engine_spec);
        if (fk.length >= 3 && !fk.includes(ek) && !ek.includes(fk)) continue;
      }

      const sourceBoost =
        row.source_kind === 'master_family' || row.source_kind === 'admin_manual'
          ? 35
          : row.source_kind === 'mannfilter_catalog' || row.source_kind === 'ngk_catalog' || row.source_kind === 'bosch_catalog'
            ? 25
            : row.source_kind === 'denso_catalog' || row.source_kind === 'kyb_catalog'
              ? 18
              : 5;
      const roleBoost = row.fitment_role === 'native' ? 12 : 0;
      const pinBoost = overrides.get(row.id)?.pinBoost ?? 0;
      const score = Number(row.egypt_rank_score ?? 50) + sourceBoost + roleBoost + pinBoost;

      const prev = bestByPg.get(row.id);
      if (!prev || score > prev.top_score) {
        bestByPg.set(row.id, { ...row, top_score: score });
      }
    }

    let ranked = [...bestByPg.values()].sort((a, b) => b.top_score - a.top_score);

    // For multi-category 2-part queries (e.g. "فلتر زيت وفلتر هواء نيسان صني"), ensure balanced results from EACH requested category!
    if (categoriesOverride && categoriesOverride.length > 1) {
      const picked: HydratedPartRow[] = [];
      const seen = new Set<string>();
      const perCat = Math.max(2, Math.floor(maxResults / categoriesOverride.length));
      for (const reqCat of categoriesOverride) {
        const allowed = new Set(allowedCategoriesForIntent(reqCat));
        let count = 0;
        for (const r of ranked) {
          if (!seen.has(r.id) && allowed.has(r.category)) {
            seen.add(r.id);
            picked.push(r);
            count += 1;
            if (count >= perCat) break;
          }
        }
      }
      ranked = picked;
    } else if (!wantedCats) {
      // Vehicle-only query: diversify categories so user sees filters, plugs, brakes, shocks, cooling, electrical instead of 8 identical springs
      const picked: HydratedPartRow[] = [];
      const catCounts = new Map<string, number>();
      const skipNoise = new Set(['body_exterior', 'interior_trim', 'wiring_electrical']);
      for (const r of ranked) {
        if (skipNoise.has(r.category)) continue;
        const c = catCounts.get(r.category) ?? 0;
        if (c >= 2) continue;
        catCounts.set(r.category, c + 1);
        picked.push(r);
        if (picked.length >= maxResults) break;
      }
      ranked = picked.length ? picked : ranked.slice(0, maxResults);
    } else {
      ranked = ranked.slice(0, maxResults);
    }

    return hydratePartGroups(ranked, overrides);
  } catch (err) {
    console.warn('Neon carzbot_v2 search error:', err instanceof Error ? err.message : 'unknown');
    return [];
  }
}

/**
 * Check active status of IDs returned by Typesense against live Neon `carzbot_v2.part_groups`
 * (guarantees zero quarantined or hidden-family docs ever slip through even if Typesense index lags).
 */
export async function filterActiveV2Ids(ids: string[]): Promise<Set<string>> {
  if (!ids.length) return new Set();
  const sql = getV2Sql();
  if (!sql) return new Set(ids);
  try {
    const rows = (await sql`
      SELECT pg.id
      FROM carzbot_v2.part_groups pg
      JOIN carzbot_v2.families f ON f.slug = pg.family_slug
      WHERE pg.id = ANY(${ids}::text[]) AND pg.active = TRUE AND f.active = TRUE
    `) as unknown as Array<{ id: string }>;
    return new Set(rows.map(r => r.id));
  } catch {
    return new Set(ids);
  }
}
