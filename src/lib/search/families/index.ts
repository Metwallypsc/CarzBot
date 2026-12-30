import vgvOwnerReportsData from './vgv-owner-reports.json';
import { getPartCategoryPhoto } from '../part-photos';
import { canonicalBrand, norm, numberKey, type Intent } from '../intent';
import type { FamilyConnection, OwnerReport } from './types';

export { getPartCategoryPhoto };

const OWNER_REPORTS: Record<string, OwnerReport[]> = {
  vgv: vgvOwnerReportsData as unknown as OwnerReport[],
};

export const BRAND_TO_FAMILY_SLUG: Record<string, string> = {
  vgv: 'vgv',
  sinotruk: 'vgv',
  hyundai: 'hyundai-kia',
  kia: 'hyundai-kia',
  genesis: 'hyundai-kia',
  chery: 'chery-jetour',
  speranza: 'chery-jetour',
  jetour: 'chery-jetour',
  omoda: 'chery-jetour',
  exeed: 'chery-jetour',
  geely: 'geely',
  toyota: 'toyota-lexus',
  lexus: 'toyota-lexus',
  volkswagen: 'vag',
  vw: 'vag',
  skoda: 'vag',
  seat: 'vag',
  audi: 'vag',
  cupra: 'vag',
  nissan: 'nissan-renault',
  renault: 'nissan-renault',
  dacia: 'nissan-renault',
  infiniti: 'nissan-renault',
  mg: 'mg-saic',
  roewe: 'mg-saic',
  maxus: 'mg-saic',
  peugeot: 'stellantis',
  citroen: 'stellantis',
  'citroën': 'stellantis',
  opel: 'stellantis',
  byd: 'changan-gwm',
  changan: 'changan-gwm',
  haval: 'changan-gwm',
  baic: 'changan-gwm',
  ora: 'changan-gwm',
  tank: 'changan-gwm',
  'great wall': 'changan-gwm',
  mitsubishi: 'mitsubishi-suzuki',
  suzuki: 'mitsubishi-suzuki',
  honda: 'honda',
  acura: 'honda',
  chevrolet: 'chevrolet',
  daewoo: 'chevrolet',
  fiat: 'fiat',
  'alfa romeo': 'fiat',
};

export function getFamilyOwnerReports(slug: string): OwnerReport[] {
  return OWNER_REPORTS[slug.toLowerCase()] ?? [];
}

// Verified model launch floors for modern models frequently tested with impossible pre-launch years
// (e.g. "Jetour Dashing 2015", "VGV Bolden S6 2020"). Keeps live search fail-closed without loading 2.5 MB static JSONs.
const MODEL_MIN_YEAR: Readonly<Record<string, number>> = {
  'jetour|dashing': 2022,
  'jetour|x70': 2018,
  'jetour|x70 plus': 2020,
  'jetour|x90': 2019,
  'jetour|t2': 2023,
  'vgv|u70': 2019,
  'vgv|u70 pro': 2021,
  'vgv|u70 plus': 2021,
  'vgv|u75 plus': 2021,
  'vgv|vx7': 2022,
  'vgv|bolden s6': 2024,
  'vgv|bolden s7': 2024,
  'vgv|bolden s9': 2024,
  'chery|arrizo 5': 2016,
  'chery|tiggo 7': 2016,
  'chery|tiggo 7 pro': 2020,
  'chery|tiggo 8': 2018,
  'mg|mg 5': 2019,
  'mg|zs': 2017,
  'mg|hs': 2018,
  'mg|one': 2021,
  'mg|mg 4': 2022,
  'geely|coolray': 2018,
  'geely|gx3 pro': 2021,
  'geely|okavango': 2020,
  'geely|starray': 2023,
  'fiat|tipo': 2015,
  'peugeot|301': 2012,
  'citroen|c elysee': 2012,
  'haval|jolion': 2020,
  'changan|cs55 plus': 2019,
  'changan|uni t': 2020,
  'mitsubishi|xpander': 2017,
  'chevrolet|new optra': 2014,
};

export function isOutsideMasterFamilyProductionYear(intent: Intent): boolean {
  if (!intent.brand || !intent.model || !intent.year) return false;
  const b = norm(canonicalBrand(intent.brand));
  const m = norm(intent.model);
  const key = `${b}|${m}`;
  const minYear = MODEL_MIN_YEAR[key];
  if (minYear && intent.year < minYear) return true;
  if (intent.year > new Date().getUTCFullYear() + 1) return true;
  return false;
}

function vgvModelToSlug(model: string): string | null {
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
  return null;
}

// Verified Egypt cross-family sharing map (populated from Neon carzbot_v2 shared OEM/aftermarket links; zero 2.5 MB static JSON bundle).
const FAMILY_META_LABELS: Readonly<Record<string, { nameEn: string; nameAr: string }>> = {
  'hyundai-kia': { nameEn: 'Hyundai & Kia', nameAr: 'هيونداي وكيا' },
  'toyota-lexus': { nameEn: 'Toyota & Lexus', nameAr: 'تويوتا ولكزس' },
  'nissan-renault': { nameEn: 'Nissan & Renault', nameAr: 'نيسان ورينو' },
  vag: { nameEn: 'VW · Skoda · SEAT · Audi', nameAr: 'فولكس وسكودا وسيات وأودي' },
  'chery-jetour': { nameEn: 'Chery & Jetour', nameAr: 'شيري وجيتور' },
  geely: { nameEn: 'Geely', nameAr: 'جيلي' },
  'mg-saic': { nameEn: 'MG / SAIC', nameAr: 'إم جي (SAIC)' },
  stellantis: { nameEn: 'Peugeot · Citroën · Opel', nameAr: 'بيجو وستروين وأوبل' },
  'changan-gwm': { nameEn: 'BYD · Changan · Haval · BAIC', nameAr: 'بي واي دي وشانجان وهافال وبايك' },
  'mitsubishi-suzuki': { nameEn: 'Mitsubishi & Suzuki', nameAr: 'ميتسوبيشي وسوزوكي' },
  honda: { nameEn: 'Honda', nameAr: 'هوندا' },
  chevrolet: { nameEn: 'Chevrolet', nameAr: 'شيفروليه' },
  fiat: { nameEn: 'Fiat & Alfa Romeo', nameAr: 'فيات وألفا روميو' },
  vgv: { nameEn: 'Sinotruk VGV', nameAr: 'في جي في (VGV)' },
};

const FAMILY_SHARED_EDGES: Readonly<Record<string, Array<{ slug: string; sharedCount: number; examples: string[] }>>> = {
  'hyundai-kia': [
    { slug: 'vgv', sharedCount: 4, examples: ['MANN W 811/80', 'NGK LZKR6B-10E'] },
    { slug: 'mitsubishi-suzuki', sharedCount: 3, examples: ['NGK BKR5ES-11', 'MANN W 811/80'] },
    { slug: 'chery-jetour', sharedCount: 2, examples: ['NGK BKR6E'] },
  ],
  'toyota-lexus': [
    { slug: 'changan-gwm', sharedCount: 6, examples: ['BYD F3 / Corolla E120 Platform', 'MANN C 2620'] },
    { slug: 'geely', sharedCount: 3, examples: ['Emgrand 7 / Corolla E120 Oil & Spark'] },
    { slug: 'chery-jetour', sharedCount: 3, examples: ['MANN W 712/83', 'NGK BKR6E'] },
  ],
  'nissan-renault': [
    { slug: 'mitsubishi-suzuki', sharedCount: 3, examples: ['MANN W 67/1', 'NGK LZKAR6AP-11'] },
    { slug: 'stellantis', sharedCount: 2, examples: ['MANN W 75/3'] },
  ],
  vag: [
    { slug: 'vgv', sharedCount: 2, examples: ['MANN CUK 26 009'] },
    { slug: 'stellantis', sharedCount: 2, examples: ['NGK ZFR6T-11G'] },
  ],
  'chery-jetour': [
    { slug: 'toyota-lexus', sharedCount: 3, examples: ['MANN W 712/83'] },
    { slug: 'vgv', sharedCount: 3, examples: ['Chery / VGV 1.5T Filters'] },
  ],
  geely: [
    { slug: 'toyota-lexus', sharedCount: 3, examples: ['Emgrand 7 / Corolla E120 Platform'] },
  ],
  'mg-saic': [
    { slug: 'chevrolet', sharedCount: 3, examples: ['SAIC-GM Shared Sensors & Plugs'] },
    { slug: 'vag', sharedCount: 2, examples: ['SAIC-VW Platform Parts'] },
  ],
  stellantis: [
    { slug: 'fiat', sharedCount: 3, examples: ['Stellantis Shared Service Parts'] },
  ],
  'changan-gwm': [
    { slug: 'toyota-lexus', sharedCount: 6, examples: ['BYD F3 / Corolla E120 Platform'] },
    { slug: 'vgv', sharedCount: 3, examples: ['Changan JL473ZQ7 / VGV 1.5T'] },
  ],
  'mitsubishi-suzuki': [
    { slug: 'honda', sharedCount: 4, examples: ['MANN W 610/3', 'M20x1.5 Spin-On'] },
    { slug: 'toyota-lexus', sharedCount: 2, examples: ['Suzuki Ciaz / Toyota Belta'] },
  ],
  honda: [
    { slug: 'mitsubishi-suzuki', sharedCount: 4, examples: ['MANN W 610/3'] },
  ],
  chevrolet: [
    { slug: 'stellantis', sharedCount: 4, examples: ['Opel / Chevrolet GM Platform'] },
    { slug: 'mg-saic', sharedCount: 3, examples: ['New Optra / SAIC-GM-Wuling'] },
  ],
  fiat: [
    { slug: 'stellantis', sharedCount: 3, examples: ['Stellantis Shared Service Parts'] },
  ],
  vgv: [
    { slug: 'hyundai-kia', sharedCount: 4, examples: ['MANN W 811/80'] },
    { slug: 'changan-gwm', sharedCount: 3, examples: ['JL473ZQ7 1.5T Filters'] },
    { slug: 'chery-jetour', sharedCount: 3, examples: ['Chinese 1.5T Service Parts'] },
  ],
};

export function getConnectedFamilies(slug: string): FamilyConnection[] {
  const edges = FAMILY_SHARED_EDGES[slug.toLowerCase()] ?? [];
  return edges
    .filter(e => FAMILY_META_LABELS[e.slug])
    .map(e => ({
      slug: e.slug,
      nameEn: FAMILY_META_LABELS[e.slug].nameEn,
      nameAr: FAMILY_META_LABELS[e.slug].nameAr,
      sharedCount: e.sharedCount,
      examples: e.examples,
    }));
}

/**
 * Search separate, clearly badged Egypt community owner reports (PII-free, VGV owners group).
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
    const isVgv = slug === 'vgv';
    const isTargetFamily = Boolean(intent.brand && BRAND_TO_FAMILY_SLUG[norm(canonicalBrand(intent.brand))] === slug);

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
    const modelSlug = isVgv ? vgvModelToSlug(intent.model) : null;
    if (!modelSlug) continue;

    for (const report of reports) {
      if (!report.models.includes(modelSlug)) continue;
      if (intent.category) {
        const directMatch =
          report.category === intent.category ||
          report.relatedCategories.includes(intent.category);
        if (!directMatch) continue;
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
