import 'server-only';
import { getV2Sql } from '@/lib/v2-db';
import type { Intent, VehicleName } from './intent';
import type { ConfidenceTier, DonorRegion, FamilyDonor, FamilyPart, FamilyReplacement } from './families/types';
import {
  allowedCategoriesForIntent,
  applyOverridesToParts,
  filterActiveV2Ids,
  loadV2ActiveVehicles,
  loadV2CuratedOverrides,
  searchNeonV2,
} from './v2-search';
import { attachOffersToFamilyParts } from './offers';

export async function loadDynamicV2VehicleNames(): Promise<VehicleName[]> {
  return loadV2ActiveVehicles();
}

const TYPESENSE_TIMEOUT_MS = 1_600;
const SUGGEST_TIMEOUT_MS = 900;

function tsConfig(): { baseUrl: string; apiKey: string } | null {
  const baseUrl = process.env.TYPESENSE_URL?.trim().replace(/\/+$/, '');
  const apiKey = process.env.TYPESENSE_API_KEY?.trim();
  if (!baseUrl || !apiKey) return null;
  return { baseUrl, apiKey };
}

type TypesenseDoc = {
  id: string;
  family_slug: string;
  system_slug: string;
  category: string;
  photo_category?: string;
  source_kind: string;
  best_tier?: string;
  name_ar: string;
  name_en: string;
  specs?: string;
  warnings?: string;
  oem_numbers?: string[];
  aftermarket_mpns?: string[];
  part_brands?: string[];
  vehicles?: string[];
  vehicles_ar?: string[];
  vehicle_brands?: string[];
  top_donors_json?: string;
  top_reps_json?: string;
  safety_sensitive?: boolean;
  egypt_top_score?: number;
};

type TypesenseSearchResponse = {
  found?: number;
  search_time_ms?: number;
  hits?: Array<{ document: TypesenseDoc }>;
};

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

function safeTier(raw: string | undefined): ConfidenceTier {
  return raw && VALID_TIERS.has(raw as ConfidenceTier)
    ? (raw as ConfidenceTier)
    : 'manufacturer_catalog';
}

function parseYearBounds(years: string): [number, number] | null {
  const nums = years.match(/(?:19|20)\d{2}/g)?.map(Number) ?? [];
  if (!nums.length) return null;
  const start = Math.min(...nums);
  const openEnded = /present|\+/i.test(years);
  const end = openEnded ? 2030 : nums.length >= 2 ? Math.max(...nums) : start + 2;
  return [start, end];
}

function safeRegion(raw: string | undefined): DonorRegion {
  return raw && VALID_REGIONS.has(raw as DonorRegion)
    ? (raw as DonorRegion)
    : 'Japanese_Korean';
}

function docToFamilyPart(doc: TypesenseDoc): FamilyPart {
  let rawDonors: Array<Record<string, unknown>> = [];
  let rawReps: Array<Record<string, unknown>> = [];
  try {
    if (doc.top_donors_json) rawDonors = JSON.parse(doc.top_donors_json);
  } catch {
    rawDonors = [];
  }
  try {
    if (doc.top_reps_json) rawReps = JSON.parse(doc.top_reps_json);
  } catch {
    rawReps = [];
  }

  const donors: FamilyDonor[] = rawDonors.slice(0, 8).map((d) => ({
    brand: String(d.brand ?? ''),
    model: String(d.model ?? ''),
    years: String(d.years ?? '—'),
    engine: String(d.engine ?? ''),
    region: safeRegion(typeof d.region === 'string' ? d.region : undefined),
    sharedNumber: String(d.sharedNumber ?? ''),
    tier: safeTier(typeof d.tier === 'string' ? d.tier : undefined),
    sourceUrl: String(d.sourceUrl ?? ''),
    notes: String(d.notes ?? ''),
  })).filter((d) => d.brand && d.model);

  const replacements: FamilyReplacement[] = rawReps
    .filter((r) => String(r.kind ?? 'aftermarket') !== 'oem')
    .slice(0, 6)
    .map((r) => ({
      brand: String(r.brand ?? ''),
      mpn: String(r.mpn ?? ''),
      tier: safeTier(typeof r.tier === 'string' ? r.tier : undefined),
      sourceUrl: String(r.sourceUrl ?? ''),
      notes: String(r.notes ?? ''),
    }))
    .filter((r) => r.brand && r.mpn);

  if (!replacements.length && doc.aftermarket_mpns?.length) {
    for (const mpn of doc.aftermarket_mpns.slice(0, 3)) {
      replacements.push({
        brand: doc.part_brands?.[0] ?? 'Verified Replacement',
        mpn,
        tier: safeTier(doc.best_tier),
        sourceUrl: '',
        notes: 'CarzBot 2.0 Egypt Catalog',
      });
    }
  }

  return {
    id: doc.id,
    system: doc.system_slug || 'engine',
    category: doc.category || 'engine_assembly',
    photoCategory: doc.photo_category || doc.category || 'engine_assembly',
    safetySensitive: Boolean(doc.safety_sensitive),
    bestTier: safeTier(doc.best_tier),
    nameEn: doc.name_en || doc.id,
    nameAr: doc.name_ar || doc.name_en || doc.id,
    position: '',
    vgvModels: (doc.vehicles ?? []).slice(0, 5),
    engineCodes: [],
    oemNumbers: (doc.oem_numbers ?? []).slice(0, 10),
    specs: doc.specs || '',
    warnings: doc.warnings || '',
    replacements,
    donors,
  };
}

export async function typesenseHealth(): Promise<{
  ok: boolean;
  collection?: string;
  numDocuments?: number;
}> {
  const cfg = tsConfig();
  if (!cfg) return { ok: false };
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TYPESENSE_TIMEOUT_MS);
  try {
    const res = await fetch(`${cfg.baseUrl}/collections/carzbot_parts_live`, {
      headers: { 'X-TYPESENSE-API-KEY': cfg.apiKey, Accept: 'application/json' },
      signal: controller.signal,
      cache: 'no-store',
    });
    if (!res.ok) return { ok: false };
    const data = (await res.json()) as { name?: string; num_documents?: number };
    return {
      ok: true,
      collection: data.name,
      numDocuments: Number(data.num_documents ?? 0),
    };
  } catch {
    return { ok: false };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Queries live Typesense `carzbot_parts_live` (hosted on Oracle VPS) to enrich search results
 * with Egypt-filtered DENSO, KYB, MANN, NGK, BOSCH, VGV 2,310-OEM Factory, and Bedrock-approved parts.
 * Strictly respects category & vehicle boundaries, deduplicates against existingIds, and fails closed on timeout.
 */
export async function searchTypesenseV2(
  intent: Intent,
  rawQuery: string,
  existingIds: Set<string>,
  maxResults = 6,
): Promise<FamilyPart[]> {
  const cfg = tsConfig();
  if (!cfg) return [];
  if (intent.mode === 'unknown' || intent.unresolvedVehicle || intent.chooseFilter || intent.compareWith) {
    return [];
  }

  const params = new URLSearchParams();
  const filters: string[] = [];

  if (intent.exactNumber) {
    params.set('q', intent.exactNumber);
    params.set('query_by', 'oem_numbers,aftermarket_mpns,name_en');
    params.set('num_typos', '0');
    params.set('per_page', String(maxResults + 4));
    if (intent.category) filters.push(`category:=${intent.category}`);
  } else if (intent.brand && intent.model) {
    const tsModel = intent.model
      .replace(/^([a-z])\s+(class)$/i, '$1-$2')
      .replace(/^(cx|cr|hr|zr|id)\s+([a-z0-9]+)$/i, '$1-$2');
    const qParts = [intent.brand, tsModel].filter(Boolean).join(' ');
    params.set('q', qParts);
    params.set('query_by', 'vehicles,vehicles_ar,name_en,name_ar');
    params.set('query_by_weights', '4,4,2,2');
    params.set('num_typos', '1');
    params.set('sort_by', '_text_match:desc,egypt_top_score:desc');
    params.set('per_page', String(maxResults + 6));
    if (intent.category) {
      const cats = allowedCategoriesForIntent(intent.category);
      filters.push(cats.length === 1 ? `category:=${cats[0]}` : `category:=[${cats.join(',')}]`);
    } else {
      // For vehicle-only queries, prioritize top verified maintenance & aftermarket catalogs over raw trim clips
      filters.push('source_kind:=[master_family,mannfilter_catalog,denso_catalog,ngk_catalog,bosch_catalog,kyb_catalog,llm_approved,admin_manual]');
    }
  } else {
    return [];
  }

  if (filters.length) {
    params.set('filter_by', filters.join(' && '));
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TYPESENSE_TIMEOUT_MS);
  try {
    const res = await fetch(
      `${cfg.baseUrl}/collections/carzbot_parts_live/documents/search?${params.toString()}`,
      {
        headers: { 'X-TYPESENSE-API-KEY': cfg.apiKey, Accept: 'application/json' },
        signal: controller.signal,
        cache: 'no-store',
      },
    );
    if (!res.ok) return [];
    const data = (await res.json()) as TypesenseSearchResponse;
    const out: FamilyPart[] = [];
    const seen = new Set(existingIds);

    for (const hit of data.hits ?? []) {
      const doc = hit.document;
      if (!doc?.id || seen.has(doc.id)) continue;
      // Extra strict guard on non-exact searches: ensure the searched model actually appears in the part's Egypt vehicles
      // AND strictly honor intent.year when specified!
      if (!intent.exactNumber && intent.model) {
        const cleanModel = intent.model.toLowerCase().replace(/[-/]+/g, ' ').trim();
        const needle = cleanModel.split(/\s+/)[0] ?? '';
        const brandNeedle = (intent.brand ?? '').toLowerCase().replace(/[-/]+/g, ' ').trim();
        const vehText = `${(doc.vehicles ?? []).join(' ')} ${doc.name_en} ${doc.name_ar}`
          .toLowerCase()
          .replace(/[-/]+/g, ' ');
        if (needle.length >= 2 && !vehText.includes(needle)) continue;
        if (needle.length === 1) {
          const bTok = brandNeedle.split(/\s+/)[0] ?? '';
          const multiWord = cleanModel.includes(' ');
          const hasMatch = multiWord
            ? vehText.includes(cleanModel)
            : new RegExp(`(?:^|[^a-z0-9])${needle}(?:[^a-z0-9]|$)`).test(vehText);
          if ((bTok && !vehText.includes(bTok)) || !hasMatch) continue;
        }
        if (intent.year && doc.top_donors_json) {
          try {
            const parsedDonors = JSON.parse(doc.top_donors_json) as Array<{ brand?: string; model?: string; years?: string }>;
            const matchedDonors = parsedDonors.filter((d) => {
              const b = String(d.brand ?? '').toLowerCase();
              const m = String(d.model ?? '').toLowerCase();
              return (!brandNeedle || b.includes(brandNeedle) || brandNeedle.includes(b)) && (needle.length < 2 || m.includes(needle));
            });
            if (matchedDonors.length > 0) {
              const yearOk = matchedDonors.some((d) => {
                const bounds = parseYearBounds(String(d.years ?? ''));
                if (!bounds) return true;
                return intent.year! >= bounds[0] && intent.year! <= bounds[1];
              });
              if (!yearOk) continue;
            }
          } catch {
            // ignore malformed JSON
          }
        }
      }
      seen.add(doc.id);
      out.push(docToFamilyPart(doc));
      if (out.length >= maxResults) break;
    }
    const activeIds = await filterActiveV2Ids(out.map((p) => p.id));
    const overrides = await loadV2CuratedOverrides();
    const clean = applyOverridesToParts(
      out.filter((p) => activeIds.has(p.id)),
      overrides,
    );
    return clean;
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Resilient Single-Source-of-Truth `carzbot_v2` Search:
 * - For structured vehicle queries (`intent.brand && intent.model`), ALWAYS runs direct Neon Postgres SQL
 *   (`searchNeonV2`) as primary so generation isolation, position (front/rear), engine code, exact year bounds,
 *   active quarantine, and `curated_overrides` behave 100% identically whether Typesense is ON or OFF.
 * - Uses Typesense acceleration ONLY for exact-number lookups when configured (still filtered by live Neon
 *   `active = TRUE` + `curated_overrides`, with automatic `searchNeonV2` fallback).
 */
export async function searchV2Unified(
  intent: Intent,
  rawQuery: string,
  categoriesOverride?: string[],
  maxResults = 8,
): Promise<FamilyPart[]> {
  if (intent.mode === 'unknown' || intent.unresolvedVehicle || intent.chooseFilter) {
    return [];
  }
  // Structured vehicle queries ALWAYS go through Neon SQL primary for exact generation/year/position fidelity
  if (intent.brand && intent.model) {
    return searchNeonV2(intent, categoriesOverride, maxResults);
  }
  // Exact-number lookups can use Typesense fast path (filtered by live active IDs + overrides) with Neon fallback
  if (intent.exactNumber && tsConfig()) {
    const tsHits = await searchTypesenseV2(intent, rawQuery, new Set(), maxResults);
    if (tsHits.length > 0) return tsHits;
  }
  return searchNeonV2(intent, categoriesOverride, maxResults);
}

export async function typesenseSuggestV2(rawQuery: string, en: boolean, limit = 3): Promise<string[]> {
  const cfg = tsConfig();
  if (!cfg || rawQuery.trim().length < 2) return [];
  const params = new URLSearchParams({
    q: rawQuery.trim(),
    query_by: 'name_ar,name_en,vehicles_ar,vehicles,oem_numbers,aftermarket_mpns',
    per_page: String(limit),
    num_typos: '1',
    sort_by: '_text_match:desc,egypt_top_score:desc',
  });

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), SUGGEST_TIMEOUT_MS);
  try {
    const res = await fetch(
      `${cfg.baseUrl}/collections/carzbot_parts_live/documents/search?${params.toString()}`,
      {
        headers: { 'X-TYPESENSE-API-KEY': cfg.apiKey, Accept: 'application/json' },
        signal: controller.signal,
        cache: 'no-store',
      },
    );
    if (!res.ok) return [];
    const data = (await res.json()) as TypesenseSearchResponse;
    const labels: string[] = [];
    for (const hit of data.hits ?? []) {
      const doc = hit.document;
      if (!doc) continue;
      const lbl = (en ? doc.name_en : doc.name_ar || doc.name_en).replace(/\s*\([^)]*\)\s*/g, ' ').trim();
      if (lbl && !labels.includes(lbl)) labels.push(lbl);
    }
    return labels;
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Loads any live CarzBot 2.0 part detail (`denso:*`, `kyb:*`, `mann:*`, `ngk:*`, `bosch:*`, `llm:*`, etc.)
 * directly from Neon `carzbot_v2` so every Typesense search result has a real, shareable `/parts/[id]` page.
 */
export async function getV2PartById(id: string): Promise<{ familySlug: string; part: FamilyPart } | null> {
  if (!id || !id.includes(':')) return null;
  const sql = getV2Sql();
  if (!sql) return null;
  try {
    const [pgRows, overrides] = await Promise.all([
      sql`
        SELECT pg.id, pg.family_slug, pg.system_slug, pg.category, pg.photo_category, pg.name_en, pg.name_ar,
               pg.position, pg.specs, pg.warnings, pg.safety_sensitive, pg.best_tier
        FROM carzbot_v2.part_groups pg
        JOIN carzbot_v2.families f ON f.slug = pg.family_slug
        WHERE pg.id = ${id} AND pg.active = TRUE AND f.active = TRUE
        LIMIT 1
      `,
      loadV2CuratedOverrides(),
    ]);
    const row = pgRows[0] as Record<string, unknown> | undefined;
    if (!row) return null;
    const ov = overrides.get(id);
    if (ov?.suppressed) return null;

    const [numRows, fitRows] = await Promise.all([
      sql`
        SELECT brand, mpn, kind, confidence_tier, source_url, notes
        FROM carzbot_v2.part_numbers
        WHERE part_group_id = ${id}
        ORDER BY brand_rank DESC, kind ASC
        LIMIT 30
      `,
      sql`
        SELECT brand_en, model_en, years_label, engine_spec, region, shared_number,
               confidence_tier, source_url, notes
        FROM carzbot_v2.vehicle_fitments
        WHERE part_group_id = ${id} AND is_egypt_market = TRUE
        ORDER BY egypt_rank_score DESC, fitment_role ASC
        LIMIT 25
      `,
    ]);

    const oemNumbers: string[] = [];
    const replacements: FamilyReplacement[] = [];
    for (const r of numRows as Array<Record<string, unknown>>) {
      const mpn = String(r.mpn ?? '');
      if (!mpn) continue;
      if (r.kind === 'oem') {
        if (!oemNumbers.includes(mpn)) oemNumbers.push(mpn);
      } else {
        replacements.push({
          brand: String(r.brand ?? ''),
          mpn,
          tier: safeTier(typeof r.confidence_tier === 'string' ? r.confidence_tier : undefined),
          sourceUrl: String(r.source_url ?? ''),
          notes: String(r.notes ?? ''),
        });
      }
    }

    const donors: FamilyDonor[] = (fitRows as Array<Record<string, unknown>>).map((f) => ({
      brand: String(f.brand_en ?? ''),
      model: String(f.model_en ?? ''),
      years: String(f.years_label || '—'),
      engine: String(f.engine_spec ?? ''),
      region: safeRegion(typeof f.region === 'string' ? f.region : undefined),
      sharedNumber: String(f.shared_number ?? ''),
      tier: safeTier(typeof f.confidence_tier === 'string' ? f.confidence_tier : undefined),
      sourceUrl: String(f.source_url ?? ''),
      notes: String(f.notes ?? ''),
    }));

    const part: FamilyPart = {
      id: String(row.id),
      system: String(row.system_slug || 'engine'),
      category: String(row.category || 'engine_assembly'),
      photoCategory: String(row.photo_category || row.category || 'engine_assembly'),
      safetySensitive: Boolean(row.safety_sensitive),
      bestTier: safeTier(typeof row.best_tier === 'string' ? row.best_tier : undefined),
      nameEn: String(row.name_en || row.id),
      nameAr: ov?.nameAr || String(row.name_ar || row.name_en || row.id),
      position: String(row.position || ''),
      vgvModels: donors.slice(0, 6).map((d) => `${d.brand} ${d.model}`),
      engineCodes: [...new Set(donors.map((d) => d.engine).filter(Boolean))].slice(0, 4),
      oemNumbers,
      specs: String(row.specs || ''),
      warnings: String(row.warnings || ''),
      replacements,
      donors,
    };

    await attachOffersToFamilyParts([part]);

    return {
      familySlug: String(row.family_slug || 'vgv'),
      part,
    };
  } catch {
    return null;
  }
}
