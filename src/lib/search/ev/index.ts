import evData from './egypt-ev-data.json';
import { canonicalBrand, norm, type Intent } from '../intent';

export type EvPortMode =
  | 'gbt_or_ccs2'
  | 'gbt_only'
  | 'ccs2'
  | 'ccs2_or_nacs'
  | 'chademo_type1_or_type2'
  | 'type2_or_gbt'
  | 'self_charging_hev';

export type EvVehicleModel = {
  slug: string;
  make: string;
  model: string;
  nameAr: string;
  powertrain: 'BEV' | 'PHEV' | 'HEV' | 'BEV_PHEV';
  years: string;
  batteryKwh: number | null;
  chemistry: string | null;
  acMaxKw: number | null;
  dcMaxKw: number | null;
  voltageClass: string | null;
  rangeKm: number | null;
  rangeCycle: string | null;
  egyptPortMode: EvPortMode;
  ports: string[];
  egyptNoteAr: string;
  egyptNoteEn: string;
  cabinFilterId: string | null;
  hvFilterId: string | null;
  source: string;
};

export type EvPartOrAdapter = {
  id: string;
  category: string;
  system: string;
  nameAr: string;
  nameEn: string;
  plainExplanationAr: string;
  plainExplanationEn: string;
  standard: string;
  powerRating: string;
  safetyNoteAr: string;
  safetyNoteEn: string;
  appliesToPortModes: string[];
  compatibleModels: string[];
  brands: string[];
  sourceUrl: string;
};

export type EvCatalogData = {
  metadata: {
    source: string;
    sourceUrl: string;
    license: string;
    totalOpenEvRecords: number;
    egyptModelsCount: number;
    partsAndAdaptersCount: number;
  };
  models: EvVehicleModel[];
  items: EvPartOrAdapter[];
};

export type EvSearchMatch = {
  id: string;
  kind: 'vehicle_ev_guide' | 'ev_part_or_adapter';
  titleAr: string;
  titleEn: string;
  subtitleAr: string;
  subtitleEn: string;
  standard: string | null;
  powerRating: string | null;
  safetyNoteAr: string;
  safetyNoteEn: string;
  category: string;
  portBadgeAr: string | null;
  portBadgeEn: string | null;
  specs: { labelAr: string; labelEn: string; value: string }[];
  brands: string[];
  compatibleCars: { brand: string; model: string; year: string }[];
  sourceUrl: string;
};

const CATALOG = evData as unknown as EvCatalogData;

const MODEL_BY_SLUG = new Map(CATALOG.models.map(m => [m.slug, m]));

const EV_CATEGORIES = new Set(['ev_dc_adapter', 'ev_ac_cable', 'ev_home_charger', 'hv_battery_filter']);

export function getEvCatalog(): EvCatalogData {
  return CATALOG;
}

export function evVehicleNames(): { brand: string; model: string }[] {
  return CATALOG.models.map(m => ({
    brand: m.make,
    model: m.model.replace(/\s*\([^)]*\)\s*/g, '').split('/')[0].trim(),
  }));
}

export function portBadge(mode: EvPortMode): { ar: string; en: string } {
  switch (mode) {
    case 'gbt_only':
      return { ar: 'منفذ GB/T صيني (AC + DC)', en: 'China GB/T Port (AC + DC)' };
    case 'gbt_or_ccs2':
      return { ar: 'صيني GB/T أو أوروبي CCS2 (راجع الفيشة)', en: 'China GB/T or EU CCS2 (check port)' };
    case 'ccs2':
      return { ar: 'أوروبي Type 2 + CCS2 (مباشر في مصر)', en: 'EU Type 2 + CCS2 (Direct in Egypt)' };
    case 'ccs2_or_nacs':
      return { ar: 'أوروبي CCS2 أو أمريكي NACS', en: 'EU CCS2 or US NACS' };
    case 'chademo_type1_or_type2':
      return { ar: 'CHAdeMO + Type 1 / Type 2', en: 'CHAdeMO + Type 1 / Type 2' };
    case 'type2_or_gbt':
      return { ar: 'هايبرد PHEV · شحن AC (Type 2 / GB/T)', en: 'PHEV · AC Charging (Type 2 / GB/T)' };
    case 'self_charging_hev':
      return { ar: 'هايبرد ذاتية الشحن (لا تحتاج كابل)', en: 'Self-Charging Hybrid (No plug needed)' };
  }
}

function modelMatchesQuery(m: EvVehicleModel, qNorm: string, intent: Intent): boolean {
  const brandNorm = norm(canonicalBrand(m.make));
  const cleanModel = norm(m.model.replace(/\s*\([^)]*\)\s*/g, '').split('/')[0]);
  const fullNorm = norm(`${m.make} ${m.model} ${m.nameAr}`);

  if (intent.brand && intent.model) {
    const ib = norm(canonicalBrand(intent.brand));
    const im = norm(intent.model);
    if (ib === brandNorm && (cleanModel === im || fullNorm.includes(im) || im.includes(cleanModel))) {
      return true;
    }
  }
  // Direct EV model mentions like "id4", "id 4", "id6", "atto 3", "yuan plus", "dolphin", "seagull", "song plus", "mg4", "ioniq 5", "corolla hybrid"
  const compactQ = qNorm.replace(/\s+/g, '');
  const slugTokens = [
    m.slug.replace(/-/g, ' '),
    cleanModel,
    m.slug === 'vw-id4' ? 'id4' : '',
    m.slug === 'vw-id4' ? 'اي دي 4' : '',
    m.slug === 'vw-id6' ? 'id6' : '',
    m.slug === 'vw-id6' ? 'اي دي 6' : '',
    m.slug === 'vw-id3' ? 'id3' : '',
    m.slug === 'byd-atto-3' ? 'atto 3' : '',
    m.slug === 'byd-atto-3' ? 'yuan plus' : '',
    m.slug === 'byd-atto-3' ? 'اتو 3' : '',
    m.slug === 'byd-dolphin' ? 'دولفين' : '',
    m.slug === 'byd-seagull' ? 'سيجال' : '',
    m.slug === 'byd-song-plus' ? 'سونج بلس' : '',
    m.slug === 'mg4-ev' ? 'mg4' : '',
    m.slug === 'mg4-ev' ? 'mg 4' : '',
    m.slug === 'mg-zs-ev' ? 'zs ev' : '',
    m.slug === 'toyota-corolla-hybrid' ? 'كورولا هايبرد' : '',
    m.slug === 'toyota-rav4-hybrid' ? 'راف 4 هايبرد' : '',
    m.slug === 'toyota-camry-hybrid' ? 'كامري هايبرد' : '',
    m.slug === 'tesla-model-3' ? 'model 3' : '',
    m.slug === 'tesla-model-y' ? 'model y' : '',
    m.slug === 'hyundai-ioniq-5' ? 'ioniq 5' : '',
    m.slug === 'nissan-leaf' ? 'leaf' : '',
  ].filter(Boolean);

  return slugTokens.some(tok => {
    const t = norm(tok);
    if (t.length < 3) return false;
    return ` ${qNorm} `.includes(` ${t} `) || (t.length >= 4 && compactQ.includes(t.replace(/\s+/g, '')));
  });
}

function itemToMatch(item: EvPartOrAdapter): EvSearchMatch {
  const cars = item.compatibleModels
    .map(slug => MODEL_BY_SLUG.get(slug))
    .filter((m): m is EvVehicleModel => Boolean(m))
    .map(m => ({ brand: m.make, model: m.model, year: m.years }));

  return {
    id: item.id,
    kind: 'ev_part_or_adapter',
    titleAr: item.nameAr,
    titleEn: item.nameEn,
    subtitleAr: item.plainExplanationAr,
    subtitleEn: item.plainExplanationEn,
    standard: item.standard,
    powerRating: item.powerRating,
    safetyNoteAr: item.safetyNoteAr,
    safetyNoteEn: item.safetyNoteEn,
    category: item.category,
    portBadgeAr: item.standard,
    portBadgeEn: item.standard,
    specs: [
      { labelAr: 'المعيار', labelEn: 'Standard', value: item.standard },
      { labelAr: 'القدرة / المواصفة', labelEn: 'Spec / Rating', value: item.powerRating },
    ],
    brands: item.brands,
    compatibleCars: cars,
    sourceUrl: item.sourceUrl,
  };
}

function brandReferenceCodes(brands: string[]): string[] {
  const codes: string[] = [];
  for (const b of brands) {
    // Extract OEM / aftermarket codes like "1EA 819 669", "CUK 36 006", "G92DH-02050", "11263391"
    const stripped = b.replace(/\([^)]*\)/g, ' ');
    const afterPrefix = stripped.replace(/^(?:MANN-FILTER|VAG OEM|SAIC \/ MG OEM|Toyota Genuine|BYD OEM|Tesla OEM)\s+/i, '').trim();
    const compact = afterPrefix.replace(/[^a-z0-9]/gi, '').toUpperCase();
    if (compact.length >= 6 && /\d/.test(compact)) codes.push(compact);
    for (const m of stripped.matchAll(/\b[A-Z0-9]{2,}[-\s]?[A-Z0-9]{2,}(?:[-\s]?[A-Z0-9]{2,})?\b/gi)) {
      const tok = m[0].replace(/[^a-z0-9]/gi, '').toUpperCase();
      if (tok.length >= 6 && /\d/.test(tok)) codes.push(tok);
    }
  }
  return [...new Set(codes)];
}

/**
 * Search Egypt EV & Hybrid models, AC/DC charging cables & adapters, and verified EV/Hybrid filters.
 * Also supports direct mechanic OEM/aftermarket part-number lookup (e.g. "1EA 819 669", "CUK 20 060", "G92DH-02050").
 * Never interferes with regular ICE car queries (e.g. VGV, Jetour, Corolla petrol).
 */
export function searchEvGuide(rawQuery: string, intent: Intent): EvSearchMatch[] {
  if (intent.compareWith) return [];

  // Mechanic OEM / aftermarket part-number lookup for verified EV & Hybrid filters
  if (intent.exactNumber) {
    const target = intent.exactNumber.replace(/[^a-z0-9]/gi, '').toUpperCase();
    if (target.length < 6) return [];
    const matched = CATALOG.items.filter(item => brandReferenceCodes(item.brands).includes(target));
    return matched.map(itemToMatch);
  }

  const qNorm = norm(rawQuery);
  const asksEvTerm =
    EV_CATEGORIES.has(intent.category ?? '') ||
    /(?:كهربا|هايبرد|هجين|شحن|شاحن|كابل|ادابتور|تحويل[ةه]|ccs2|ccs|gb ?t|type ?2|type ?1|chademo|nacs|wallbox|hybrid|electric|ev\b|phev|hev|id ?[3456]|atto|dolphin|seagull|song plus|ioniq|bz4x|enyaq|zeekr|xpeng|tesla)/iu.test(
      qNorm,
    );

  const matchedModels = CATALOG.models.filter(m => modelMatchesQuery(m, qNorm, intent));
  if (!matchedModels.length && !asksEvTerm) return [];

  const out: EvSearchMatch[] = [];
  const seen = new Set<string>();

  const pushItem = (item: EvPartOrAdapter) => {
    if (seen.has(item.id)) return;
    seen.add(item.id);
    out.push(itemToMatch(item));
  };

  // 1) If user matched specific EV/Hybrid vehicle(s): return their EV profile + matching adapters/filters!
  if (matchedModels.length > 0) {
    const primary = matchedModels[0];
    const wantsOnlyCategory = intent.category;

    if (!wantsOnlyCategory || EV_CATEGORIES.has(wantsOnlyCategory)) {
      const badge = portBadge(primary.egyptPortMode);
      const specs: { labelAr: string; labelEn: string; value: string }[] = [];
      if (primary.batteryKwh) specs.push({ labelAr: 'البطارية', labelEn: 'Battery', value: `${primary.batteryKwh} kWh${primary.chemistry ? ` (${primary.chemistry})` : ''}` });
      if (primary.rangeKm) specs.push({ labelAr: 'المدى', labelEn: 'Range', value: `${primary.rangeKm} km (${primary.rangeCycle ?? 'WLTP'})` });
      if (primary.acMaxKw) specs.push({ labelAr: 'شحن AC', labelEn: 'AC Max', value: `${primary.acMaxKw} kW` });
      if (primary.dcMaxKw) specs.push({ labelAr: 'شحن سريع DC', labelEn: 'DC Fast', value: `${primary.dcMaxKw} kW` });

      out.push({
        id: `ev-vehicle:${primary.slug}`,
        kind: 'vehicle_ev_guide',
        titleAr: `${primary.nameAr} (${primary.powertrain})`,
        titleEn: `${primary.make} ${primary.model} (${primary.powertrain})`,
        subtitleAr: primary.egyptNoteAr,
        subtitleEn: primary.egyptNoteEn,
        standard: primary.ports.length ? primary.ports.join(' · ').toUpperCase() : null,
        powerRating: primary.voltageClass,
        safetyNoteAr: `مصدر المواصفات: ${primary.source}`,
        safetyNoteEn: `Specification source: ${primary.source}`,
        category: 'ev_vehicle',
        portBadgeAr: badge.ar,
        portBadgeEn: badge.en,
        specs,
        brands: [],
        compatibleCars: [],
        sourceUrl: CATALOG.metadata.sourceUrl,
      });
    }

    for (const item of CATALOG.items) {
      const fitsModel = matchedModels.some(m => item.compatibleModels.includes(m.slug));
      if (!fitsModel) continue;
      if (wantsOnlyCategory && item.category !== wantsOnlyCategory) continue;
      pushItem(item);
    }
    return out;
  }

  // 2) Generic EV adapter / cable / charger / HV filter search (no specific car named)
  for (const item of CATALOG.items) {
    if (intent.category && item.category === intent.category) {
      pushItem(item);
      continue;
    }
    const hay = norm(`${item.nameAr} ${item.nameEn} ${item.standard} ${item.plainExplanationAr}`);
    if (
      (qNorm.includes('ccs') && hay.includes('ccs')) ||
      (qNorm.includes('gbt') && hay.includes('gbt')) ||
      (qNorm.includes('type 2') && hay.includes('type 2')) ||
      (qNorm.includes('chademo') && hay.includes('chademo')) ||
      (qNorm.includes('nacs') && hay.includes('nacs')) ||
      (qNorm.includes('منزلي') && item.category === 'ev_home_charger') ||
      (qNorm.includes('سريع') && item.category === 'ev_dc_adapter') ||
      ((qNorm.includes('كابل') || qNorm.includes('ادابتور') || qNorm.includes('تحويل')) && item.system.startsWith('charging_'))
    ) {
      pushItem(item);
    }
  }
  return out;
}
