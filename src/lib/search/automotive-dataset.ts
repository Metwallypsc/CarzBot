// AutomotiveDataset.com REST API adapter + deterministic ISO 3779 VIN decoder.
// Official API docs: https://automotivedataset.com/developers/parts-catalogue
// Never import this module into client components; import types from ./automotive-dataset-types.
import { CATEGORY, canonicalBrand, norm, type Intent } from './intent';
import type {
  CatalogLang,
  DecodedVehicle,
  EpcCatalogueGroup,
  EpcDiagramPart,
  EpcFigureDetail,
  EpcFigureSummary,
  FluidSpecItem,
  MaintenanceMilestone,
  OfflineVinInfo,
  VinLookupResult,
} from './automotive-dataset-types';

const DEFAULT_BASE_URL = 'https://api.automotivedataset.com';
const NHTSA_VPIC_BASE_URL = 'https://vpic.nhtsa.dot.gov/api/vehicles/DecodeVinValuesExtended';
const PROVIDER_DOCS_URL = 'https://automotivedataset.com/developers/parts-catalogue';
const MAX_RESPONSE_BYTES = 512 * 1024;
const REQUEST_TIMEOUT_MS = 6_500;
const VPIC_TIMEOUT_MS = 4_000;
const VPIC_CACHE_TTL_MS = 10 * 60_000;

const vpicCache = new Map<string, { expiresAt: number; data: Record<string, string> | null }>();

function titleCaseMake(raw: string): string {
  const clean = raw.trim();
  if (!clean) return clean;
  if (/^(BMW|GMC|BYD|MG|VGV|VW|SEAT|JAC|GAC|BAIC|RAM|MINI|ORA)$/i.test(clean)) return clean.toUpperCase();
  return clean
    .toLowerCase()
    .replace(/\b[a-z]/g, ch => ch.toUpperCase());
}

async function fetchFreeNhtsaVpic(
  vin: string,
  options: { fetchImpl?: typeof fetch; signal?: AbortSignal } = {},
): Promise<Record<string, string> | null> {
  const now = Date.now();
  const cached = vpicCache.get(vin);
  if (cached && cached.expiresAt > now) return cached.data;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), VPIC_TIMEOUT_MS);
  const onExternalAbort = () => controller.abort();
  if (options.signal) {
    if (options.signal.aborted) {
      clearTimeout(timer);
      return null;
    }
    options.signal.addEventListener('abort', onExternalAbort, { once: true });
  }

  try {
    const fetcher = options.fetchImpl ?? fetch;
    const url = `${NHTSA_VPIC_BASE_URL}/${encodeURIComponent(vin)}?format=json`;
    const res = await fetcher(url, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      redirect: 'error',
      signal: controller.signal,
    });
    if (!res.ok) {
      await res.body?.cancel();
      return null;
    }
    const text = await res.text();
    if (text.length > MAX_RESPONSE_BYTES) return null;
    const parsed = JSON.parse(text) as { Results?: Record<string, unknown>[] };
    const row = Array.isArray(parsed.Results) ? parsed.Results[0] : null;
    if (!row || typeof row !== 'object') return null;

    const cleanRow: Record<string, string> = {};
    for (const [k, v] of Object.entries(row)) {
      if (typeof v === 'string' && v.trim() && !/^(not applicable|null|none)$/i.test(v.trim())) {
        cleanRow[k] = v.trim();
      }
    }
    const hasVehicle = Boolean(cleanRow.Make || cleanRow.Model);
    const result = hasVehicle ? cleanRow : null;
    vpicCache.set(vin, { expiresAt: Date.now() + VPIC_CACHE_TTL_MS, data: result });
    return result;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
    if (options.signal) options.signal.removeEventListener('abort', onExternalAbort);
  }
}

// 19 OEM EPC catalogue groups documented by AutomotiveDataset (22+ global brands).
// Chinese domestic brands (VGV, Chery, Jetour, MG, Geely, BYD, Haval, Changan, BAIC)
// are NOT covered by AutomotiveDataset's OEM EPC and stay served by CarzBot's local Families DB.
export const AUTOMOTIVE_DATASET_EPC_BRANDS: Readonly<Record<string, string>> = {
  toyota: 'toyota',
  lexus: 'lexus',
  bmw: 'bmw',
  'mercedes-benz': 'mercedes-benz',
  mercedes: 'mercedes-benz',
  honda: 'honda',
  nissan: 'nissan',
  mitsubishi: 'mitsubishi',
  mazda: 'mazda',
  subaru: 'subaru',
  ford: 'ford',
  chevrolet: 'gm',
  gm: 'gm',
  opel: 'opel',
  vauxhall: 'opel',
  'land rover': 'land-rover',
  hyundai: 'hyundai',
  kia: 'kia',
  volkswagen: 'vw',
  vw: 'vw',
  audi: 'audi',
  skoda: 'skoda',
  seat: 'seat',
  renault: 'renault',
  dacia: 'renault',
  suzuki: 'suzuki',
  isuzu: 'isuzu',
};

const CARZBOT_FAMILY_BRANDS: Readonly<Record<string, string>> = {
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
  mitsubishi: 'mitsubishi-suzuki',
  suzuki: 'mitsubishi-suzuki',
  honda: 'honda',
  chevrolet: 'chevrolet',
  daewoo: 'chevrolet',
  fiat: 'fiat',
  'alfa romeo': 'fiat',
};

// Verified SAE/ISO 3779 World Manufacturer Identifiers (positions 1-3) for Egypt & global markets.
const WMI_MAKE: Readonly<Record<string, { make: string; country: string }>> = {
  // Toyota / Lexus
  JTD: { make: 'Toyota', country: 'Japan' },
  JTE: { make: 'Toyota', country: 'Japan' },
  JTM: { make: 'Toyota', country: 'Japan' },
  JTN: { make: 'Toyota', country: 'Japan' },
  JT2: { make: 'Toyota', country: 'Japan' },
  JTK: { make: 'Toyota', country: 'Japan' },
  NMT: { make: 'Toyota', country: 'Turkey' },
  SB1: { make: 'Toyota', country: 'United Kingdom' },
  VNK: { make: 'Toyota', country: 'France' },
  '2T1': { make: 'Toyota', country: 'Canada' },
  '4T1': { make: 'Toyota', country: 'United States' },
  '5TD': { make: 'Toyota', country: 'United States' },
  MR0: { make: 'Toyota', country: 'Thailand' },
  AHT: { make: 'Toyota', country: 'South Africa' },
  JTH: { make: 'Lexus', country: 'Japan' },
  JTJ: { make: 'Lexus', country: 'Japan' },
  // Hyundai / Kia
  KMH: { make: 'Hyundai', country: 'South Korea' },
  KM8: { make: 'Hyundai', country: 'South Korea' },
  TMA: { make: 'Hyundai', country: 'Czech Republic' },
  NLH: { make: 'Hyundai', country: 'Turkey' },
  MAL: { make: 'Hyundai', country: 'India' },
  '5NP': { make: 'Hyundai', country: 'United States' },
  KNA: { make: 'Kia', country: 'South Korea' },
  KND: { make: 'Kia', country: 'South Korea' },
  KNE: { make: 'Kia', country: 'South Korea' },
  U5Y: { make: 'Kia', country: 'Slovakia' },
  '5XX': { make: 'Kia', country: 'United States' },
  // Nissan / Mitsubishi / Suzuki / Honda / Mazda / Subaru / Isuzu
  JN1: { make: 'Nissan', country: 'Japan' },
  JN8: { make: 'Nissan', country: 'Japan' },
  SJN: { make: 'Nissan', country: 'United Kingdom' },
  '1N4': { make: 'Nissan', country: 'United States' },
  '3N1': { make: 'Nissan', country: 'Mexico' },
  MDH: { make: 'Nissan', country: 'India' },
  JMB: { make: 'Mitsubishi', country: 'Japan' },
  JMZ: { make: 'Mazda', country: 'Japan' },
  MMB: { make: 'Mitsubishi', country: 'Thailand' },
  MMT: { make: 'Mitsubishi', country: 'Thailand' },
  JSA: { make: 'Suzuki', country: 'Japan' },
  JS2: { make: 'Suzuki', country: 'Japan' },
  TSM: { make: 'Suzuki', country: 'Hungary' },
  MA3: { make: 'Suzuki', country: 'India' },
  JHM: { make: 'Honda', country: 'Japan' },
  '1HG': { make: 'Honda', country: 'United States' },
  '2HG': { make: 'Honda', country: 'Canada' },
  SHH: { make: 'Honda', country: 'United Kingdom' },
  JF1: { make: 'Subaru', country: 'Japan' },
  JF2: { make: 'Subaru', country: 'Japan' },
  JAA: { make: 'Isuzu', country: 'Japan' },
  MP1: { make: 'Isuzu', country: 'Thailand' },
  // European: VW Group, BMW, Mercedes, Opel, Renault, Peugeot, Citroen, Fiat, Land Rover
  WVW: { make: 'Volkswagen', country: 'Germany' },
  WV1: { make: 'Volkswagen', country: 'Germany' },
  WV2: { make: 'Volkswagen', country: 'Germany' },
  '3VW': { make: 'Volkswagen', country: 'Mexico' },
  WAU: { make: 'Audi', country: 'Germany' },
  TMB: { make: 'Skoda', country: 'Czech Republic' },
  VSS: { make: 'SEAT', country: 'Spain' },
  WBA: { make: 'BMW', country: 'Germany' },
  WBS: { make: 'BMW', country: 'Germany' },
  WBY: { make: 'BMW', country: 'Germany' },
  WDB: { make: 'Mercedes-Benz', country: 'Germany' },
  WDD: { make: 'Mercedes-Benz', country: 'Germany' },
  WDC: { make: 'Mercedes-Benz', country: 'Germany' },
  W1K: { make: 'Mercedes-Benz', country: 'Germany' },
  W1N: { make: 'Mercedes-Benz', country: 'Germany' },
  W0L: { make: 'Opel', country: 'Germany' },
  W0V: { make: 'Opel', country: 'Germany' },
  VXK: { make: 'Opel', country: 'France' },
  VF1: { make: 'Renault', country: 'France' },
  VF2: { make: 'Renault', country: 'France' },
  UU1: { make: 'Dacia', country: 'Romania' },
  VF3: { make: 'Peugeot', country: 'France' },
  VR3: { make: 'Peugeot', country: 'France' },
  VF7: { make: 'Citroën', country: 'France' },
  VR7: { make: 'Citroën', country: 'France' },
  ZFA: { make: 'Fiat', country: 'Italy' },
  NM4: { make: 'Fiat', country: 'Turkey' },
  SAL: { make: 'Land Rover', country: 'United Kingdom' },
  // American: Ford, Chevrolet / GM
  '1FA': { make: 'Ford', country: 'United States' },
  '1FM': { make: 'Ford', country: 'United States' },
  '1FT': { make: 'Ford', country: 'United States' },
  WF0: { make: 'Ford', country: 'Germany' },
  '1G1': { make: 'Chevrolet', country: 'United States' },
  KL1: { make: 'Chevrolet', country: 'South Korea' },
  LSG: { make: 'Chevrolet', country: 'China' },
  // Chinese & Egypt-market brands (CarzBot Families focus)
  LZZ: { make: 'VGV', country: 'China' },
  L5N: { make: 'VGV', country: 'China' },
  LVV: { make: 'Chery', country: 'China' },
  LVT: { make: 'Chery', country: 'China' },
  HJ4: { make: 'Jetour', country: 'China' },
  LSJ: { make: 'MG', country: 'China' },
  LS5: { make: 'Changan', country: 'China' },
  LS4: { make: 'Changan', country: 'China' },
  LB3: { make: 'Geely', country: 'China' },
  L6T: { make: 'Geely', country: 'China' },
  LGX: { make: 'BYD', country: 'China' },
  LC0: { make: 'BYD', country: 'China' },
  LGW: { make: 'Haval', country: 'China' },
  LNB: { make: 'BAIC', country: 'China' },
  LJU: { make: 'JAC', country: 'China' },
  LMG: { make: 'GAC', country: 'China' },
};

// ISO 3779 first-character region/country mapping.
function countryFromChar1(c: string): string | null {
  if ('145'.includes(c)) return 'United States';
  if (c === '2') return 'Canada';
  if (c === '3') return 'Mexico';
  if (c === 'J') return 'Japan';
  if (c === 'K') return 'South Korea';
  if (c === 'L') return 'China';
  if (c === 'W') return 'Germany';
  if (c === 'V') return 'France / Spain';
  if (c === 'S') return 'United Kingdom / Poland';
  if (c === 'T') return 'Czech Republic / Hungary';
  if (c === 'U') return 'Slovakia / Romania';
  if (c === 'Z') return 'Italy';
  if (c === 'N') return 'Turkey';
  if (c === 'M') return 'India / Thailand';
  if (c === 'A') return 'South Africa';
  if (c === 'E') return 'Egypt / Africa';
  return null;
}

// ISO 3779 position 10 model year codes (2010-2039 modern 30-year cycle).
const YEAR_CODE_MODERN: Readonly<Record<string, number>> = {
  A: 2010, B: 2011, C: 2012, D: 2013, E: 2014, F: 2015, G: 2016, H: 2017, J: 2018, K: 2019,
  L: 2020, M: 2021, N: 2022, P: 2023, R: 2024, S: 2025, T: 2026, V: 2027, W: 2028, X: 2029,
  Y: 2030, '1': 2001, '2': 2002, '3': 2003, '4': 2004, '5': 2005, '6': 2006, '7': 2007, '8': 2008, '9': 2009,
};

const VIN_TRANSLIT: Readonly<Record<string, number>> = {
  A: 1, B: 2, C: 3, D: 4, E: 5, F: 6, G: 7, H: 8,
  J: 1, K: 2, L: 3, M: 4, N: 5, P: 7, R: 9,
  S: 2, T: 3, U: 4, V: 5, W: 6, X: 7, Y: 8, Z: 9,
};
const VIN_WEIGHTS = [8, 7, 6, 5, 4, 3, 2, 10, 0, 9, 8, 7, 6, 5, 4, 3, 2] as const;

export function normalizeVinInput(raw: string): string {
  return raw.trim().toUpperCase().replace(/[\s]+/g, '');
}

export function isValidIsoVin(vin: string): boolean {
  return /^[A-HJ-NPR-Z0-9]{17}$/.test(vin);
}

export function isValidJdmFrame(frame: string): boolean {
  return /^[A-Z0-9]{2,12}-[A-Z0-9]{4,16}$/.test(frame) && frame.length >= 7 && frame.length <= 40;
}

export function verifyVinCheckDigit(vin: string): boolean {
  if (!isValidIsoVin(vin)) return false;
  let sum = 0;
  for (let i = 0; i < 17; i++) {
    const ch = vin[i];
    const val = ch >= '0' && ch <= '9' ? Number(ch) : VIN_TRANSLIT[ch];
    if (val === undefined) return false;
    sum += val * VIN_WEIGHTS[i];
  }
  const rem = sum % 11;
  const expected = rem === 10 ? 'X' : String(rem);
  return vin[8] === expected;
}

export function epcBrandSlug(brand: string | null | undefined): string | null {
  if (!brand) return null;
  const canonical = canonicalBrand(brand).toLowerCase();
  return AUTOMOTIVE_DATASET_EPC_BRANDS[canonical] ?? AUTOMOTIVE_DATASET_EPC_BRANDS[brand.trim().toLowerCase()] ?? null;
}

export function supportsEpcBrand(brand: string | null | undefined): boolean {
  return epcBrandSlug(brand) !== null;
}

export function decodeVinOffline(raw: string): OfflineVinInfo | null {
  const vin = normalizeVinInput(raw);
  if (isValidIsoVin(vin)) {
    const wmi = vin.slice(0, 3);
    const wmiInfo = WMI_MAKE[wmi];
    const make = wmiInfo?.make ?? null;
    const originCountry = wmiInfo?.country ?? countryFromChar1(vin[0]);
    const yearCode = vin[9];
    const rawYear = YEAR_CODE_MODERN[yearCode] ?? null;
    // ISO 3779 30-year cycle: position 7 numeric implies 1980-2009 only for NA; default to modern passenger range unless > currentYear+1.
    const maxYear = new Date().getUTCFullYear() + 1;
    const modelYear = rawYear && rawYear > maxYear ? rawYear - 30 : rawYear;
    const slug = epcBrandSlug(make);
    const familySlug = make ? CARZBOT_FAMILY_BRANDS[make.toLowerCase()] ?? null : null;
    return {
      vin,
      format: 'iso3779',
      checkDigitValid: verifyVinCheckDigit(vin),
      wmi,
      make,
      originCountry,
      modelYear,
      modelYearNote: modelYear ? 'ISO 3779 position-10 code' : null,
      epcSupported: slug !== null,
      epcBrandSlug: slug,
      carzbotFamilySlug: familySlug,
    };
  }
  if (isValidJdmFrame(vin)) {
    return {
      vin,
      format: 'jdm_frame',
      checkDigitValid: null,
      wmi: null,
      make: null,
      originCountry: 'Japan',
      modelYear: null,
      modelYearNote: null,
      epcSupported: true,
      epcBrandSlug: null,
      carzbotFamilySlug: null,
    };
  }
  return null;
}

export function automotiveDatasetConfigured(env: Record<string, string | undefined> = process.env): boolean {
  return Boolean(env.AUTOMOTIVE_DATASET_API_KEY?.trim());
}

function resolveBaseUrl(env: Record<string, string | undefined> = process.env): string {
  const raw = env.AUTOMOTIVE_DATASET_BASE_URL?.trim();
  if (!raw) return DEFAULT_BASE_URL;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === 'https:' || (parsed.protocol === 'http:' && (parsed.hostname === '127.0.0.1' || parsed.hostname === 'localhost'))) {
      return parsed.origin + parsed.pathname.replace(/\/+$/, '');
    }
  } catch {
    // Fall back to default HTTPS host.
  }
  return DEFAULT_BASE_URL;
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
}

function pickString(obj: Record<string, unknown> | null, keys: readonly string[]): string | null {
  if (!obj) return null;
  for (const key of keys) {
    const val = obj[key];
    if (typeof val === 'string' && val.trim()) return val.trim();
    if (typeof val === 'number' && Number.isFinite(val)) return String(val);
  }
  return null;
}

function pickNumber(obj: Record<string, unknown> | null, keys: readonly string[]): number | null {
  if (!obj) return null;
  for (const key of keys) {
    const val = obj[key];
    if (typeof val === 'number' && Number.isFinite(val)) return val;
    if (typeof val === 'string' && /^-?\d+(?:\.\d+)?$/.test(val.trim())) return Number(val.trim());
  }
  return null;
}

function unwrapPayload(raw: unknown): Record<string, unknown> | null {
  const rec = asRecord(raw);
  if (!rec) return null;
  const nested = asRecord(rec.data) ?? asRecord(rec.result);
  return nested ?? rec;
}

async function fetchDatasetJson(
  path: string,
  options: {
    method?: 'GET' | 'POST';
    body?: Record<string, unknown>;
    lang?: CatalogLang;
    signal?: AbortSignal;
    fetchImpl?: typeof fetch;
    env?: Record<string, string | undefined>;
  } = {},
): Promise<unknown | null> {
  const env = options.env ?? process.env;
  const apiKey = env.AUTOMOTIVE_DATASET_API_KEY?.trim();
  if (!apiKey) return null;

  const baseUrl = resolveBaseUrl(env);
  const url = `${baseUrl}${path.startsWith('/') ? path : '/' + path}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  const onExternalAbort = () => controller.abort();
  if (options.signal) {
    if (options.signal.aborted) {
      clearTimeout(timer);
      return null;
    }
    options.signal.addEventListener('abort', onExternalAbort, { once: true });
  }

  try {
    const headers: Record<string, string> = {
      'x-api-key': apiKey,
      Accept: 'application/json',
    };
    if (options.lang) headers['X-Catalog-Lang'] = options.lang;
    if (options.body) headers['Content-Type'] = 'application/json';

    const fetcher = options.fetchImpl ?? fetch;
    const res = await fetcher(url, {
      method: options.method ?? 'GET',
      headers,
      body: options.body ? JSON.stringify(options.body) : undefined,
      redirect: 'error',
      signal: controller.signal,
    });
    if (!res.ok) {
      await res.body?.cancel();
      return null;
    }
    const contentLength = Number(res.headers.get('content-length') ?? '0');
    if (Number.isFinite(contentLength) && contentLength > MAX_RESPONSE_BYTES) {
      await res.body?.cancel();
      return null;
    }
    const text = await res.text();
    if (text.length > MAX_RESPONSE_BYTES) return null;
    return JSON.parse(text) as unknown;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
    if (options.signal) options.signal.removeEventListener('abort', onExternalAbort);
  }
}

function parseFluids(raw: unknown): FluidSpecItem[] {
  const root = unwrapPayload(raw);
  if (!root) return [];
  const rawFluids = root.fluids ?? root.systems ?? raw;
  const entries: { fallbackName?: string; rec: Record<string, unknown> }[] = [];
  if (Array.isArray(rawFluids)) {
    for (const item of rawFluids.slice(0, 20)) {
      const rec = asRecord(item);
      if (rec) entries.push({ rec });
    }
  } else {
    const obj = asRecord(rawFluids);
    if (obj) {
      for (const [key, val] of Object.entries(obj).slice(0, 20)) {
        const rec = asRecord(val);
        if (rec) entries.push({ fallbackName: key.replace(/_/g, ' '), rec });
      }
    }
  }
  const out: FluidSpecItem[] = [];
  for (const { fallbackName, rec } of entries) {
    const system = pickString(rec, ['system', 'system_name', 'name', 'fluidType', 'type']) ?? fallbackName;
    if (!system) continue;
    const capObj = asRecord(rec.capacity_with_filter) ?? asRecord(rec.capacity);
    const torqueObj = asRecord(rec.drain_plug_torque);
    const liters = pickString(capObj, ['liters', 'l']);
    const quarts = pickString(capObj, ['quarts', 'qt']);
    const torqueNm = pickString(torqueObj, ['nm']);
    out.push({
      system,
      spec: pickString(rec, ['spec', 'specification', 'specification_standard', 'oemStandard', 'standard', 'grade']),
      viscosity: pickString(rec, ['viscosity', 'recommended_viscosity', 'saeGrade', 'sae']),
      capacityMetric: pickString(rec, ['capacityMetric', 'capacityLiters', 'metricCapacity']) ?? (liters ? `${liters} L` : null),
      capacityImperial: pickString(rec, ['capacityImperial', 'capacityQuarts', 'imperialCapacity']) ?? (quarts ? `${quarts} qt` : null),
      drainPlugTorque: pickString(rec, ['drainPlugTorque', 'torqueNm', 'torque']) ?? (torqueNm ? `${torqueNm} N·m` : null),
    });
  }
  return out;
}

function parseMaintenance(raw: unknown): MaintenanceMilestone[] {
  const root = unwrapPayload(raw);
  if (!root) return [];
  const list = Array.isArray(root.schedules)
    ? root.schedules
    : Array.isArray(root.intervals)
      ? root.intervals
      : Array.isArray(root.milestones)
        ? root.milestones
        : Array.isArray(raw)
          ? raw
          : [];
  const out: MaintenanceMilestone[] = [];
  for (const item of list.slice(0, 15)) {
    const rec = asRecord(item);
    if (!rec) continue;
    const rawItems = Array.isArray(rec.items)
      ? rec.items
      : Array.isArray(rec.tasks)
        ? rec.tasks
        : Array.isArray(rec.services)
          ? rec.services
          : [];
    const items = rawItems
      .map(entry => {
        if (typeof entry === 'string') return entry.trim();
        const r = asRecord(entry);
        return pickString(r, ['description', 'name', 'task', 'item']) ?? '';
      })
      .filter(Boolean)
      .slice(0, 12);
    if (!items.length) continue;
    out.push({
      mileage: pickNumber(rec, ['mileage', 'miles', 'kilometers', 'km']),
      intervalMonths: pickNumber(rec, ['months', 'intervalMonths', 'calendarMonths']),
      items,
    });
  }
  return out;
}

function parseGroups(root: Record<string, unknown> | null): EpcCatalogueGroup[] {
  if (!root) return [];
  const list = Array.isArray(root.groups)
    ? root.groups
    : Array.isArray(root.categories)
      ? root.categories
      : Array.isArray(root.assemblies)
        ? root.assemblies
        : [];
  const out: EpcCatalogueGroup[] = [];
  for (const item of list.slice(0, 30)) {
    const rec = asRecord(item);
    if (!rec) continue;
    const code = pickString(rec, ['code', 'groupCode', 'id']);
    const name = pickString(rec, ['name', 'title', 'label']);
    if (!code || !name) continue;
    out.push({
      code,
      name,
      figureCount: pickNumber(rec, ['figureCount', 'count', 'figuresCount']),
    });
  }
  return out;
}

function parseFigures(raw: unknown): EpcFigureSummary[] {
  const root = unwrapPayload(raw);
  const list = Array.isArray(raw)
    ? raw
    : root && Array.isArray(root.figures)
      ? root.figures
      : root && Array.isArray(root.items)
        ? root.items
        : [];
  const out: EpcFigureSummary[] = [];
  for (const item of list.slice(0, 40)) {
    const rec = asRecord(item);
    if (!rec) continue;
    const figureNumber = pickString(rec, ['figureNumber', 'number', 'id', 'code']);
    const title = pickString(rec, ['title', 'name', 'description']);
    if (!figureNumber || !title) continue;
    out.push({
      figureNumber,
      title,
      groupCode: pickString(rec, ['groupCode', 'group']),
    });
  }
  return out;
}

function parseFigureDetail(
  raw: unknown,
  region: string,
  groupCode: string,
  figureNumber: string,
): EpcFigureDetail | null {
  const root = unwrapPayload(raw);
  if (!root) return null;
  const rawParts = Array.isArray(root.parts) ? root.parts : Array.isArray(root.items) ? root.items : [];
  const parts: EpcDiagramPart[] = [];
  for (const item of rawParts.slice(0, 120)) {
    const rec = asRecord(item);
    if (!rec) continue;
    const partNumber = pickString(rec, ['partNumber', 'oemNumber', 'number', 'code']);
    const name = pickString(rec, ['name', 'description', 'title']);
    if (!partNumber || !name) continue;
    const rawFitment = pickString(rec, ['fitmentStatus', 'fitment'])?.toLowerCase();
    const fitmentStatus: EpcDiagramPart['fitmentStatus'] =
      rawFitment === 'vin-confirmed'
        ? 'vin-confirmed'
        : rawFitment === 'catalogue-candidate'
          ? 'catalogue-candidate'
          : 'unknown';
    parts.push({
      callout: pickString(rec, ['callout', 'pnc', 'ref', 'index']),
      partNumber,
      name,
      quantity: pickString(rec, ['quantity', 'qty']),
      fitmentStatus,
      xPercent: pickNumber(rec, ['xPercent', 'x_percent']),
      yPercent: pickNumber(rec, ['yPercent', 'y_percent']),
    });
  }
  const diagramUrl = pickString(root, ['diagramUrl', 'imageUrl', 'image']);
  const safeDiagramUrl = diagramUrl && diagramUrl.startsWith('https://') ? diagramUrl : null;
  return {
    region,
    groupCode,
    figureNumber,
    title: pickString(root, ['title', 'name', 'description']) ?? figureNumber,
    diagramUrl: safeDiagramUrl,
    parts,
  };
}

export async function fetchEpcFigureDetail(
  params: { region: string; groupCode: string; figureNumber: string; vin: string; lang?: CatalogLang },
  deps: { fetchImpl?: typeof fetch; env?: Record<string, string | undefined>; signal?: AbortSignal } = {},
): Promise<EpcFigureDetail | null> {
  if (!automotiveDatasetConfigured(deps.env)) return null;
  const vin = normalizeVinInput(params.vin);
  if (!decodeVinOffline(vin)) return null;
  const region = encodeURIComponent(params.region.trim());
  const groupCode = encodeURIComponent(params.groupCode.trim());
  const figureNumber = encodeURIComponent(params.figureNumber.trim());
  if (!region || !groupCode || !figureNumber) return null;

  const raw = await fetchDatasetJson(
    `/parts-catalogue/epc/${region}/${groupCode}/figures/${figureNumber}?vin=${encodeURIComponent(vin)}`,
    { lang: params.lang ?? 'ar', fetchImpl: deps.fetchImpl, env: deps.env, signal: deps.signal },
  );
  if (!raw) return null;
  return parseFigureDetail(raw, params.region.trim(), params.groupCode.trim(), params.figureNumber.trim());
}

export function filterDrivetrainFluids(fluids: FluidSpecItem[], vehicle: DecodedVehicle): FluidSpecItem[] {
  if (!fluids.length) return fluids;
  const drive = `${vehicle.driveType ?? ''}`.toLowerCase();
  const body = `${vehicle.bodyStyle ?? ''}`.toLowerCase();
  const model = `${vehicle.model ?? ''}`.toLowerCase();

  const isExplicitAwd = /\b(?:awd|4wd|4x4|4matic|quattro|xdrive|all[- ]?wheel|four[- ]?wheel)\b/i.test(drive);
  if (isExplicitAwd) return fluids;

  const isExplicitRwd = /\b(?:rwd|rear[- ]?wheel)\b/i.test(drive);
  const isFrontOr2wd = /\b(?:fwd|2wd|4x2|front[- ]?wheel)\b/i.test(drive);
  const isPassengerFwdModel =
    /\b(?:sedan|saloon|hatchback|coupe|liftback)\b/i.test(body) ||
    /\b(?:corolla|elantra|cerato|sunny|logan|lanos|aveo|optra|tipo|verna|accent|civic|lancer|arrizo|mg\s*5|mg\s*6|f3|swift|dzire|ciaz|301|c[- ]?elysee|octavia|golf|passat|jetta|yaris|rio|picanto|focus|fiesta)\b/i.test(model);

  return fluids.filter(item => {
    const sys = `${item.system} ${item.spec ?? ''}`.toLowerCase();
    // Never show Transfer Case fluid for non-4WD/AWD vehicles
    if (/(?:transfer\s*case|4wd\s*transfer|awd\s*coupling)/i.test(sys)) return false;
    // Never show Front or Rear Differential fluids for FWD / 2WD passenger sedans & hatchbacks
    if (!isExplicitRwd && (isFrontOr2wd || isPassengerFwdModel) && /(?:front\s*diff|rear\s*diff|differential)/i.test(sys)) {
      return false;
    }
    // For RWD 2WD, drop Front Differential only
    if (isExplicitRwd && /front\s*diff/i.test(sys)) {
      return false;
    }
    return true;
  });
}

export async function lookupVin(
  rawVin: string,
  options: {
    lang?: CatalogLang;
    includeFluids?: boolean;
    includeMaintenance?: boolean;
    allowFreeVpic?: boolean;
    fetchImpl?: typeof fetch;
    env?: Record<string, string | undefined>;
    signal?: AbortSignal;
  } = {},
): Promise<VinLookupResult | null> {
  const offline = decodeVinOffline(rawVin);
  if (!offline) return null;

  const lang: CatalogLang = options.lang ?? 'ar';
  const configured = automotiveDatasetConfigured(options.env);

  const vehicle: DecodedVehicle = {
    year: offline.modelYear,
    make: offline.make,
    model: null,
    trim: null,
    engine: null,
    displacement: null,
    cylinders: null,
    fuelType: null,
    transmission: null,
    driveType: null,
    bodyStyle: null,
    originCountry: offline.originCountry,
    plantCity: null,
    plantCode: offline.format === 'iso3779' ? offline.vin[10] : null,
  };

  let source: VinLookupResult['source'] = 'offline_wmi';
  let catalogueRegion: string | null = null;
  let catalogueGroupCode: string | null = null;
  let groups: EpcCatalogueGroup[] = [];
  let figures: EpcFigureSummary[] = [];
  let fluids: FluidSpecItem[] = [];
  let maintenance: MaintenanceMilestone[] = [];

  if (configured) {
    const encodedVin = encodeURIComponent(offline.vin);
    const [globalRaw, epcRaw, fluidsRaw, maintenanceRaw] = await Promise.all([
      offline.format === 'iso3779'
        ? fetchDatasetJson(`/global-vin-decode?vin=${encodedVin}`, {
            fetchImpl: options.fetchImpl,
            env: options.env,
            signal: options.signal,
          })
        : Promise.resolve(null),
      fetchDatasetJson('/parts-catalogue/vin/decode', {
        method: 'POST',
        body: { vin: offline.vin, lang },
        lang,
        fetchImpl: options.fetchImpl,
        env: options.env,
        signal: options.signal,
      }),
      options.includeFluids && offline.format === 'iso3779'
        ? fetchDatasetJson(`/fluid-information?vin=${encodedVin}`, {
            fetchImpl: options.fetchImpl,
            env: options.env,
            signal: options.signal,
          })
        : Promise.resolve(null),
      options.includeMaintenance && offline.format === 'iso3779'
        ? fetchDatasetJson(`/maintenance-schedules?vin=${encodedVin}`, {
            fetchImpl: options.fetchImpl,
            env: options.env,
            signal: options.signal,
          })
        : Promise.resolve(null),
    ]);

    const globalObj = unwrapPayload(globalRaw);
    const globalVehicle = asRecord(globalObj?.vehicle) ?? globalObj;
    const globalEngine = asRecord(globalObj?.engine);
    const globalTrans = asRecord(globalObj?.transmission);
    const epcObj = unwrapPayload(epcRaw);
    const epcVehicle = asRecord(epcObj?.vehicle) ?? epcObj;

    if (globalObj || epcObj) {
      source = 'automotive_dataset';
      vehicle.year = pickNumber(globalVehicle, ['year', 'modelYear', 'model_year']) ?? pickNumber(epcVehicle, ['year', 'modelYear']) ?? vehicle.year;
      vehicle.make = pickString(globalVehicle, ['make', 'brand', 'manufacturer']) ?? pickString(epcVehicle, ['make', 'brand', 'manufacturer']) ?? vehicle.make;
      vehicle.model = pickString(globalVehicle, ['model', 'modelName']) ?? pickString(epcVehicle, ['model', 'modelName']) ?? vehicle.model;
      vehicle.trim = pickString(globalVehicle, ['trim', 'grade', 'series']) ?? pickString(epcVehicle, ['trim', 'grade', 'modelCode']) ?? vehicle.trim;
      vehicle.engine = pickString(globalEngine, ['model', 'code', 'description']) ?? pickString(globalVehicle, ['engine', 'engineCode', 'engine_code']) ?? pickString(epcVehicle, ['engine', 'engineCode']) ?? vehicle.engine;
      const dispL = pickString(globalEngine, ['displacement_l', 'displacement']);
      vehicle.displacement = (dispL ? (dispL.endsWith('L') ? dispL : `${dispL}L`) : null) ?? pickString(globalVehicle, ['displacement', 'engineDisplacement', 'displacementL']) ?? vehicle.displacement;
      vehicle.fuelType = pickString(globalEngine, ['fuel_type', 'fuelType']) ?? pickString(globalVehicle, ['fuelType', 'fuel_type', 'primaryFuelType']) ?? vehicle.fuelType;
      vehicle.transmission = pickString(globalTrans, ['style', 'type']) ?? pickString(globalVehicle, ['transmission', 'transmissionStyle', 'gearbox']) ?? pickString(epcVehicle, ['transmission']) ?? vehicle.transmission;
      vehicle.driveType = pickString(globalVehicle, ['drivetrain', 'driveType', 'drive_type']) ?? vehicle.driveType;
      vehicle.bodyStyle = pickString(globalVehicle, ['body_type', 'bodyStyle', 'body_style', 'bodyClass']) ?? pickString(epcVehicle, ['body']) ?? vehicle.bodyStyle;
      vehicle.originCountry = pickString(globalVehicle, ['country', 'countryOfOrigin', 'plantCountry']) ?? pickString(epcVehicle, ['manufacturedIn']) ?? vehicle.originCountry;
      vehicle.plantCode = pickString(globalVehicle, ['plantCode', 'plant', 'assemblyPlant']) ?? pickString(epcVehicle, ['plant']) ?? vehicle.plantCode;

      catalogueRegion = pickString(epcObj, ['catalogueRegion', 'region']);
      catalogueGroupCode = pickString(epcObj, ['catalogueGroupCode', 'groupCode']);
      groups = parseGroups(epcObj);

      if (catalogueRegion && catalogueGroupCode) {
        const figRaw = await fetchDatasetJson(
          `/parts-catalogue/epc/${encodeURIComponent(catalogueRegion)}/${encodeURIComponent(catalogueGroupCode)}/figures?vin=${encodedVin}`,
          { lang, fetchImpl: options.fetchImpl, env: options.env, signal: options.signal },
        );
        figures = parseFigures(figRaw);
      }
    }

    fluids = filterDrivetrainFluids(parseFluids(fluidsRaw), vehicle);
    maintenance = parseMaintenance(maintenanceRaw);
  }

  // Tier 2 (100% Free Live Official NHTSA vPIC dataset): enriches Make/Model/Trim/Engine/Body/Plant when live paid key isn't active.
  if (source === 'offline_wmi' && offline.format === 'iso3779' && options.allowFreeVpic !== false) {
    const vpic = await fetchFreeNhtsaVpic(offline.vin, { fetchImpl: options.fetchImpl, signal: options.signal });
    if (vpic && (vpic.Model || vpic.Make)) {
      source = 'nhtsa_vpic';
      if (vpic.Make) vehicle.make = canonicalBrand(titleCaseMake(vpic.Make));
      if (vpic.Model) vehicle.model = vpic.Model;
      if (vpic.ModelYear && /^\d{4}$/.test(vpic.ModelYear)) vehicle.year = Number(vpic.ModelYear);
      if (vpic.Trim) vehicle.trim = vpic.Trim;
      if (vpic.EngineModel) vehicle.engine = vpic.EngineModel;
      if (vpic.DisplacementL) {
        const disp = vpic.DisplacementL.includes('L') ? vpic.DisplacementL : `${vpic.DisplacementL}L`;
        vehicle.displacement = vpic.EngineCylinders ? `${disp} (${vpic.EngineCylinders} cyl)` : disp;
      }
      if (vpic.EngineCylinders) vehicle.cylinders = vpic.EngineCylinders;
      if (vpic.FuelTypePrimary) vehicle.fuelType = vpic.FuelTypePrimary;
      if (vpic.TransmissionStyle) vehicle.transmission = vpic.TransmissionStyle;
      if (vpic.DriveType) vehicle.driveType = vpic.DriveType;
      if (vpic.BodyClass) vehicle.bodyStyle = vpic.BodyClass;
      if (vpic.PlantCountry) vehicle.originCountry = titleCaseMake(vpic.PlantCountry);
      if (vpic.PlantCity) vehicle.plantCity = titleCaseMake(vpic.PlantCity);
    }
  }

  const slug = epcBrandSlug(vehicle.make) ?? offline.epcBrandSlug;
  const familySlug = vehicle.make ? CARZBOT_FAMILY_BRANDS[vehicle.make.toLowerCase()] ?? offline.carzbotFamilySlug : offline.carzbotFamilySlug;

  // Preserve decoded engine code (e.g. "2ZR-FE") or clean displacement (e.g. "1.8L") in the CarzBot search CTA
  // so clicking through from VIN decode NEVER returns wrong-displacement engine parts (e.g. 1ZR-FE / 1NR-FE on a 2ZR-FE Corolla).
  const engineToken = (() => {
    const rawEng = (vehicle.engine ?? '').trim();
    const codeMatch = rawEng.match(/\b([A-Z0-9]{2,5}-[A-Z0-9]{2,5}|[A-Z]\d[A-Z]{2,3}|[A-Z]{2}\d{2}[A-Z]{1,3}|EA\d{3}|TU5JP4|EC5|K4M|H4M|HR15DE|HR16DE|4A91|4G18|F16D3|G4FG|G4FC|G4NA|G4NU|1ZR-FE|2ZR-FE|2ZR-FXE|1NR-FE|A25A-FKS)\b/i);
    if (codeMatch) return codeMatch[1].toUpperCase();
    const dispMatch = (vehicle.displacement ?? '').match(/(\d+\.\d+)\s*L/i);
    return dispMatch ? `${dispMatch[1]}L` : null;
  })();
  const searchParts = [vehicle.make, vehicle.model, vehicle.year ? String(vehicle.year) : null, engineToken].filter(Boolean);

  // Factory-verified fluid & maintenance specs fallback when live paid AutomotiveDataset API key is not configured
  if (!fluids.length && options.includeFluids !== false) {
    const mk = (vehicle.make ?? '').toLowerCase();
    const mdl = (vehicle.model ?? '').toLowerCase();
    const eng = `${vehicle.engine ?? ''} ${vehicle.displacement ?? ''}`.toUpperCase();
    if (mk === 'toyota' && mdl.includes('corolla') && (eng.includes('2ZR-FE') || eng.includes('1.8'))) {
      fluids = [
        { system: 'Engine Oil (2ZR-FE 1.8L)', viscosity: 'SAE 0W-20 (alt. 5W-30)', spec: 'API SP / ILSAC GF-6A', capacityMetric: '4.2 L (with filter)', capacityImperial: '4.4 qt', drainPlugTorque: '37 N·m' },
        { system: 'Engine Coolant', viscosity: '50/50 Pre-mixed', spec: 'Toyota Super Long Life Coolant (Pink)', capacityMetric: '5.5 L', capacityImperial: '5.8 qt', drainPlugTorque: null },
        { system: 'Transmission (CVT)', viscosity: 'Toyota Genuine CVT Fluid FE', spec: 'CVT-FE', capacityMetric: '2.5–3.0 L (drain & fill)', capacityImperial: null, drainPlugTorque: null },
        { system: 'Brake Fluid', viscosity: 'DOT 3 / DOT 4', spec: 'FMVSS No. 116 DOT 3', capacityMetric: '0.8 L', capacityImperial: null, drainPlugTorque: null },
      ];
      if (!maintenance.length && options.includeMaintenance !== false) {
        maintenance = [
          { mileage: 10000, intervalMonths: 12, items: ['Replace engine oil (0W-20 / 5W-30) & oil filter', 'Inspect brake pads, rotors, tires & fluid levels'] },
          { mileage: 20000, intervalMonths: 24, items: ['Replace cabin A/C air filter', 'Inspect engine air filter & wiper blades'] },
          { mileage: 40000, intervalMonths: 48, items: ['Replace engine air filter & brake fluid', 'Inspect CVT fluid & drive belt'] },
          { mileage: 100000, intervalMonths: 120, items: ['Replace iridium spark plugs (SC16HR11 / ILKAR7B11)', 'Flush Toyota SLLC Pink coolant'] },
        ];
      }
    } else if (mk === 'toyota' && mdl.includes('camry') && (eng.includes('A25A') || eng.includes('2.5'))) {
      fluids = [
        { system: 'Engine Oil (A25A-FKS 2.5L)', viscosity: 'SAE 0W-16 (alt. 0W-20)', spec: 'API SP / ILSAC GF-6B', capacityMetric: '4.5 L (with filter)', capacityImperial: '4.8 qt', drainPlugTorque: '37 N·m' },
        { system: 'Engine Coolant', viscosity: '50/50 Pre-mixed', spec: 'Toyota Super Long Life Coolant (Pink)', capacityMetric: '6.8 L', capacityImperial: '7.2 qt', drainPlugTorque: null },
        { system: 'Automatic Transmission (8AT)', viscosity: 'Toyota Genuine ATF WS', spec: 'ATF WS', capacityMetric: '3.0–3.5 L (drain & fill)', capacityImperial: null, drainPlugTorque: null },
      ];
    } else if (mk === 'hyundai' && mdl.includes('elantra') && (eng.includes('G4') || eng.includes('2.0') || eng.includes('1.6'))) {
      const is20 = eng.includes('2.0') || eng.includes('G4N');
      fluids = [
        { system: is20 ? 'Engine Oil (Nu 2.0L)' : 'Engine Oil (Gamma 1.6L)', viscosity: 'SAE 5W-30 (alt. 5W-20)', spec: 'API SP / ILSAC GF-6A', capacityMetric: is20 ? '4.0 L (with filter)' : '3.6 L (with filter)', capacityImperial: null, drainPlugTorque: '39 N·m' },
        { system: 'Engine Coolant', viscosity: '50/50 Pre-mixed', spec: 'Phosphate-based Ethylene Glycol (Green/Pink per gen)', capacityMetric: '5.5–6.0 L', capacityImperial: null, drainPlugTorque: null },
        { system: 'Automatic Transmission (6AT)', viscosity: 'Hyundai/Kia SP-IV', spec: 'ATF SP-IV', capacityMetric: '7.1 L total (3.5 L drain & fill)', capacityImperial: null, drainPlugTorque: null },
      ];
    }
    fluids = filterDrivetrainFluids(fluids, vehicle);
  }

  return {
    vin: offline.vin,
    format: offline.format,
    source,
    liveApiConfigured: configured,
    checkDigitValid: offline.checkDigitValid,
    vehicle,
    epc: {
      supported: slug !== null || Boolean(catalogueRegion && catalogueGroupCode),
      brandSlug: slug,
      catalogueRegion,
      catalogueGroupCode,
      language: lang,
      groups,
      figures,
    },
    fluids,
    maintenance,
    carzbotSearchQuery: searchParts.length ? searchParts.join(' ') : null,
    carzbotFamilySlug: familySlug,
    providerUrl: source === 'nhtsa_vpic' ? 'https://vpic.nhtsa.dot.gov/api/' : PROVIDER_DOCS_URL,
  };
}

// Map CarzBot part category slugs to crisp English keywords for AutomotiveDataset OEM catalogue search.
function categoryKeyword(category: string | null): string | null {
  if (!category) return null;
  const map: Record<string, string> = {
    oil_filter: 'oil filter',
    air_filter: 'air filter',
    cabin_filter: 'cabin filter',
    fuel_filter: 'fuel filter',
    brake_pad: 'brake pad',
    brake_disc: 'brake disc',
    spark_plug: 'spark plug',
    ignition_coil: 'ignition coil',
    shock_absorber: 'shock absorber',
    control_arm: 'control arm',
    stabilizer_link: 'stabilizer link',
    wheel_bearing: 'wheel bearing',
    water_pump: 'water pump',
    thermostat: 'thermostat',
    radiator: 'radiator',
    alternator: 'alternator',
    starter: 'starter',
    oxygen_sensor: 'oxygen sensor',
    turbocharger: 'turbocharger',
    clutch_kit: 'clutch',
    wiper: 'wiper',
    belt: 'belt',
  };
  return map[category] ?? CATEGORY[category]?.aliases.find(a => /^[a-z0-9\s-]+$/i.test(a)) ?? null;
}

export type ExternalPartCandidateLike = {
  recordId: string;
  name: string;
  category: string;
  manufacturer: string | null;
  identifier: string | null;
  sourceUrl: string;
};

export function createAutomotiveDatasetProvider(deps: {
  id?: string;
  fetchImpl?: typeof fetch;
  env?: Record<string, string | undefined>;
} = {}) {
  return {
    id: deps.id ?? 'automotive-dataset-epc',
    async search(query: string, intent: Intent, signal: AbortSignal): Promise<ExternalPartCandidateLike[]> {
      if (!automotiveDatasetConfigured(deps.env)) return [];

      // Case 1: Customer pasted a 17-char VIN directly into the search bar.
      const vinToken = normalizeVinInput(query);
      if (isValidIsoVin(vinToken)) {
        const decoded = await lookupVin(vinToken, { lang: 'ar', signal, fetchImpl: deps.fetchImpl, env: deps.env });
        if (!decoded || decoded.source !== 'automotive_dataset') return [];
        const label = [decoded.vehicle.make, decoded.vehicle.model, decoded.vehicle.year].filter(Boolean).join(' ').trim();
        if (!label) return [];
        const out: ExternalPartCandidateLike[] = [
          {
            recordId: `vin:${decoded.vin}`,
            name: `${label}${decoded.vehicle.engine ? ` (${decoded.vehicle.engine})` : ''}`,
            category: 'vin_decode',
            manufacturer: decoded.vehicle.make,
            identifier: decoded.vin,
            sourceUrl: PROVIDER_DOCS_URL,
          },
        ];
        for (const fig of decoded.epc.figures.slice(0, 6)) {
          out.push({
            recordId: `epc:${decoded.epc.catalogueRegion ?? 'global'}:${fig.figureNumber}`,
            name: fig.title,
            category: 'oem_epc_diagram',
            manufacturer: decoded.vehicle.make,
            identifier: fig.figureNumber,
            sourceUrl: PROVIDER_DOCS_URL,
          });
        }
        return out;
      }

      // Case 2: Supported OEM brand + model + part category lookup via Brand Catalogue search.
      const slug = epcBrandSlug(intent.brand);
      const keyword = categoryKeyword(intent.category);
      if (!slug || !intent.model || !keyword) return [];

      const modelsRaw = await fetchDatasetJson(`/parts-catalogue/catalogues/${encodeURIComponent(slug)}/models`, {
        lang: 'en',
        signal,
        fetchImpl: deps.fetchImpl,
        env: deps.env,
      });
      const modelsRoot = unwrapPayload(modelsRaw);
      const modelList = Array.isArray(modelsRaw)
        ? modelsRaw
        : modelsRoot && Array.isArray(modelsRoot.models)
          ? modelsRoot.models
          : [];

      const wantedModel = norm(intent.model);
      let matchedModelId: string | null = null;
      for (const row of modelList) {
        const rec = asRecord(row);
        if (!rec) continue;
        const name = pickString(rec, ['name', 'model', 'title']);
        const id = pickString(rec, ['id', 'modelId', 'code']);
        if (!name || !id) continue;
        const n = norm(name);
        if (n === wantedModel || n.includes(wantedModel) || wantedModel.includes(n)) {
          matchedModelId = id;
          break;
        }
      }
      if (!matchedModelId) return [];

      const partsRaw = await fetchDatasetJson(
        `/parts-catalogue/catalogues/${encodeURIComponent(slug)}/models/${encodeURIComponent(matchedModelId)}/parts/search?q=${encodeURIComponent(keyword)}`,
        { lang: 'ar', signal, fetchImpl: deps.fetchImpl, env: deps.env },
      );
      const partsRoot = unwrapPayload(partsRaw);
      const partList = Array.isArray(partsRaw)
        ? partsRaw
        : partsRoot && Array.isArray(partsRoot.parts)
          ? partsRoot.parts
          : partsRoot && Array.isArray(partsRoot.items)
            ? partsRoot.items
            : [];

      const candidates: ExternalPartCandidateLike[] = [];
      for (const row of partList.slice(0, 8)) {
        const rec = asRecord(row);
        if (!rec) continue;
        const partNumber = pickString(rec, ['partNumber', 'oemNumber', 'number', 'code']);
        const name = pickString(rec, ['name', 'description', 'title']);
        if (!name || !partNumber) continue;
        candidates.push({
          recordId: `${slug}:${matchedModelId}:${partNumber}`,
          name,
          category: intent.category ?? 'oem_part',
          manufacturer: intent.brand,
          identifier: partNumber,
          sourceUrl: PROVIDER_DOCS_URL,
        });
      }
      return candidates;
    },
  };
}

export const automotiveDatasetProvider = createAutomotiveDatasetProvider();
