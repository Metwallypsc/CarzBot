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

// Models whose base name also exists as a pure petrol ICE car — require explicit EV/Hybrid/PHEV/DM-i cue so petrol queries never leak here!
const REQUIRES_ELECTRIFIED_CUE = new Set([
  'toyota-corolla-hybrid',
  'toyota-rav4-hybrid',
  'toyota-camry-hybrid',
  'toyota-corolla-cross-hybrid',
  'hyundai-tucson-hybrid',
  'mg-hs-phev',
  'mg-zs-ev',
  'mitsubishi-outlander-phev',
  'chery-tiggo-7-phev',
  'jetour-t2-idm',
  'jaecoo-j7-shs',
]);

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
  const hasElectrifiedCue =
    /(?:كهربا|هايبرد|هجين|بشحن|hybrid|electric|phev|hev|reev|ev\b|dm ?i|i ?dm|shs|e\+|ehs|v2l|شحن|شاحن|كابل|ادابتور|تحويل[ةه]|ccs2|gb ?t|type ?2|chademo|nacs)/iu.test(
      qNorm,
    );
  if (REQUIRES_ELECTRIFIED_CUE.has(m.slug) && !hasElectrifiedCue) return false;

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
  // Direct EV & PHEV model mentions across all 48 Egypt models
  const compactQ = qNorm.replace(/\s+/g, '');
  const EXTRA_TOKENS: Record<string, string[]> = {
    'vw-id4': ['id4', 'id 4', 'اي دي 4'],
    'vw-id6': ['id6', 'id 6', 'اي دي 6'],
    'vw-id3': ['id3', 'id 3', 'اي دي 3'],
    'vw-id5': ['id5', 'id 5', 'اي دي 5'],
    'byd-atto-3': ['atto 3', 'yuan plus', 'اتو 3', 'يوان بلس'],
    'byd-dolphin': ['دولفين', 'dolphin'],
    'byd-seagull': ['سيجال', 'seagull', 'dolphin mini', 'دولفين ميني'],
    'byd-song-plus': ['سونج بلس', 'song plus', 'song plus dmi'],
    'byd-qin-plus-dmi': ['تشين بلس', 'كين بلس', 'qin plus', 'qin'],
    'byd-destroyer-05-dmi': ['ديستروير 05', 'شازور', 'destroyer 05', 'chazor'],
    'byd-seal-u-dmi': ['سيل u', 'سيليون 6', 'seal u', 'sealion 6'],
    'byd-han-ev': ['هان', 'تانج', 'han ev', 'tang ev'],
    'mg4-ev': ['mg4', 'mg 4', 'ام جي 4'],
    'mg-zs-ev': ['zs ev', 'زد اس كهرباء'],
    'mg-hs-phev': ['hs phev', 'ehs', 'mg hs هايبرد'],
    'mitsubishi-outlander-phev': ['outlander phev', 'اوتلاندر هايبرد', 'اوتلاندر phev'],
    'bmw-330e-phev': ['330e', 'x5 45e', '530e'],
    'mercedes-c300e-glc300e': ['c300e', 'e300e', 'glc300e'],
    'mercedes-eqa': ['eqa', 'eqb'],
    'mercedes-eqe': ['eqe', 'eqs'],
    'jetour-t2-idm': ['t2 idm', 'shanhai t2', 'جيتور t2 هايبرد'],
    'jaecoo-j7-shs': ['j7 shs', 'جايكو هايبرد', 'tiggo 8 e+'],
    'deepal-s07-reev': ['ديبال', 'deepal', 's07', 'l07'],
    'kia-ev6': ['ev6', 'ev 6', 'كيا ev6'],
    'hyundai-ioniq-5': ['ioniq 5', 'ايونيك 5'],
    'xiaomi-su7': ['su7', 'شاومي su7', 'xiaomi su7'],
    'dongfeng-box': ['دونج فينج بوكس', 'dongfeng box', 'nammi 01'],
    'gac-aion-y-plus': ['aion y', 'aion s', 'ايون y'],
    'toyota-corolla-hybrid': ['كورولا هايبرد', 'corolla hybrid'],
    'toyota-rav4-hybrid': ['راف 4 هايبرد', 'rav4 hybrid'],
    'toyota-camry-hybrid': ['كامري هايبرد', 'camry hybrid'],
    'toyota-corolla-cross-hybrid': ['كورولا كروس هايبرد', 'corolla cross hybrid', 'chr hybrid'],
    'hyundai-tucson-hybrid': ['توسان هايبرد', 'سبورتاج هايبرد', 'tucson hybrid', 'sportage hybrid'],
    'tesla-model-3': ['model 3', 'موديل 3'],
    'tesla-model-y': ['model y', 'موديل y'],
    'nissan-leaf': ['leaf', 'ليف'],
    'zeekr-001': ['zeekr', 'زيكر'],
    'xpeng-g6': ['xpeng', 'اكس بنج'],
  };
  const slugTokens = [
    m.slug.replace(/-/g, ' '),
    cleanModel,
    ...(EXTRA_TOKENS[m.slug] ?? []),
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
    // Extract OEM / aftermarket codes like "1EA 819 669", "CUK 36 006", "G92DH-02050", "472ZQA-1017100", "UM022-CH270", "G 052 527 A2"
    const stripped = b.replace(/\([^)]*\)/g, ' ');
    const afterPrefix = stripped
      .replace(
        /^(?:MANN-FILTER|VAG OEM|SAIC\s*\/\s*MG OE[M]?|MG Genuine|Toyota Genuine|BYD OEM|BYD Genuine|Tesla OEM|Tesla Genuine|MAHLE|BMW OE|Mercedes OE|Mitsubishi OE|Hyundai\/Kia Genuine|Hyundai\/Kia OE[M]?|VW\s*\/\s*Audi Genuine|VW Genuine|Castrol|Yuasa|PURFLUX|Hankook\s*\/\s*AtlasBX)\s+/i,
        '',
      )
      .trim();
    const compact = afterPrefix.replace(/[^a-z0-9]/gi, '').toUpperCase();
    if (compact.length >= 6 && /\d/.test(compact)) codes.push(compact);
    for (const m of b.matchAll(/\b[A-Z0-9]{1,}[-\s/]?[A-Z0-9]{2,}(?:[-\s/]?[A-Z0-9]{1,})*\b/gi)) {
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
  if (intent.compareWith || intent.brand && intent.model && intent.exactNumber) return [];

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
    /(?:كهربا|هايبرد|هجين|شحن|شاحن|كابل|ادابتور|تحويل[ةه]|تفريغ|v2l|ccs2|ccs|gb ?t|type ?2|type ?1|chademo|nacs|wallbox|hybrid|electric|ev\b|phev|hev|reev|dm ?i|bsc ?2|bot ?383|id ?[3456]|atto|dolphin|seagull|song plus|qin plus|destroyer 05|seal u|ioniq|ev6|bz4x|enyaq|zeekr|xpeng|tesla|deepal|su7|aion|330e|c300e|outlander phev)/iu.test(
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

    // A BEV/PHEV nameplate alone cannot identify a combustion-engine filter.
    // Give a variant-specific verification step without publishing an unproven MPN.
    if (wantsOnlyCategory === 'oil_filter' && !intent.unresolvedVehicle &&
        /(?:\bdm ?i\b|\bphev\b|هايبرد|هجين)/iu.test(qNorm) &&
        ['BEV_PHEV', 'PHEV'].includes(primary.powertrain)) {
      return [{
        id: 'ev-maintenance:' + primary.slug,
        kind: 'vehicle_ev_guide',
        titleAr: primary.nameAr + ' · تحقق من فلتر الزيت',
        titleEn: primary.make + ' ' + primary.model + ' · Verify oil filter',
        subtitleAr: 'لم نتحقق من رقم الفلتر لهذه النسخة. طابق كود محرك البنزين ورقم الفلتر القديم مع كتالوج الوكيل باستخدام رقم الشاسيه.',
        subtitleEn: 'No verified filter number for this variant. Have the dealer match the petrol engine code and old filter against the VIN.',
        safetyNoteAr: 'هذه الإرشادات للنسخة الهجينة القابلة للشحن فقط. لا تنطبق على السيارة الكهربائية بالكامل.',
        safetyNoteEn: 'Only for the plug-in hybrid. Excludes the battery-electric version.',
        category: 'ev_vehicle', standard: null, powerRating: null, portBadgeAr: null, portBadgeEn: null,
        specs: [], brands: [], compatibleCars: [], sourceUrl: '',
      }];
    }
    if (!wantsOnlyCategory || EV_CATEGORIES.has(wantsOnlyCategory)) {
      const badge = portBadge(primary.egyptPortMode);
      const specs: { labelAr: string; labelEn: string; value: string }[] = [];
      if (primary.batteryKwh) specs.push({ labelAr: 'البطارية', labelEn: 'Battery', value: `${primary.batteryKwh} kWh${primary.chemistry ? ` (${primary.chemistry})` : ''}` });
      if (primary.rangeKm) specs.push({ labelAr: 'المدى', labelEn: 'Range', value: `${primary.rangeKm} km (${primary.rangeCycle ?? 'WLTP'})` });
      if (primary.acMaxKw) specs.push({ labelAr: 'شحن AC', labelEn: 'AC Max', value: `${primary.acMaxKw} kW` });
      if (primary.dcMaxKw) specs.push({ labelAr: 'شحن سريع DC', labelEn: 'DC Fast', value: `${primary.dcMaxKw} kW` });

      const ptLabel = primary.powertrain === 'BEV_PHEV' ? 'EV / PHEV' : primary.powertrain;
      const enDisplay = primary.model.toLowerCase().startsWith(primary.make.toLowerCase())
        ? primary.model
        : `${primary.make} ${primary.model}`;
      out.push({
        id: `ev-vehicle:${primary.slug}`,
        kind: 'vehicle_ev_guide',
        titleAr: `${primary.nameAr} (${ptLabel})`,
        titleEn: `${enDisplay} (${ptLabel})`,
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
      // Scope model, port and accessory to the same car shown in the profile.
      if (!item.compatibleModels.includes(primary.slug)) continue;
      if (item.appliesToPortModes.length && !item.appliesToPortModes.includes(primary.egyptPortMode)) continue;
      if (['ccs2', 'ccs2_or_nacs'].includes(primary.egyptPortMode) &&
          /adapter|cable/.test(item.category) && /gb[\/ _-]?t/i.test(item.id + ' ' + item.standard)) continue;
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
      ((qNorm.includes('gbt') || qNorm.includes('gb t')) && (hay.includes('gbt') || hay.includes('gb t'))) ||
      (qNorm.includes('type 2') && hay.includes('type 2')) ||
      (qNorm.includes('type 1') && hay.includes('type 1')) ||
      (qNorm.includes('chademo') && hay.includes('chademo')) ||
      (qNorm.includes('nacs') && hay.includes('nacs')) ||
      ((qNorm.includes('v2l') || qNorm.includes('تفريغ')) && item.system === 'charging_v2l') ||
      ((qNorm.includes('wallbox') || qNorm.includes('منزلي') || qNorm.includes('حائط')) && item.category === 'ev_home_charger') ||
      (qNorm.includes('سريع') && item.category === 'ev_dc_adapter') ||
      ((qNorm.includes('بطارية') || qNorm.includes('12v') || qNorm.includes('16v') || qNorm.includes('lfp')) && item.system === 'ev_batteries') ||
      ((qNorm.includes('bsc') || qNorm.includes('تبريد') || qNorm.includes('bot 383') || qNorm.includes('ehs')) && item.system === 'ev_fluids_brakes') ||
      ((qNorm.includes('كابل') || qNorm.includes('ادابتور') || qNorm.includes('تحويل')) && item.system.startsWith('charging_'))
    ) {
      pushItem(item);
    }
  }
  return out;
}
