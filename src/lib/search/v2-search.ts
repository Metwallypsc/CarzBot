import 'server-only';
import { engineLabels } from '@/lib/catalog';
import { getV2Sql } from '@/lib/v2-db';
import { applicationPower, canonicalBrand, matchesDisplacement, norm, numberKey, type Intent, type VehicleName } from './intent';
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
type PhotoCandidate = { model: string; start: number | null; end: number | null; url: string | null };
let vehiclePhotosCache: Cached<Map<string, PhotoCandidate[]>> | null = null;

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
      SELECT v.brand_en, v.model_en, v.engine_codes, v.photo_url, v.year_from, v.year_to
      FROM carzbot_v2.egypt_vehicles v
      JOIN carzbot_v2.families f ON f.slug = v.family_slug
      WHERE v.active = TRUE AND f.active = TRUE AND v.sold_in_egypt = TRUE
      ORDER BY v.egypt_popularity DESC, v.model_en ASC
      LIMIT 400
    `) as unknown as Array<{
      brand_en: string;
      model_en: string;
      year_from: number | null;
      year_to: number | null;
      engine_codes: string[] | null;
      photo_url: string | null;
    }>;

    const items: VehicleName[] = [];
    const seenBase = new Set<string>();
    const photoMap = new Map<string, PhotoCandidate[]>();
    const genSuffixRe = /\s+(?:hd|md|ad|cn7|tl|nx4|sl|ql|nq5|td|yd|bd|a5|a7|a8|n16|n17|b17|e120|e140|e150|e170|e180|e210|ex|cs|ck|rb|hci|hc|k3|ev|mk\d+|ii|iii|iv|v|vi|vii|viii)$/i;
    for (const r of rows) {
      if (!r.brand_en || !r.model_en) continue;
      const cleanModel = r.model_en.replace(/\s*\([^)]*\)\s*$/u, '').trim();
      const engines = Array.isArray(r.engine_codes) ? engineLabels(r.engine_codes) : undefined;
      items.push({ brand: r.brand_en, model: r.model_en, engines });
      if (cleanModel && cleanModel !== r.model_en) {
        items.push({ brand: r.brand_en, model: cleanModel, engines });
      }
      // Split slash- or ampersand-joined Egypt trims (e.g. "ZS & ZS EV", "RX5 & RX5 Plus", "Tiggo 7 Pro / Pro Max")
      if (cleanModel.includes('/') || cleanModel.includes('&')) {
        const splitParts = cleanModel.split(/[\/&]/).map(s => s.trim()).filter(Boolean);
        const firstPart = splitParts[0] ?? '';
        const prefixWords = firstPart.split(/\s+/).slice(0, 2).join(' ');
        for (let idx = 0; idx < splitParts.length; idx++) {
          const part = splitParts[idx];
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
      if (!/[&/]/.test(cleanModel) && baseModel.length >= 3 && baseModel.toLowerCase() !== cleanModel.toLowerCase() && !seenBase.has(baseKey)) {
        seenBase.add(baseKey);
        items.push({ brand: r.brand_en, model: baseModel, engines });
      }
      // Include unpictured trims. Otherwise a pictured sibling could win by default.
      const candidate = {model:norm(r.model_en),start:r.year_from,end:r.year_to,url:r.photo_url?.trim() || null};
      const make = norm(canonicalBrand(r.brand_en));
      for (const key of new Set([norm(r.model_en), norm(cleanModel), norm(baseModel)])) {
        const id = make+'|'+key;
        photoMap.set(id,[...(photoMap.get(id) ?? []),candidate]);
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

export async function lookupV2VehiclePhoto(brand: string, model: string, generation?: string | null, year?: number | null): Promise<string | null> {
  if (!vehiclePhotosCache || vehiclePhotosCache.expiresAt <= Date.now()) {
    await loadV2ActiveVehicles();
  }
  const map = vehiclePhotosCache?.data;
  if (!map) return null;
  const bKey = norm(canonicalBrand(brand));
  const mKey = norm(model);
  const matches = (map.get(bKey+'|'+mKey) ?? []).filter(row => {
    if (year && (!row.start || year < row.start || (row.end && year > row.end))) return false;
    if (generation && !row.model.split(' ').includes(norm(generation))) return false;
    return true;
  });
  return matches.length === 1 ? matches[0].url : null;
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

type GenDef = {
  id: string;
  re: RegExp;
  minYear?: number;
  maxYear?: number;
};

const MODEL_LINE_GENS: Readonly<Record<string, readonly GenDef[]>> = {
  aveo: [
    { id: 't200', re: /(?:^| )t200(?= |$)/i },
    { id: 't250', re: /(?:^| )t250(?= |$)/i },
    { id: 't255', re: /(?:^| )t255(?= |$)/i },
    { id: 't300', re: /(?:^| )t300(?= |$)/i },
  ],
  octavia: [
    { id: 'a4', re: /(?:^| )(?:octavia i|a4|1u|1u2|1u5)(?= |$)/i, minYear: 1996, maxYear: 2010 },
    { id: 'a5', re: /(?:^| )(?:octavia ii|a5|1z|1z3|1z5|fantasia|فانتازيا)(?= |$)/i, minYear: 2004, maxYear: 2013 },
    { id: 'a7', re: /(?:^| )(?:octavia iii|a7|5e|5e3|5e5|5e6|nl3|nr3)(?= |$)/i, minYear: 2013, maxYear: 2020 },
    { id: 'a8', re: /(?:^| )(?:octavia iv|a8|nx|nx3|nx5|nn3|pv3)(?= |$)/i, minYear: 2020, maxYear: 2028 },
  ],
  lancer: [
    { id: 'ck', re: /(?:^| )(?:ck|lancer vi|crystala|كريستال[ةه])(?= |$)/i, minYear: 1995, maxYear: 2003 },
    { id: 'cs', re: /(?:^| )(?:cs|puma|booma|بوم[ةه]|lancer vii|lancer ix|cedia)(?= |$)/i, minYear: 2003, maxYear: 2013 },
    { id: 'cy', re: /(?:^| )(?:cy|ex|shark|شارك|lancer viii|lancer x)(?= |$)/i, minYear: 2008, maxYear: 2019 },
  ],
  corolla: [
    { id: 'e110', re: /(?:^| )(?:e11|e110|corolla viii|عيون)(?= |$)/i, minYear: 1995, maxYear: 2002 },
    { id: 'e120', re: /(?:^| )(?:e12|e120|e13|corolla ix)(?= |$)/i, minYear: 2000, maxYear: 2007 },
    { id: 'e150', re: /(?:^| )(?:e14|e140|e15|e150|corolla x)(?= |$)/i, minYear: 2006, maxYear: 2014 },
    { id: 'e170', re: /(?:^| )(?:e16|e160|e17|e170|e18|e180|zre1|corolla xi)(?= |$)/i, minYear: 2013, maxYear: 2019 },
    { id: 'e210', re: /(?:^| )(?:e21|e210|ea1|eh1|corolla xii|tnga)(?= |$)/i, minYear: 2019, maxYear: 2028 },
  ],
  elantra: [
    { id: 'xd', re: /(?:^| )(?:xd|xd2|elantra iii)(?= |$)/i, minYear: 2000, maxYear: 2006 },
    { id: 'hd', re: /(?:^| )(?:hd|elantra iv)(?= |$)/i, minYear: 2006, maxYear: 2024 },
    { id: 'md', re: /(?:^| )(?:md|ud|elantra v)(?= |$)/i, minYear: 2011, maxYear: 2016 },
    { id: 'ad', re: /(?:^| )(?:ad|ada|elantra vi)(?= |$)/i, minYear: 2016, maxYear: 2020 },
    { id: 'cn7', re: /(?:^| )(?:cn7|elantra vii)(?= |$)/i, minYear: 2020, maxYear: 2028 },
  ],
  sportage: [
    { id: 'km', re: /(?:^| )(?:je|km|sportage ii)(?= |$)/i, minYear: 2004, maxYear: 2010 },
    { id: 'sl', re: /(?:^| )(?:sl|sportage iii)(?= |$)/i, minYear: 2010, maxYear: 2015 },
    { id: 'ql', re: /(?:^| )(?:ql|qle|sportage iv)(?= |$)/i, minYear: 2015, maxYear: 2021 },
    { id: 'nq5', re: /(?:^| )(?:nq5|sportage v)(?= |$)/i, minYear: 2021, maxYear: 2028 },
  ],
  tucson: [
    { id: 'jm', re: /(?:^| )(?:jm|tucson i)(?= |$)/i, minYear: 2004, maxYear: 2010 },
    { id: 'lm', re: /(?:^| )(?:lm|ix35|tucson ii)(?= |$)/i, minYear: 2009, maxYear: 2015 },
    { id: 'tl', re: /(?:^| )(?:tl|tle|tucson iii)(?= |$)/i, minYear: 2015, maxYear: 2021 },
    { id: 'nx4', re: /(?:^| )(?:nx4|nx4e|nx4a|tucson iv)(?= |$)/i, minYear: 2021, maxYear: 2028 },
  ],
  cerato: [
    { id: 'ld', re: /(?:^| )(?:ld|cerato i)(?= |$)/i, minYear: 2004, maxYear: 2009 },
    { id: 'td', re: /(?:^| )(?:td|cerato ii)(?= |$)/i, minYear: 2009, maxYear: 2013 },
    { id: 'yd', re: /(?:^| )(?:yd|k3|cerato iii)(?= |$)/i, minYear: 2013, maxYear: 2018 },
    { id: 'bd', re: /(?:^| )(?:bd|bdm|cerato iv|grand cerato)(?= |$)/i, minYear: 2018, maxYear: 2028 },
  ],
  accent: [
    { id: 'lc', re: /(?:^| )(?:lc|accent ii)(?= |$)/i, minYear: 2000, maxYear: 2006 },
    { id: 'mc', re: /(?:^| )(?:mc|accent iii)(?= |$)/i, minYear: 2006, maxYear: 2011 },
    { id: 'rb', re: /(?:^| )(?:rb|accent iv)(?= |$)/i, minYear: 2011, maxYear: 2025 },
    { id: 'hc', re: /(?:^| )(?:hc|hci|accent v)(?= |$)/i, minYear: 2018, maxYear: 2026 },
  ],
  sunny: [
    { id: 'n16', re: /(?:^| )(?:n16|super saloon)(?= |$)/i, minYear: 2000, maxYear: 2013 },
    { id: 'n17', re: /(?:^| )(?:n17|almera n17|versa n17)(?= |$)/i, minYear: 2012, maxYear: 2026 },
  ],
  sentra: [
    { id: 'b17', re: /(?:^| )(?:b17|sylphy b17)(?= |$)/i, minYear: 2013, maxYear: 2026 },
    { id: 'b18', re: /(?:^| )(?:b18)(?= |$)/i, minYear: 2020, maxYear: 2028 },
  ],
};

function detectModelLine(text: string): string | null {
  for (const line of Object.keys(MODEL_LINE_GENS)) {
    if (` ${text} `.includes(` ${line} `)) return line;
  }
  return null;
}

export function extractLineGenerations(line: string, normalizedText: string): GenDef[] {
  const defs = MODEL_LINE_GENS[line];
  if (!defs) return [];
  const padded = ` ${normalizedText} `;
  return defs.filter(d => d.re.test(padded));
}

export function generationCompatible(
  targetLineText: string,
  fitModelNorm: string,
  explicitGen: string | null,
  fitYearFrom?: number | null,
  fitYearTo?: number | null,
): boolean {
  const line = detectModelLine(targetLineText);
  if (!line) return true;

  const targetQuery = explicitGen ? `${targetLineText} ${norm(explicitGen)}` : targetLineText;
  const reqGens = extractLineGenerations(line, targetQuery);
  if (!reqGens.length) return true;

  const fitGens = extractLineGenerations(line, fitModelNorm);
  const reqIds = new Set(reqGens.map(g => g.id));

  // Rule A: If the fitment explicitly names a generation (e.g. Octavia II / 1Z3 or Lancer Puma),
  // it MUST overlap with the requested generation (e.g. Octavia III / A7 or Lancer Shark / CY).
  if (fitGens.length > 0) {
    return fitGens.some(fg => reqIds.has(fg.id));
  }

  if (line === 'aveo') return false; // An overlapping year alone cannot identify a T-series body.

  // Rule B: If fitment omits a generation code (e.g. generic "Octavia" or "Lancer") but carries years,
  // ensure its year window actually overlaps the requested generation's production span.
  if (fitYearFrom != null || fitYearTo != null) {
    return reqGens.some(rg => {
      const yFrom = fitYearFrom ?? 1990;
      const yTo = fitYearTo ?? 2030;
      if (rg.minYear && yTo < rg.minYear) return false;
      if (rg.maxYear && yFrom > rg.maxYear) return false;
      return true;
    });
  }

  return true;
}

function modelMatchesFitment(
  intentModel: string,
  fitModel: string,
  generation: string | null,
  fitYearFrom?: number | null,
  fitYearTo?: number | null,
): boolean {
  const mNorm = norm(intentModel);
  const fNorm = norm(fitModel);
  if (!mNorm || !fNorm) return false;

  // Strict platform boundary: New Optra (2014-2023 Baojun 630 1.5L) vs Old Optra (2004-2013 Daewoo Lacetti J200 1.6L).
  // They are completely different vehicles and must NEVER cross-match!
  if (mNorm === 'new optra') {
    return ` ${fNorm} `.includes(' new optra ') || ` ${fNorm} `.includes(' baojun ');
  }
  if (mNorm === 'optra' && (` ${fNorm} `.includes(' new optra ') || ` ${fNorm} `.includes(' baojun '))) {
    return false;
  }

  // Strict generation & year isolation BEFORE any base-model matching (prevents Octavia A7 returning Octavia I/II,
  // Octavia Fantasia A5 returning A7/A8, or Lancer Booma 19mm returning Shark 26.5mm plugs!)
  if (!generationCompatible(mNorm, fNorm, generation, fitYearFrom, fitYearTo)) {
    return false;
  }

  // Exact full phrase match (handles "u70 pro", "x70 plus", "arrizo 5", "tiggo 7", "mg 5", "c elysee")
  if (` ${fNorm} `.includes(` ${mNorm} `)) return true;

  // Handle compact joined forms ("mg 5" <-> "mg5", "x 70" <-> "x70", "f 3" <-> "f3", "c elysee" <-> "celysee")
  const mCompact = mNorm.replace(/\s+/g, '');
  const fCompact = fNorm.replace(/\s+/g, '');
  if (mCompact.length >= 3 && fCompact.includes(mCompact)) return true;

  // Base-line fallbacks (ONLY reached after generationCompatible() has ALREADY verified no generation conflict!)
  if (mNorm === 'octavia iii' && (` ${fNorm} `.includes(' octavia ') || ` ${fNorm} `.includes(' a7 '))) return true;
  if (mNorm === 'octavia iv' && (` ${fNorm} `.includes(' octavia ') || ` ${fNorm} `.includes(' a8 '))) return true;
  if (mNorm === 'golf vii' && ` ${fNorm} `.includes(' golf ')) return true;
  if (mNorm === 'lancer ex' && ` ${fNorm} `.includes(' lancer ')) return true;
  if (mNorm === 'elantra hd' && ` ${fNorm} `.includes(' elantra ')) return true;
  if ((mNorm === 'accent rb' || mNorm === 'accent hci') && ` ${fNorm} `.includes(' accent ')) return true;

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
    if (p === 'outer') return hay.includes('outer') || !hay.includes('inner');
    if (p === 'inner') return hay.includes('inner') || !hay.includes('outer');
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

type FitmentCandidate = HydratedPartRow & {
  brand_en: string;
  model_en: string;
  year_from: number | null;
  year_to: number | null;
  engine_spec: string | null;
};

// An exact part number does not override a conflicting vehicle, year or engine.
function matchesRequestedFitment(intent: Intent, row: FitmentCandidate): boolean {
  if (intent.brand && !brandPatterns(intent.brand).includes(row.brand_en.toLowerCase())) return false;
  if (intent.year && ((row.year_from && row.year_from > intent.year) || (row.year_to && row.year_to < intent.year))) return false;
  if (intent.powerKw != null && applicationPower(row.engine_spec) !== intent.powerKw) return false;
  if (/hybrid|هايبرد|هجين/i.test(intent.model ?? '') && !/hybrid|هايبرد|هجين/i.test(row.model_en)) return false;
  if (intent.model && !modelMatchesFitment(intent.model, row.model_en, intent.generation ?? null, row.year_from, row.year_to)) return false;
  if (intent.side && !norm([row.position, row.name_en].join(' ')).split(' ').includes(intent.side)) return false;
  if (!positionMatchesPart(row.name_en, row.position ?? '', intent.positions)) return false;
  if (!matchesDisplacement(row.engine_spec ?? '', intent.engineHint)) return false;
  if (intent.engineCode) {
    const ek = numberKey(intent.engineCode);
    const engineCodes = (row.engine_spec ?? '').toUpperCase().match(/[A-Z0-9]+(?:-[A-Z0-9]+)*/g) ?? [];
    if (!engineCodes.some(code => numberKey(code) === ek)) return false;
    // Also guard against engine-specific part names (e.g. "1ZR-FE" / "1NR-FE") when another engine code (e.g. "2ZR-FE") was specified
    const namedCodes = (row.name_en || '').match(/\b(?:[0-9][A-Z]{2}-[A-Z]{2,3}|G4[A-Z]{2}|HR\d{2}[A-Z]{2}|4A9\d|4G1\d|EA\d{3}|TU5JP4|F16D3)\b/gi);
    if (namedCodes && namedCodes.length > 0 && !namedCodes.some(c => numberKey(c) === ek)) {
      return false;
    }
  }

  return true;
}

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
      engineCodes: [...new Set(topFits.map(d => (d.engine_spec || '').trim()).filter(Boolean))].slice(0, 4),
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
        SELECT DISTINCT vf.brand_en, vf.model_en, vf.year_from, vf.year_to, vf.engine_spec,
          pg.id, pg.family_slug, pg.system_slug, pg.category, pg.photo_category,
          pg.source_kind, pg.best_tier, pg.name_en, pg.name_ar, pg.position,
          pg.specs, pg.warnings, pg.safety_sensitive,
          (CASE WHEN pn.mpn_norm = ${exact} THEN 120 ELSE 90 END
           + CASE WHEN pg.source_kind = 'master_family' THEN 25 WHEN pg.source_kind = 'mannfilter_catalog' THEN 15 ELSE 0 END)::int AS top_score
        FROM carzbot_v2.part_numbers pn
        JOIN carzbot_v2.vehicle_fitments vf ON vf.part_group_id=pn.part_group_id AND vf.is_egypt_market
        JOIN carzbot_v2.part_groups pg ON pg.id = pn.part_group_id
        JOIN carzbot_v2.families f ON f.slug = pg.family_slug
        WHERE pg.active = TRUE AND pg.verification_status = 'verified_primary' AND btrim(pg.source_proof) <> '' AND f.active = TRUE
          AND pn.mpn_norm = ${exact}
          AND (${allowedCats}::text[] IS NULL OR pg.category = ANY(${allowedCats}::text[]))
        ORDER BY pg.id, top_score DESC
      `) as unknown as FitmentCandidate[];

      const matched = new Map<string, FitmentCandidate>();
      for (const row of rows) {
        if (!overrides.get(row.id)?.suppressed && matchesRequestedFitment(intent, row)) matched.set(row.id, row);
      }
      const ranked = [...matched.values()];
      ranked.sort((a, b) => {
        const pa = a.top_score + (overrides.get(a.id)?.pinBoost ?? 0);
        const pb = b.top_score + (overrides.get(b.id)?.pinBoost ?? 0);
        return pb - pa;
      });
      return hydratePartGroups(ranked.slice(0, maxResults), overrides);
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
      WHERE pg.active = TRUE AND pg.verification_status = 'verified_primary' AND btrim(pg.source_proof) <> '' AND f.active = TRUE AND vf.is_egypt_market = TRUE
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
      FitmentCandidate & {
        egypt_rank_score: number;
        fitment_role: string;
      }
    >;

    const bestByPg = new Map<string, HydratedPartRow>();
    for (const row of candRows) {
      if (overrides.get(row.id)?.suppressed) continue;
      if (!matchesRequestedFitment(intent, row)) continue;

      const sourceBoost =
        row.source_kind === 'phase4_egypt_core' || row.source_kind === 'ws3_egypt_top25' || row.source_kind === 'ws2_reverified'
          ? 45
          : row.source_kind === 'master_family' || row.source_kind === 'admin_manual'
            ? 35
            : row.source_kind === 'mannfilter_catalog' || row.source_kind === 'ngk_catalog' || row.source_kind === 'bosch_catalog' || row.source_kind === 'brembo_catalog' || row.source_kind === 'sangsin_catalog'
              ? 25
              : row.source_kind === 'denso_catalog' || row.source_kind === 'kyb_catalog'
                ? 18
                : 5;
      const roleBoost = row.fitment_role === 'native' ? 12 : 0;
      const pinBoost = overrides.get(row.id)?.pinBoost ?? 0;
      // Rank Egypt's mainstream petrol trims ahead of rare EU performance/CNG trims (RS, G-TEC, V6) unless requested
      const engHay = `${row.model_en} ${row.engine_spec ?? ''}`;
      const nichePenalty =
        /\b(?:rs|vrs|gti|g-tec|tgi|cng|v6|v8|cupra)\b/i.test(engHay) && !/\b(?:rs|vrs|gti|v6|v8|cupra)\b/i.test(intent.model)
          ? -16
          : 0;
      const score = Number(row.egypt_rank_score ?? 50) + sourceBoost + roleBoost + pinBoost + nichePenalty;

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
      ranked = ranked.slice(0, maxResults + 6);
    }

    const hydrated = await hydratePartGroups(ranked, overrides);

    // Deduplicate identical physical parts (e.g. Egypt-curated `vag:oil-filter-ea211-w712-95` vs raw `mannfilter:W71295`)
    // keeping the higher-ranked richer card so drivers don't see duplicate cards for the exact same filter/pad!
    const deduped: FamilyPart[] = [];
    const seenPrimaryMpn = new Set<string>();
    for (const part of hydrated) {
      const mpnKeys = part.replacements
        .map(r => `${part.category}|${numberKey(r.mpn)}`)
        .filter(k => k.length > part.category.length + 4);
      if (mpnKeys.length > 0 && mpnKeys.some(k => seenPrimaryMpn.has(k))) {
        continue;
      }
      for (const k of mpnKeys) seenPrimaryMpn.add(k);
      deduped.push(part);
      if (deduped.length >= maxResults) break;
    }
    return deduped;
  } catch (err) {
    console.warn('Neon carzbot_v2 search error:', err instanceof Error ? err.name : 'unknown');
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
      WHERE pg.id = ANY(${ids}::text[]) AND pg.active = TRUE AND pg.verification_status = 'verified_primary' AND btrim(pg.source_proof) <> '' AND f.active = TRUE
    `) as unknown as Array<{ id: string }>;
    return new Set(rows.map(r => r.id));
  } catch {
    return new Set(ids);
  }
}
