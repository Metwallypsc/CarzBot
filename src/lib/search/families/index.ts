import vgvData from './vgv.json';
import hyundaiKiaData from './hyundai-kia.json';
import cheryJetourData from './chery-jetour.json';
import geelyData from './geely.json';
import toyotaLexusData from './toyota-lexus.json';
import vagData from './vag.json';
import nissanRenaultData from './nissan-renault.json';
import mgSaicData from './mg-saic.json';
import stellantisData from './stellantis.json';
import changanGwmData from './changan-gwm.json';
import mitsubishiSuzukiData from './mitsubishi-suzuki.json';
import hondaData from './honda.json';
import chevroletData from './chevrolet.json';
import fiatData from './fiat.json';
import vgvOwnerReportsData from './vgv-owner-reports.json';
import vgvOfficialIndexData from './vgv-official-index.json';
import { getPartCategoryPhoto } from '../part-photos';
import { canonicalBrand, norm, numberKey, type Intent } from '../intent';
import type {
  FamilyConnection,
  FamilyDatabase,
  FamilyModel,
  FamilyPart,
  OwnerReport,
} from './types';

// CarzBot Interconnected Master Family Registry (14 Egypt Master Families · 219 Models · 345+ Verified Part Groups).
const FAMILIES: Record<string, FamilyDatabase> = {
  'hyundai-kia': hyundaiKiaData as unknown as FamilyDatabase,
  'chery-jetour': cheryJetourData as unknown as FamilyDatabase,
  geely: geelyData as unknown as FamilyDatabase,
  'toyota-lexus': toyotaLexusData as unknown as FamilyDatabase,
  vag: vagData as unknown as FamilyDatabase,
  'nissan-renault': nissanRenaultData as unknown as FamilyDatabase,
  'mg-saic': mgSaicData as unknown as FamilyDatabase,
  vgv: vgvData as unknown as FamilyDatabase,
  stellantis: stellantisData as unknown as FamilyDatabase,
  'changan-gwm': changanGwmData as unknown as FamilyDatabase,
  'mitsubishi-suzuki': mitsubishiSuzukiData as unknown as FamilyDatabase,
  honda: hondaData as unknown as FamilyDatabase,
  chevrolet: chevroletData as unknown as FamilyDatabase,
  fiat: fiatData as unknown as FamilyDatabase,
};

const OWNER_REPORTS: Record<string, OwnerReport[]> = {
  vgv: vgvOwnerReportsData as unknown as OwnerReport[],
};

type VgvOfficialEntry = { pn: string; k: string; models: string[]; nameEn: string; block: string };
let vgvOfficialMap: Map<string, VgvOfficialEntry> | null = null;
function getVgvOfficialMap(): Map<string, VgvOfficialEntry> {
  if (!vgvOfficialMap) {
    vgvOfficialMap = new Map<string, VgvOfficialEntry>();
    for (const row of vgvOfficialIndexData as VgvOfficialEntry[]) {
      vgvOfficialMap.set(row.k, row);
    }
  }
  return vgvOfficialMap;
}

function inferOfficialCategory(nameEn: string, block: string): { system: string; category: string } {
  const text = `${nameEn} ${block}`.toLowerCase();
  if (text.includes('oil filter')) return { system: 'filters', category: 'oil_filter' };
  if (text.includes('air filter')) return { system: 'filters', category: 'air_filter' };
  if (text.includes('cabin') || text.includes('pollen')) return { system: 'filters', category: 'cabin_filter' };
  if (text.includes('fuel filter')) return { system: 'filters', category: 'fuel_filter' };
  if (text.includes('fuel pump')) return { system: 'fuel_exhaust', category: 'fuel_pump' };
  if (text.includes('water pump')) return { system: 'cooling_ac', category: 'water_pump' };
  if (text.includes('thermostat')) return { system: 'cooling_ac', category: 'thermostat' };
  if (text.includes('radiator')) return { system: 'cooling_ac', category: 'radiator' };
  if (text.includes('condenser')) return { system: 'cooling_ac', category: 'condenser' };
  if (text.includes('compressor')) return { system: 'cooling_ac', category: 'ac_compressor' };
  if (text.includes('alternator') || text.includes('generator')) return { system: 'electrical', category: 'alternator' };
  if (text.includes('starter')) return { system: 'electrical', category: 'starter' };
  if (text.includes('spark plug')) return { system: 'ignition', category: 'spark_plug' };
  if (text.includes('ignition coil')) return { system: 'ignition', category: 'ignition_coil' };
  if (text.includes('brake pad') || text.includes('brake lining')) return { system: 'brakes', category: 'brake_pad' };
  if (text.includes('brake disc') || text.includes('brake rotor')) return { system: 'brakes', category: 'brake_disc' };
  if (text.includes('shock') || text.includes('strut')) return { system: 'suspension_steering', category: 'shock_absorber' };
  if (text.includes('stabilizer') || text.includes('sway')) return { system: 'suspension_steering', category: 'stabilizer_link' };
  if (text.includes('control arm') || text.includes('swing arm')) return { system: 'suspension_steering', category: 'control_arm' };
  if (text.includes('wheel hub') || text.includes('bearing')) return { system: 'suspension_steering', category: 'wheel_bearing' };
  if (text.includes('steering')) return { system: 'suspension_steering', category: 'steering_rack' };
  if (text.includes('drive shaft') || text.includes('axle')) return { system: 'drivetrain', category: 'cv_joint' };
  if (text.includes('clutch')) return { system: 'drivetrain', category: 'clutch_kit' };
  if (text.includes('turbo')) return { system: 'engine', category: 'turbocharger' };
  if (text.includes('oxygen') || text.includes('lambda')) return { system: 'fuel_exhaust', category: 'oxygen_sensor' };
  if (text.includes('headlamp') || text.includes('headlight') || text.includes('lamp')) return { system: 'wipers_lighting', category: 'headlamp' };
  if (text.includes('wiper')) return { system: 'wipers_lighting', category: 'wiper' };
  if (text.includes('belt')) return { system: 'engine', category: 'belt' };
  if (text.includes('bumper')) return { system: 'body', category: 'bumper' };
  return { system: 'engine', category: 'engine_assembly' };
}

function officialEntryToPart(entry: VgvOfficialEntry): FamilyPart {
  const { system, category } = inferOfficialCategory(entry.nameEn, entry.block);
  const sharedBoth = entry.models.includes('u70-pro') && entry.models.includes('u75-plus');
  return {
    id: `vgv:catalog-${entry.k}`,
    system,
    category,
    photoCategory: category,
    safetySensitive: ['brake_pad', 'brake_disc', 'shock_absorber', 'control_arm', 'wheel_bearing', 'steering_rack', 'cv_joint'].includes(category),
    bestTier: 'vgv_regional_oem',
    nameEn: entry.nameEn || `VGV Genuine Part ${entry.pn}`,
    nameAr: `${entry.nameEn || 'قطعة VGV أصلية'} (رقم ${entry.pn})`,
    position: entry.block || '',
    vgvModels: entry.models,
    engineCodes: [],
    oemNumbers: [entry.pn],
    specs: `Official VGV factory catalog · Diagram: ${entry.block || 'Factory Assembly'}`,
    warnings: '',
    replacements: [
      {
        brand: 'VGV / Sinotruk Genuine',
        mpn: entry.pn,
        tier: 'vgv_regional_oem',
        sourceUrl: 'https://vgvmotor.ru/parts/catalog/',
        notes: 'Official VGV U70 PRO / U75 PLUS Factory Parts Catalog',
      },
    ],
    donors: sharedBoth
      ? [
          {
            brand: 'VGV',
            model: 'U70 Pro & U75 Plus (Shared Factory Part)',
            years: '2021–2026',
            engine: '1.5T / 2.0T',
            region: 'Chinese',
            sharedNumber: entry.pn,
            tier: 'vgv_regional_oem',
            sourceUrl: 'https://vgvmotor.ru/parts/catalog/',
            notes: 'Identical factory part number in both U70 PRO & U75 PLUS catalogs',
          },
        ]
      : [],
  };
}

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

export { getPartCategoryPhoto };

export function listFamilies(): FamilyDatabase['family'][] {
  return Object.values(FAMILIES).map(f => f.family);
}

export function getFamily(slug: string): FamilyDatabase | null {
  return FAMILIES[slug.toLowerCase()] ?? null;
}

export function familyBrandsList(fam: FamilyDatabase): string[] {
  if (fam.family.brands?.length) return fam.family.brands;
  return [fam.family.brand];
}

function brandBelongsToFamily(brand: string | null | undefined, fam: FamilyDatabase): boolean {
  if (!brand) return false;
  const clean = norm(canonicalBrand(brand));
  if (!clean) return false;
  if (BRAND_TO_FAMILY_SLUG[clean] === fam.family.slug) return true;
  return familyBrandsList(fam).some(b => norm(canonicalBrand(b)) === clean);
}



let cachedVehicleNames: { brand: string; model: string }[] | null = null;

/**
 * Emit clean, unambiguous { brand, model } pairs from all 8 Master Families
 * so the intent parser and autocomplete recognize every Egypt model from 2000–2026
 * without introducing multi-brand slashes or bare "Golf" ambiguity.
 */
export function familyVehicleNames(): { brand: string; model: string }[] {
  if (cachedVehicleNames) return cachedVehicleNames;
  const out: { brand: string; model: string }[] = [];
  const seen = new Set<string>();
  const add = (brand: string, model: string) => {
    const cleanBrand = canonicalBrand(brand.trim());
    const cleanModel = model.replace(/\s+/g, ' ').trim();
    if (!cleanBrand || !cleanModel) return;
    // Preserve intent.ts genericGolf disambiguation ("VW Golf" must ask which generation)
    if (cleanBrand === 'Volkswagen' && norm(cleanModel) === 'golf') return;
    const key = `${norm(cleanBrand)}|${norm(cleanModel)}`;
    if (seen.has(key)) return;
    seen.add(key);
    out.push({ brand: cleanBrand, model: cleanModel });
  };

  for (const fam of Object.values(FAMILIES)) {
    const isVgv = fam.family.slug === 'vgv';
    for (const m of fam.models) {
      const brand = m.brand ?? fam.family.brand;
      const stripped = m.name
        .replace(/^(?:Sinotruk\s+)?(?:Volkswagen|VW|Skoda|SEAT|Audi|CUPRA|Hyundai|Kia|Genesis|Chery|Speranza|Jetour|OMODA|EXEED|Geely|Toyota|Lexus|Nissan|Renault|MG|VGV|Peugeot|Citroën|Citroen|Opel|BYD|Changan|Haval|BAIC|Mitsubishi|Suzuki|Honda|Acura|Chevrolet|Daewoo|Fiat|Alfa\s+Romeo)\s+/i, '')
        .replace(/\s*\([^)]*\)\s*/g, ' ')
        .trim();

      if (isVgv) {
        add('VGV', stripped);
        continue;
      }

      // Handle grouped entries cleanly (e.g. "Ateca / Tarraco", "Q3 / CUPRA Formentor", "ZS & ZS EV", "RX5 & RX5 Plus")
      if (/[\/&]/.test(stripped)) {
        const parts = stripped.split(/\s*[\/&]\s*/).map(s => s.trim()).filter(Boolean);
        const firstPrefix = parts[0]?.split(/\s+/)[0] ?? '';
        for (let i = 0; i < parts.length; i++) {
          const seg = parts[i];
          const explicitBrand = seg.match(/^(CUPRA|Kia|Hyundai|Toyota|Lexus|Renault|Nissan|Skoda|SEAT|Audi|Chery|Jetour|OMODA|Peugeot|Citroën|Citroen|Opel|BYD|Changan|Haval|BAIC|Mitsubishi|Suzuki|Honda|Acura|Chevrolet|Daewoo|Fiat)\s+(.+)$/i);
          if (explicitBrand) {
            add(explicitBrand[1], explicitBrand[2]);
          } else if (i > 0 && /^(?:VI|VII|VIII|MK\d+|E\d+|A\d+|B\d+|C\d+|J\d+|T\d+|N\d+|PRO|PLUS|MAX)$/i.test(seg) && firstPrefix) {
            add(brand, `${firstPrefix} ${seg}`);
          } else {
            add(brand, seg);
          }
        }
      } else {
        add(brand, stripped);
      }

      // Also expose the clean base model name for generation-suffixed models
      // (e.g. "Elantra AD" -> "Elantra", "Corolla E210" -> "Corolla", "Sunny N17" -> "Sunny", "Octavia A7" -> "Octavia")
      // so queries with or without generation tokens (like "هيونداي النترا AD" or "تويوتا كورولا 2016") always resolve cleanly!
      const genBase = stripped.match(/^([A-Za-z][A-Za-z0-9 -]{2,}?)\s+(?:XD|HD|MD|AD|CN7|RB|HCI|TL|NX4|TD|YD|BD|SL|QL|NQ5|E120|E140|E150|E170|E210|XP90|XP150|N16|N17|B17|C11|J10|J11|J12|T32|MK\d+|A[578]|B[678]|V|VI|VII|VIII|EX|CS|FD|FB|FC|FE)(?:\s*\/.*)?$/i)?.[1]?.trim();
      if (genBase && genBase.length >= 3) {
        add(brand, genBase);
      }

      // Also expose parenthetical generation codes ("Octavia (A7)" -> "Octavia A7", "Sunny (N17)" -> "Sunny N17")
      // and heritage aliases ("Speranza A516 (Chery A5)", "Emgrand 7 (EC7)").
      const paren = m.name.match(/\(([^)]+)\)/)?.[1]?.trim();
      if (paren) {
        const genTokens = paren.match(/\b(?:A[578]|B[678]|E120|E140|E150|E170|E210|XP90|XP150|N16|N17|B17|C11|J10|J11|J12|T32|MK[1-8]|XD|HD|MD|AD|CN7|RB|HCI|TL|NX4|TD|YD|BD|SL|QL|NQ5)\b/gi);
        if (genTokens && !/[\/&]/.test(stripped)) {
          for (const gt of genTokens) {
            add(brand, `${stripped} ${gt.toUpperCase()}`);
          }
        } else if (paren.length >= 2 && paren.length <= 24 && !/\b(?:Gen|EV|Hybrid|MK|Sedan|SUV|Truck|Van|Al-Amal|Egypt|Shark|Puma)\b/i.test(paren)) {
          const cleanParen = paren.replace(/^(?:Chery|Geely|Toyota|Hyundai|Kia|Nissan|Renault|VW|MG|Peugeot|Citroën|Opel|BYD|Changan|Haval|BAIC|Mitsubishi|Suzuki|Honda)\s+/i, '').trim();
          if (cleanParen.length >= 2 && !/^[A-Z0-9]{1,3}$/.test(cleanParen)) {
            add(brand, cleanParen);
          }
        }
      }
    }
  }
  cachedVehicleNames = out;
  return out;
}

export function getFamilyPartById(id: string): { family: FamilyDatabase; part: FamilyPart } | null {
  for (const fam of Object.values(FAMILIES)) {
    const found = fam.parts.find(p => p.id === id);
    if (found) return { family: fam, part: found };
  }
  if (id.startsWith('vgv:catalog-')) {
    const entry = getVgvOfficialMap().get(id.slice('vgv:catalog-'.length));
    if (entry) return { family: FAMILIES.vgv, part: officialEntryToPart(entry) };
  }
  return null;
}

/** Parse a model's years string ("2016–2026", "2024–present", "2019") into [start, end]. */
function parseYearBounds(years: string): [number, number] | null {
  const nums = years.match(/(?:19|20)\d{2}/g)?.map(Number) ?? [];
  if (!nums.length) return null;
  const start = Math.min(...nums);
  const openEnded = /present|\+/i.test(years);
  const end = openEnded ? 2030 : nums.length >= 2 ? Math.max(...nums) : start + 2;
  return [start, end];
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

// Map canonical catalog aliases to exact Master Family generation tokens
const GENERATION_SYNONYMS: Record<string, string[]> = {
  'octavia iii': ['a7', 'octavia-a7'],
  'octavia iv': ['a8', 'octavia-a8'],
  'cerato iii': ['yd', 'k3'],
  'cerato iv': ['bd', 'k3'],
  'golf vii': ['golf-vii', 'vii'],
  'golf viii': ['golf-viii', 'viii'],
  'id 4': ['id4', 'id-4'],
  'mg 4': ['mg-4-ev', 'mg4'],
  'mg 350': ['mg-350-360'],
  'mg 360': ['mg-350-360'],
  'zs ev': ['mg-zs'],
  'rx5 plus': ['mg-rx5'],
  'corolla hybrid': ['corolla-e210'],
  'rav4 hybrid': ['toyota-rav4'],
  'camry hybrid': ['toyota-camry'],
  'lancer cy': ['mitsubishi-lancer-ex-shark'],
  'lancer shark': ['mitsubishi-lancer-ex-shark'],
  'lancer puma': ['mitsubishi-lancer-puma'],
  'c elysee': ['citroen-c-elysee'],
  'cr v': ['honda-crv'],
  'hr v': ['honda-hrv'],
  'zr v': ['honda-hrv'],
  'new optra': ['chevrolet-new-optra'],
  'optra': ['chevrolet-optra-classic', 'chevrolet-new-optra'],
  'grande punto': ['fiat-punto'],
  '500x': ['fiat-500x'],
};

function modelMatchesRecord(
  m: FamilyModel,
  famBrand: string,
  intentBrand: string | null,
  intentModelNorm: string,
): boolean {
  // Check brand compatibility inside multi-brand families (e.g. Hyundai vs Kia, VW vs Skoda, Nissan vs Renault)
  if (intentBrand) {
    const ib = norm(canonicalBrand(intentBrand));
    const mb = norm(canonicalBrand(m.brand ?? famBrand));
    const mNameNorm = norm(m.name);
    const brandOk =
      mb === ib ||
      mNameNorm.includes(ib) ||
      (ib === 'cupra' && m.slug.includes('cupra')) ||
      (ib === 'speranza' && m.slug.includes('speranza')) ||
      (ib === 'omoda' && m.slug.includes('omoda'));
    if (!brandOk) return false;
  }

  const slugNorm = norm(m.slug);
  const nameNorm = norm(m.name);
  const nameArNorm = norm(m.nameAr);
  const brandStripped = norm(
    m.name
      .replace(/^(?:Sinotruk\s+)?(?:Volkswagen|VW|Skoda|SEAT|Audi|CUPRA|Hyundai|Kia|Genesis|Chery|Speranza|Jetour|OMODA|EXEED|Geely|Toyota|Lexus|Nissan|Renault|MG|VGV|Peugeot|Citroën|Citroen|Opel|BYD|Changan|Haval|BAIC|Mitsubishi|Suzuki|Honda|Acura|Chevrolet|Daewoo|Fiat|Alfa\s+Romeo)\s+/i, '')
      .replace(/\s*\([^)]*\)\s*/g, ' '),
  );

  // 1) Exact match against slug, full name, stripped name, or Arabic name
  if (
    slugNorm === intentModelNorm ||
    nameNorm === intentModelNorm ||
    brandStripped === intentModelNorm ||
    nameArNorm === intentModelNorm
  ) {
    return true;
  }

  // 2) Generation synonym match (e.g. "octavia iii" -> "skoda-octavia-a7")
  const syns = GENERATION_SYNONYMS[intentModelNorm];
  if (syns && syns.some(syn => m.slug.includes(syn) || ` ${nameNorm} `.includes(` ${norm(syn)} `))) {
    return true;
  }

  // 3) Token boundary match — e.g. "elantra" matches "Hyundai Elantra AD", "corolla" matches "Toyota Corolla E210",
  // "sunny" matches "Nissan Sunny N17", "zs" matches "MG ZS & ZS EV", "one" matches "MG One", "tiggo 7" matches "Chery Tiggo 7",
  // while NEVER allowing "x70" to falsely match "x70 plus" when an exact "jetour-x70" slug exists (handled in caller!).
  const paddedSlug = ` ${slugNorm} `;
  const paddedName = ` ${nameNorm} `;
  if (paddedName.includes(` ${intentModelNorm} `) || paddedSlug.includes(` ${intentModelNorm} `)) {
    return true;
  }

  // 4) Handle MG short aliases ("mg 5" <-> slug "mg-5", "zs" <-> "mg-zs", "hs" <-> "mg-hs")
  if (intentModelNorm.startsWith('mg ') && slugNorm === intentModelNorm) return true;
  if (brandStripped && ` ${brandStripped} `.includes(` ${intentModelNorm} `)) return true;

  return false;
}

function matchingModelSlugs(
  fam: FamilyDatabase,
  side: { brand: string | null; model: string | null; generation?: string | null; year?: number | null },
): string[] {
  if (!side.model) return [];
  const rawModel = side.model.trim();

  // Keep VGV exact 1-to-1 slug resolution (preserves U70 vs U70 Pro vs U70 Pro Plus vs U75 Plus boundaries)
  if (fam.family.slug === 'vgv') {
    const slug = vgvModelToSlug(rawModel);
    if (!slug) return [];
    const rec = fam.models.find(m => m.slug === slug);
    if (side.year && rec) {
      const bounds = parseYearBounds(rec.years);
      if (bounds && side.year < bounds[0]) return [];
    }
    return [slug];
  }

  const intentModelNorm = norm(rawModel);
  if (!intentModelNorm) return [];

  let candidates = fam.models.filter(m => modelMatchesRecord(m, fam.family.brand, side.brand, intentModelNorm));
  if (!candidates.length) return [];

  // Prefer non-trim-tier models over distinct "Plus / Pro / Max / Cross / Hybrid / EV" variants when not asked
  // (e.g. "Jetour X70" shouldn't pull in "X70 Plus", "Toyota Corolla" shouldn't pull in "Corolla Cross"),
  // while ALWAYS preserving generational siblings of the same base model line (e.g. Kia Cerato TD + Cerato K3 YD + Grand Cerato BD,
  // Mitsubishi Lancer CS Puma + Lancer EX Shark) so newer model years are NEVER falsely rejected by `isOutsideMasterFamilyProductionYear`!
  const TRIM_MODIFIER_RE = /\b(?:plus|pro|max|cross|hybrid|ev|phev|hev|sportback|allspace|aircross|coupe|cabriolet|gt)\b/i;
  const intentHasTrimMod = TRIM_MODIFIER_RE.test(intentModelNorm);
  if (!intentHasTrimMod && !side.generation) {
    const nonTrimCandidates = candidates.filter(m => {
      const stripped = norm(
        m.name
          .replace(/^(?:Volkswagen|VW|Skoda|SEAT|Audi|CUPRA|Hyundai|Kia|Genesis|Chery|Speranza|Jetour|OMODA|EXEED|Geely|Toyota|Lexus|Nissan|Renault|MG|Peugeot|Citroën|Citroen|Opel|BYD|Changan|Haval|BAIC|Mitsubishi|Suzuki|Honda|Acura|Chevrolet|Daewoo|Fiat|Alfa\s+Romeo)\s+/i, '')
          .replace(/\s*\([^)]*\)\s*/g, ' '),
      );
      return !TRIM_MODIFIER_RE.test(stripped) && !m.slug.includes('corolla-cross');
    });
    if (nonTrimCandidates.length) candidates = nonTrimCandidates;
  }

  if (intentModelNorm === 'corolla') {
    candidates = candidates.filter(m => !m.slug.includes('corolla-cross'));
  } else if (intentModelNorm === 'tiggo 7') {
    const nonPro = candidates.filter(m => m.slug === 'chery-tiggo-7');
    if (nonPro.length) candidates = nonPro;
  } else if (intentModelNorm === 'tiggo 8') {
    const nonPro = candidates.filter(m => m.slug === 'chery-tiggo-8');
    if (nonPro.length) candidates = nonPro;
  } else if (intentModelNorm === 'x70') {
    const base = candidates.filter(m => m.slug === 'jetour-x70');
    if (base.length) candidates = base;
  }

  // Narrow by explicit generation token when present (e.g. AD, MD, HD, E210, E14, E15, BD, CN7, CY)
  if (side.generation) {
    const gen = norm(side.generation);
    const genFiltered = candidates.filter(m => {
      const hay = ` ${norm(m.slug)} ${norm(m.name)} `;
      if (gen === 'cy') return hay.includes(' shark ') || hay.includes(' ex ') || m.slug.includes('shark');
      return hay.includes(` ${gen} `) || m.slug.toLowerCase().includes(gen);
    });
    if (genFiltered.length) candidates = genFiltered;
  }

  // Filter strictly by model year range (never return E170 parts for a 2022 E210 Corolla, or 2020 parts for a 2024 model!)
  if (side.year) {
    const yearFiltered = candidates.filter(m => {
      const bounds = parseYearBounds(m.years);
      if (!bounds) return true;
      return side.year! >= bounds[0] && side.year! <= bounds[1];
    });
    return yearFiltered.map(m => m.slug);
  }

  return candidates.map(m => m.slug);
}

/**
 * Returns true if the queried brand+model belongs to a registered Master Family
 * and the requested model year falls strictly OUTSIDE all known production windows for that model
 * (e.g. "Jetour Dashing 2015", "VGV Bolden S6 2020"). Used to keep live Typesense fail-closed.
 */
export function isOutsideMasterFamilyProductionYear(intent: Intent): boolean {
  if (!intent.brand || !intent.model || !intent.year) return false;
  for (const fam of Object.values(FAMILIES)) {
    if (!brandBelongsToFamily(intent.brand, fam)) continue;
    const anyYearSlugs = matchingModelSlugs(fam, { brand: intent.brand, model: intent.model, generation: intent.generation, year: null });
    if (!anyYearSlugs.length) continue;
    const scopedSlugs = matchingModelSlugs(fam, intent);
    if (scopedSlugs.length === 0) return true;
  }
  return false;
}

/**
 * Compute live bidirectional Cross-Family Connections for any Master Family slug.
 * Every connection is grounded directly in verified shared OEM/aftermarket donor links.
 */
let connectionsCache: Map<string, FamilyConnection[]> | null = null;

export function getConnectedFamilies(slug: string): FamilyConnection[] {
  if (!connectionsCache) {
    connectionsCache = new Map<string, FamilyConnection[]>();
    const map = new Map<string, Map<string, { count: number; examples: Set<string> }>>();
    for (const s of Object.keys(FAMILIES)) map.set(s, new Map());

    const recordLink = (src: string, dst: string, example: string) => {
      if (!src || !dst || src === dst || !FAMILIES[src] || !FAMILIES[dst]) return;
      for (const [a, b] of [
        [src, dst],
        [dst, src],
      ]) {
        const inner = map.get(a)!;
        let entry = inner.get(b);
        if (!entry) {
          entry = { count: 0, examples: new Set<string>() };
          inner.set(b, entry);
        }
        entry.count += 1;
        if (example && entry.examples.size < 4) entry.examples.add(example);
      }
    };

    for (const [srcSlug, fam] of Object.entries(FAMILIES)) {
      for (const part of fam.parts) {
        const topRep = part.replacements[0] ? `${part.replacements[0].brand} ${part.replacements[0].mpn}` : part.oemNumbers[0] ?? '';
        for (const d of part.donors) {
          const dstSlug = BRAND_TO_FAMILY_SLUG[norm(canonicalBrand(d.brand))];
          if (dstSlug && dstSlug !== srcSlug) {
            const label = d.sharedNumber?.trim() || topRep;
            recordLink(srcSlug, dstSlug, label);
          }
        }
      }
    }

    for (const [srcSlug, links] of map.entries()) {
      const list: FamilyConnection[] = [...links.entries()]
        .map(([dstSlug, info]) => {
          const dstFam = FAMILIES[dstSlug];
          return {
            slug: dstSlug,
            nameEn: dstFam.family.nameEn,
            nameAr: dstFam.family.nameAr,
            sharedCount: info.count,
            examples: [...info.examples].slice(0, 3),
          };
        })
        .sort((a, b) => b.sharedCount - a.sharedCount);
      connectionsCache.set(srcSlug, list);
    }
  }
  return connectionsCache.get(slug.toLowerCase()) ?? [];
}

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
    tie_rod: ['tie_rod'],
    control_arm: ['control_arm'],
    shock_absorber: ['shock_absorber'],
    wheel_bearing: ['wheel_bearing', 'wheel_hub'],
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
      if ((text.includes('1.5t') || text.includes('1.4 tsi') || text.includes('tle4g15') || text.includes('jl473') || text.includes('4j15') || text.includes('jlh-3g15')) && !text.includes('2.0')) return false;
    }
    if (disp === '1.5') {
      if ((text.includes('2.0t') || text.includes('2.0 tsi') || text.includes('hy4c20') || text.includes('wp2h') || text.includes('jlh-4g20')) && !text.includes('1.5')) return false;
    }
  }
  return true;
}

/**
 * Search across all 8 registered Master Car Family Databases.
 * Strictly honors unresolvedVehicle boundaries, exact number matches, model/generation/year/engine/axle scoping,
 * and cross-family / cross-brand donor comparisons (European, Chinese, Japanese/Korean, American).
 */
export function searchFamilies(intent: Intent, rawQuery: string): FamilyPart[] {
  if (intent.mode === 'unknown' || intent.unresolvedVehicle || intent.chooseFilter) return [];

  const qNorm = norm(rawQuery);
  const exact = intent.exactNumber;

  const results: { score: number; part: FamilyPart; isNative: boolean }[] = [];
  const targetHasFamily = Boolean(
    intent.brand && Object.values(FAMILIES).some(f => brandBelongsToFamily(intent.brand, f)),
  );

  for (const fam of Object.values(FAMILIES)) {
    const isTargetFamily = brandBelongsToFamily(intent.brand, fam);
    const isCompareFamily = brandBelongsToFamily(intent.compareWith?.brand, fam);

    // 1) Exact part number / OEM number / aftermarket MPN search (works across ALL 8 Master Families)
    if (exact) {
      const targetSlugs = isTargetFamily ? matchingModelSlugs(fam, intent) : [];
      for (const part of fam.parts) {
        const oemHit = part.oemNumbers.some(o => numberKey(o) === exact);
        const repHit = part.replacements.some(r => numberKey(r.mpn) === exact || numberKey(r.brand + r.mpn) === exact);
        const donorHit = part.donors.some(d => numberKey(d.sharedNumber) === exact);
        if (oemHit || repHit || donorHit) {
          if (intent.category && !matchesCategory(part, intent.category)) continue;
          if (isTargetFamily && intent.model && targetSlugs.length && !part.vgvModels.some(s => targetSlugs.includes(s))) continue;
          // Boost target family's own record above cross-family donor echoes
          const baseScore = oemHit ? 100 : repHit ? 90 : 70;
          results.push({ score: baseScore + (isTargetFamily ? 15 : 0), part, isNative: isTargetFamily });
        }
      }
      continue;
    }

    // 2) Cross-brand comparison (e.g. "VGV U75 Plus vs Audi Q5", "Geely Emgrand 7 vs Toyota Corolla", "MG ZS vs VW Golf")
    // When Car A belongs to a registered Master Family, evaluate from Car A's perspective to avoid duplicating the same shared part from Car B's family.
    if (intent.compareWith && (isTargetFamily || (!targetHasFamily && isCompareFamily))) {
      const famSide = isTargetFamily ? intent : intent.compareWith;
      const otherSide = isTargetFamily ? intent.compareWith : intent;
      const slugs = matchingModelSlugs(fam, famSide);
      const otherBrand = norm(otherSide.brand ?? '');
      const otherModel = norm(otherSide.model ?? '');
      for (const part of fam.parts) {
        if (famSide.model && (!slugs.length || !part.vgvModels.some(s => slugs.includes(s)))) continue;
        if (intent.category && !matchesCategory(part, intent.category)) continue;
        const matchingDonors = part.donors.filter(d => {
          const db = norm(canonicalBrand(d.brand));
          const dm = norm(d.model);
          const brandOk = !otherBrand || db.includes(otherBrand) || otherBrand.includes(db);
          const modelOk = !otherModel || dm.includes(otherModel) || otherModel.includes(dm);
          return brandOk && modelOk;
        });
        if (matchingDonors.length) {
          results.push({
            score: 85 + matchingDonors.length,
            part: { ...part, donors: matchingDonors },
            isNative: true,
          });
        }
      }
      continue;
    }

    // 3) Vehicle or part search — works for ALL 8 families' own models AND bidirectionally for cross-brand donor cars!
    if (!intent.model) continue;

    if (isTargetFamily) {
      const slugs = matchingModelSlugs(fam, intent);
      if (!slugs.length) continue;

      for (const part of fam.parts) {
        if (!part.vgvModels.some(s => slugs.includes(s))) continue;
        if (!matchesCategory(part, intent.category)) continue;
        if (!matchesPosition(part, intent.positions)) continue;
        if (!matchesEngine(part, intent)) continue;

        let score = 80; // Native Master Family hits always outrank cross-family echoes
        if (intent.category && part.category === intent.category) score += 30;
        if (part.replacements.length > 0) score += Math.min(15, part.replacements.length);
        if (part.donors.length > 0) score += Math.min(10, part.donors.length);
        const text = norm(`${part.nameEn} ${part.nameAr} ${part.specs} ${part.oemNumbers.join(' ')}`);
        for (const tok of qNorm.split(' ')) {
          if (tok.length >= 3 && text.includes(tok)) score += 3;
        }
        results.push({ score, part, isNative: true });
      }
      continue;
    }

    // 4) Bidirectional cross-brand donor lookup: e.g. "Volvo XC40 oil filter" -> Geely Coolray/Monjaro,
    // "Changan CS55 Plus oil filter" -> VGV U70 Pro. Strictly honors year bounds and never pollutes native Master Family hits!
    if (intent.brand && intent.category) {
      const targetBrand = norm(canonicalBrand(intent.brand));
      const targetModel = norm(intent.model);
      for (const part of fam.parts) {
        if (!matchesCategory(part, intent.category)) continue;
        if (part.safetySensitive) continue;
        const matchedDonors = part.donors.filter(d => {
          if (d.tier !== 'manufacturer_catalog' && d.tier !== 'shared_oe_cross_ref') return false;
          if (intent.year) {
            const bounds = parseYearBounds(d.years);
            if (bounds && (intent.year < bounds[0] || intent.year > bounds[1])) return false;
          }
          const db = norm(canonicalBrand(d.brand));
          const dm = norm(d.model);
          const brandOk = db === targetBrand || db.split(' ').includes(targetBrand);
          const modelOk = dm === targetModel || ` ${dm} `.includes(` ${targetModel} `);
          return brandOk && modelOk;
        });
        if (matchedDonors.length) {
          results.push({ score: 55 + matchedDonors.length, part, isNative: false });
        }
      }
    }
  }

  // Fallback: exact OEM lookup across all 2,310 official VGV U70 PRO & U75 PLUS factory catalog numbers!
  if (exact && !results.length) {
    const official = getVgvOfficialMap().get(exact);
    if (official) {
      results.push({ score: 95, part: officialEntryToPart(official), isNative: true });
    }
  }

  // If the searched car belongs to a registered Master Family and returned authoritative native hits,
  // return those scoped native hits without polluting them with coarse cross-family donor echoes.
  const hasNativeHits = !exact && targetHasFamily && results.some(r => r.isNative);
  const filtered = hasNativeHits ? results.filter(r => r.isNative) : results;

  // Deduplicate by part.id and sort highest relevance first
  const seen = new Set<string>();
  return filtered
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
    if (!fam) continue;
    const isTargetFamily = brandBelongsToFamily(intent.brand, fam);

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
    const slugs = matchingModelSlugs(fam, intent);
    if (!slugs.length) continue;

    for (const report of reports) {
      if (!report.models.some(ms => slugs.includes(ms))) continue;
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
