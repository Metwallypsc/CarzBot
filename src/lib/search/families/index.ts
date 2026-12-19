import vgvData from './vgv.json';
import vgvOwnerReportsData from './vgv-owner-reports.json';
import partPhotosData from '../part-photos.json';
import { norm, numberKey, type Intent } from '../intent';
import type { FamilyDatabase, FamilyPart, OwnerReport, PhotoCredit } from './types';

// Reusable Car Family Registry.
// To add a new car family (e.g. Chery, Jetour, MG, Hyundai-Kia, VAG, Toyota),
// drop its compiled JSON into ./families/<slug>.json and register it here.
const FAMILIES: Record<string, FamilyDatabase> = {
  vgv: vgvData as unknown as FamilyDatabase,
};

const OWNER_REPORTS: Record<string, OwnerReport[]> = {
  vgv: vgvOwnerReportsData as unknown as OwnerReport[],
};

export function getFamilyOwnerReports(slug: string): OwnerReport[] {
  return OWNER_REPORTS[slug.toLowerCase()] ?? [];
}

const PART_PHOTOS = partPhotosData as Record<string, PhotoCredit>;

export function listFamilies(): FamilyDatabase['family'][] {
  return Object.values(FAMILIES).map(f => f.family);
}

export function getFamily(slug: string): FamilyDatabase | null {
  return FAMILIES[slug.toLowerCase()] ?? null;
}

export function getPartCategoryPhoto(category: string): PhotoCredit | null {
  if (!category) return null;
  if (PART_PHOTOS[category]) return PART_PHOTOS[category];
  // Friendly fallback aliases so every automotive category resolves to a real photo
  const alias: Record<string, string> = {
    drive_belt_tensioner: 'drive_belt',
    belt: 'drive_belt',
    starter: 'starter_motor',
    drain_plug_seal: 'oil_filter',
    drain_plug: 'oil_filter',
    copper_gasket: 'oil_filter',
    filter_element: 'oil_filter',
    transmission_filter: 'oil_filter',
    clutch_disc: 'clutch_kit',
    tie_rod: 'stabilizer_link',
    brake_caliper: 'brake_pad',
    abs_sensor: 'brake_disc',
    catalyst_bracket: 'catalytic_converter',
    gpr_assembly: 'catalytic_converter',
    key_battery: 'battery',
    fog_bulb: 'headlamp_bulb',
    indicator_bulb: 'headlamp_bulb',
    rear_indicator_bulb: 'headlamp_bulb',
    reverse_bulb: 'headlamp_bulb',
    rear_fog_bulb: 'headlamp_bulb',
    plate_bulb: 'headlamp_bulb',
    upper_stop_bulb: 'headlamp_bulb',
    boot_bulb: 'headlamp_bulb',
    headlamp: 'headlamp_bulb',
    tail_lamp: 'headlamp_bulb',
    daytime_running_light: 'headlamp_bulb',
    brake_fluid: 'transmission_fluid',
    coolant_fluid: 'transmission_fluid',
    service_fluids: 'transmission_fluid',
    engine_sensor: 'oxygen_sensor',
    coolant_sensor: 'thermostat',
    fuel_injector: 'fuel_filter',
    fuel_pump: 'fuel_filter',
    radiator: 'water_pump',
    intercooler: 'water_pump',
    cooling_fan: 'water_pump',
    ac_compressor: 'alternator',
    condenser: 'water_pump',
    turbocharger: 'timing_chain',
    head_gasket: 'timing_chain',
    piston_ring: 'timing_chain',
    engine_valves: 'timing_chain',
    engine_mount: 'control_arm',
    cv_joint: 'wheel_bearing',
    steering_rack: 'stabilizer_link',
    crank_cam_sensor: 'oxygen_sensor',
    driveshaft: 'wheel_bearing',
    body_panel: 'wiper',
    bumper: 'wiper',
    door_assembly: 'wiper',
    fender: 'wiper',
  };
  const mapped = alias[category];
  return mapped ? PART_PHOTOS[mapped] ?? null : null;
}

export function familyVehicleNames(): { brand: string; model: string }[] {
  const out: { brand: string; model: string }[] = [];
  for (const fam of Object.values(FAMILIES)) {
    const brand = fam.family.brand;
    for (const m of fam.models) {
      const clean = m.name.replace(new RegExp(`^(?:Sinotruk\\s+)?${brand}\\s+`, 'i'), '').replace(/\s*\([^)]*\)\s*/g, '').trim();
      out.push({ brand, model: clean });
    }
  }
  return out;
}

export function getFamilyPartById(id: string): { family: FamilyDatabase; part: FamilyPart } | null {
  for (const fam of Object.values(FAMILIES)) {
    const found = fam.parts.find(p => p.id === id);
    if (found) return { family: fam, part: found };
  }
  return null;
}

function modelToSlug(model: string | null): string | null {
  if (!model) return null;
  const s = model.toLowerCase().trim();
  if (s === 'u70') return 'u70';
  if (s === 'u70 pro') return 'u70-pro';
  if (s === 'u70 pro plus' || s === 'u70p plus') return 'u70-pro-plus';
  if (s === 'u70 plus') return 'u70-plus';
  if (s === 'u75') return 'u75';
  if (s === 'u75 plus') return 'u75-plus';
  if (s === 'vx7') return 'vx7';
  if (s === 'bolden s6' || s === 'bolden commercial') return 'bolden-s6';
  if (s === 'bolden s7' || s === 'bolden passenger') return 'bolden-s7';
  if (s === 'bolden s9' || s === 'bolden off road') return 'bolden-s9';
  if (s === 'f16') return 'f16';
  if (s === 'tx7') return 'tx7';
  return s.replace(/\s+/g, '-');
}

const EARLIEST_YEAR: Record<string, number> = {
  u70: 2019,
  'u70-pro': 2021,
  'u70-pro-plus': 2025,
  'u70-plus': 2025,
  u75: 2021,
  'u75-plus': 2021,
  vx7: 2022,
  'bolden-s6': 2024,
  'bolden-s7': 2024,
  'bolden-s9': 2024,
  f16: 2023,
};

function matchesCategory(part: FamilyPart, intentCategory: string | null): boolean {
  if (!intentCategory) return true;
  if (part.category === intentCategory) return true;
  if (intentCategory === 'engine_assembly') {
    return ['belt', 'timing_chain', 'turbocharger', 'head_gasket', 'engine_mount', 'water_pump', 'thermostat'].includes(part.category);
  }
  const groups: Record<string, string[]> = {
    headlamp_bulb: ['headlamp_bulb', 'fog_bulb', 'indicator_bulb', 'rear_indicator_bulb', 'reverse_bulb', 'rear_fog_bulb', 'plate_bulb', 'upper_stop_bulb', 'boot_bulb', 'headlamp'],
    drain_plug: ['drain_plug', 'drain_plug_seal', 'copper_gasket'],
    belt: ['belt', 'drive_belt_tensioner'],
    clutch_kit: ['clutch_kit', 'clutch_disc'],
    transmission_fluid: ['transmission_fluid', 'transmission_filter', 'gearbox'],
    catalytic_converter: ['catalytic_converter', 'catalyst_bracket', 'gpr_assembly'],
    tie_rod: ['tie_rod', 'control_arm', 'shock_absorber', 'wheel_bearing'],
    coolant_fluid: ['coolant_fluid', 'service_fluids'],
    brake_fluid: ['brake_fluid', 'service_fluids'],
  };
  for (const [, members] of Object.entries(groups)) {
    if (members.includes(intentCategory) && members.includes(part.category)) {
      if (intentCategory === 'headlamp_bulb' || intentCategory === 'fog_bulb' || intentCategory === 'indicator_bulb') {
        const text = `${part.nameEn} ${part.position}`.toLowerCase();
        if (intentCategory === 'fog_bulb') return text.includes('fog');
        if (intentCategory === 'indicator_bulb') return text.includes('indicator') || text.includes('turn signal');
        return text.includes('headlamp') || text.includes('headlight') || text.includes('h7');
      }
      return true;
    }
  }
  return false;
}

function matchesPosition(part: FamilyPart, positions: string[] | undefined): boolean {
  if (!positions?.length) return true;
  const hay = `${part.nameEn} ${part.position}`.toLowerCase();
  return positions.every(pos => {
    const p = pos.toLowerCase();
    if (p === 'front') return hay.includes('front') || (!hay.includes('rear') && !hay.includes('back'));
    if (p === 'rear') return hay.includes('rear') || hay.includes('back');
    if (p === 'driver' || p === 'left') return hay.includes('driver') || hay.includes('left') || (!hay.includes('passenger') && !hay.includes('right'));
    if (p === 'passenger' || p === 'right') return hay.includes('passenger') || hay.includes('right') || (!hay.includes('driver') && !hay.includes('left'));
    return true;
  });
}

function matchesEngine(part: FamilyPart, intent: Intent): boolean {
  if (intent.engineCode) {
    if (!part.engineCodes.length) return true;
    const target = numberKey(intent.engineCode);
    return part.engineCodes.some(c => numberKey(c).includes(target) || target.includes(numberKey(c)));
  }
  if (intent.engineHint) {
    const disp = intent.engineHint.match(/\d+\.\d/)?.[0];
    if (!disp) return true;
    const text = `${part.nameEn} ${part.engineCodes.join(' ')} ${part.specs}`.toLowerCase();
    if (disp === '2.0') {
      if ((text.includes('1.5t') || text.includes('tle4g15') || text.includes('jl473') || text.includes('4j15')) && !text.includes('2.0')) return false;
    }
    if (disp === '1.5') {
      if ((text.includes('2.0t') || text.includes('hy4c20') || text.includes('wp2h')) && !text.includes('1.5')) return false;
    }
  }
  return true;
}

/**
 * Search across all registered Car Family Databases.
 * Strictly honors unresolvedVehicle boundaries, exact number matches, model/engine/axle scoping,
 * and cross-brand donor comparisons (European, Chinese, Japanese/Korean, American).
 */
export function searchFamilies(intent: Intent, rawQuery: string): FamilyPart[] {
  if (intent.mode === 'unknown' || intent.unresolvedVehicle || intent.chooseFilter) return [];

  const qNorm = norm(rawQuery);
  const exact = intent.exactNumber;

  const results: { score: number; part: FamilyPart }[] = [];

  for (const fam of Object.values(FAMILIES)) {
    const famBrand = fam.family.brand.toLowerCase();
    const isTargetFamily = intent.brand?.toLowerCase() === famBrand;
    const isCompareFamily = intent.compareWith?.brand?.toLowerCase() === famBrand;

    // 1) Exact part number / OEM number / aftermarket MPN search (works across ANY brand query)
    if (exact) {
      for (const part of fam.parts) {
        const oemHit = part.oemNumbers.some(o => numberKey(o) === exact);
        const repHit = part.replacements.some(r => numberKey(r.mpn) === exact || numberKey(r.brand + r.mpn) === exact);
        const donorHit = part.donors.some(d => numberKey(d.sharedNumber) === exact);
        if (oemHit || repHit || donorHit) {
          if (intent.category && !matchesCategory(part, intent.category)) continue;
          const slug = isTargetFamily ? modelToSlug(intent.model) : null;
          if (slug && !part.vgvModels.includes(slug)) continue;
          results.push({ score: oemHit ? 100 : repHit ? 90 : 70, part });
        }
      }
      continue;
    }

    // 2) Cross-brand comparison (e.g. "VGV U75 Plus vs Audi Q5" or "VGV U70 Pro vs Hyundai Elantra")
    if (intent.compareWith && (isTargetFamily || isCompareFamily)) {
      const famSide = isTargetFamily ? intent : intent.compareWith;
      const otherSide = isTargetFamily ? intent.compareWith : intent;
      const slug = modelToSlug(famSide.model);
      const otherBrand = norm(otherSide.brand ?? '');
      const otherModel = norm(otherSide.model ?? '');
      for (const part of fam.parts) {
        if (slug && !part.vgvModels.includes(slug)) continue;
        if (intent.category && !matchesCategory(part, intent.category)) continue;
        const matchingDonors = part.donors.filter(d => {
          const db = norm(d.brand);
          const dm = norm(d.model);
          const brandOk = !otherBrand || db.includes(otherBrand) || otherBrand.includes(db);
          const modelOk = !otherModel || dm.includes(otherModel) || otherModel.includes(dm);
          return brandOk && modelOk;
        });
        if (matchingDonors.length) {
          results.push({
            score: 85 + matchingDonors.length,
            part: { ...part, donors: matchingDonors },
          });
        }
      }
      continue;
    }

    // 3) Vehicle or part search — works BOTH for the family's own models AND bidirectionally for any connected cross-brand donor car!
    if (!intent.model) continue;

    if (isTargetFamily) {
      const slug = modelToSlug(intent.model);
      if (!slug) continue;

      // Respect earliest model year (never match 2020 for a 2024 Bolden or 2025 U70 Plus)
      if (intent.year && EARLIEST_YEAR[slug] && intent.year < EARLIEST_YEAR[slug]) continue;

      for (const part of fam.parts) {
        if (!part.vgvModels.includes(slug)) continue;
        if (!matchesCategory(part, intent.category)) continue;
        if (!matchesPosition(part, intent.positions)) continue;
        if (!matchesEngine(part, intent)) continue;

        let score = 50;
        if (intent.category && part.category === intent.category) score += 30;
        if (part.replacements.length > 0) score += Math.min(15, part.replacements.length);
        if (part.donors.length > 0) score += Math.min(10, part.donors.length);
        const text = norm(`${part.nameEn} ${part.nameAr} ${part.specs} ${part.oemNumbers.join(' ')}`);
        for (const tok of qNorm.split(' ')) {
          if (tok.length >= 3 && text.includes(tok)) score += 3;
        }
        results.push({ score, part });
      }
      continue;
    }

    // 4) Bidirectional cross-brand donor lookup: e.g. "Audi Q5 oil filter", "Hyundai Elantra oil filter", "Changan CS55 Plus oil filter", "MG One air filter"
    if (intent.brand && intent.category) {
      const targetBrand = norm(intent.brand);
      const targetModel = norm(intent.model);
      for (const part of fam.parts) {
        if (!matchesCategory(part, intent.category)) continue;
        if (part.safetySensitive) continue; // Only surface non-safety cross-brand links automatically on non-family searches
        const matchedDonors = part.donors.filter(d => {
          if (d.tier !== 'manufacturer_catalog' && d.tier !== 'shared_oe_cross_ref') return false;
          const db = norm(d.brand);
          const dm = norm(d.model);
          const brandOk = db === targetBrand || db.split(' ').includes(targetBrand);
          const modelOk = dm === targetModel || (` ${dm} `).includes(` ${targetModel} `);
          return brandOk && modelOk;
        });
        if (matchedDonors.length) {
          results.push({ score: 65 + matchedDonors.length, part });
        }
      }
    }
  }

  // Deduplicate by part.id and sort highest relevance first
  const seen = new Set<string>();
  return results
    .sort((a, b) => b.score - a.score)
    .filter(r => {
      if (seen.has(r.part.id)) return false;
      seen.add(r.part.id);
      return true;
    })
    .map(r => r.part);
}

/**
 * Search separate, clearly badged Egypt community owner reports (PII-free).
 * Strictly isolated from official verified catalog hits & FamilyPart records.
 */
export function searchOwnerReports(intent: Intent, rawQuery: string): OwnerReport[] {
  if (
    intent.mode === 'unknown' ||
    intent.unresolvedVehicle ||
    intent.chooseFilter ||
    intent.needsVehicle ||
    intent.compareWith ||
    intent.oeIssuer
  ) {
    return [];
  }

  const exact = intent.exactNumber;
  const qNorm = norm(rawQuery);
  const out: OwnerReport[] = [];

  for (const [slug, reports] of Object.entries(OWNER_REPORTS)) {
    const fam = FAMILIES[slug];
    const famBrand = (fam?.family.brand ?? slug).toLowerCase();
    const isTargetFamily = intent.brand?.toLowerCase() === famBrand;

    if (exact) {
      for (const report of reports) {
        const hitRef =
          report.partRefs.some(ref => numberKey(ref).includes(exact)) ||
          report.alternatives.some(a => numberKey(`${a.brand} ${a.model}`).includes(exact));
        if (hitRef) out.push(report);
      }
      continue;
    }

    if (!isTargetFamily || !intent.model) continue;
    const modelSlug = modelToSlug(intent.model);
    if (!modelSlug) continue;
    if (intent.year && EARLIEST_YEAR[modelSlug] && intent.year < EARLIEST_YEAR[modelSlug]) continue;

    for (const report of reports) {
      if (!report.models.includes(modelSlug)) continue;
      if (intent.category) {
        const directMatch =
          report.category === intent.category ||
          report.relatedCategories.includes(intent.category);
        if (!directMatch) continue;
        // Respect axle position when searching specifically for front vs rear brake pads
        if (report.category === 'brake_pad' && intent.positions?.length) {
          const wantFront = intent.positions.includes('front');
          const wantRear = intent.positions.includes('rear');
          const filteredAlts = report.alternatives.filter(a => {
            const hay = `${a.model} ${a.statusAr} ${a.statusEn}`.toLowerCase();
            if (wantFront && !wantRear) return hay.includes('أمامي') || hay.includes('front');
            if (wantRear && !wantFront) return hay.includes('خلفي') || hay.includes('rear');
            return true;
          });
          out.push(filteredAlts.length ? { ...report, alternatives: filteredAlts } : report);
          continue;
        }
        out.push(report);
      } else if (intent.mode === 'vehicle') {
        out.push(report);
      } else if (qNorm.length >= 3) {
        const hay = norm(`${report.nameAr} ${report.nameEn} ${report.summaryAr}`);
        if (hay.includes(qNorm)) out.push(report);
      }
    }
  }

  return out;
}
