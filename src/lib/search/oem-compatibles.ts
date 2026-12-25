import 'server-only';
import { getV2Sql } from '@/lib/v2-db';
import { sqlClient } from '@/db';
import { numberKey } from './intent';
import { loadV2CuratedOverrides } from './v2-search';
import type {
  OemAftermarketItem,
  OemCompatiblesResponse,
  OemCrossRefItem,
  OemSupplierOfferItem,
  OemVehicleFitment,
} from './automotive-dataset-types';

/**
 * OEM Cross-Reference & Inventory-Scoped Resolver — strictly powered by Neon `carzbot_v2`
 * (`WHERE pg.active = TRUE AND f.active = TRUE`) + live `carzbot_supplier_offers`.
 * Zero legacy `carzbot_catalog` or unverified static JSON leaks.
 */
export async function resolveOemCompatibles(
  partNumber: string,
  options: { inventorySkus?: string[] } = {},
): Promise<OemCompatiblesResponse> {
  const started = performance.now();
  const raw = partNumber.trim();
  const normalized = numberKey(raw);

  const inventoryMap = new Map<string, string>();
  for (const sku of (options.inventorySkus ?? []).slice(0, 500)) {
    const clean = sku.trim();
    const k = numberKey(clean);
    if (k.length >= 3 && !inventoryMap.has(k)) inventoryMap.set(k, clean);
  }
  const inventoryActive = inventoryMap.size > 0;

  if (normalized.length < 4) {
    return {
      query: raw,
      normalizedPartNumber: normalized,
      found: false,
      responseTimeMs: Math.round(performance.now() - started),
      partNameAr: null,
      partNameEn: null,
      category: null,
      dimensionsMm: null,
      oeCrossReferences: [],
      aftermarketEquivalents: [],
      compatibleVehicles: [],
      supplierOffers: [],
      inventoryFilter: {
        active: inventoryActive,
        suppliedSkus: inventoryMap.size,
        matchedSkus: [],
        unstockedEquivalentsCount: 0,
      },
    };
  }

  const sql = getV2Sql();
  const oeMap = new Map<string, OemCrossRefItem>();
  const aftermarketMap = new Map<string, OemAftermarketItem>();
  const vehicleMap = new Map<string, OemVehicleFitment>();
  const offerMap = new Map<string, OemSupplierOfferItem>();
  let category: string | null = null;
  let partNameAr: string | null = null;
  let partNameEn: string | null = null;

  if (sql) {
    const overrides = await loadV2CuratedOverrides();
    const matchedGroups = (await sql`
      SELECT DISTINCT pg.id, pg.category, pg.name_ar, pg.name_en
      FROM carzbot_v2.part_numbers pn
      JOIN carzbot_v2.part_groups pg ON pg.id = pn.part_group_id
      JOIN carzbot_v2.families f ON f.slug = pg.family_slug
      WHERE pg.active = TRUE AND f.active = TRUE
        AND pn.mpn_norm = ${normalized}
      LIMIT 12
    `) as unknown as Array<{ id: string; category: string; name_ar: string; name_en: string }>;

    const activeIds = matchedGroups
      .filter(g => !overrides.get(g.id)?.suppressed)
      .map(g => g.id);

    if (activeIds.length > 0) {
      const first = matchedGroups.find(g => g.id === activeIds[0])!;
      category = first.category;
      partNameAr = overrides.get(first.id)?.nameAr ?? first.name_ar;
      partNameEn = first.name_en;

      const [pnRows, vfRows] = await Promise.all([
        sql`
          SELECT brand, mpn, mpn_norm, kind, source_url, pg.category
          FROM carzbot_v2.part_numbers pn
          JOIN carzbot_v2.part_groups pg ON pg.id = pn.part_group_id
          WHERE pn.part_group_id = ANY(${activeIds}::text[])
          ORDER BY pn.brand_rank DESC, pn.kind ASC
        ` as unknown as Promise<Array<{
          brand: string;
          mpn: string;
          mpn_norm: string;
          kind: string;
          source_url: string;
          category: string;
        }>>,
        sql`
          SELECT brand_en, model_en, years_label, engine_spec
          FROM carzbot_v2.vehicle_fitments
          WHERE part_group_id = ANY(${activeIds}::text[]) AND is_egypt_market = TRUE
          ORDER BY egypt_rank_score DESC, fitment_role ASC
          LIMIT 120
        ` as unknown as Promise<Array<{
          brand_en: string;
          model_en: string;
          years_label: string;
          engine_spec: string;
        }>>,
      ]);

      for (const pn of pnRows) {
        if (pn.kind === 'oem') {
          const mk = `${pn.brand.toUpperCase()}|${pn.mpn_norm}`;
          if (!oeMap.has(mk)) {
            oeMap.set(mk, { issuer: pn.brand, number: pn.mpn, normalized: pn.mpn_norm });
          }
        } else {
          const ak = `${pn.brand.toLowerCase()}|${pn.mpn_norm}`;
          if (!aftermarketMap.has(ak)) {
            aftermarketMap.set(ak, {
              brand: pn.brand,
              mpn: pn.mpn,
              normalized: pn.mpn_norm,
              category: pn.category,
              dimensionsMm: null,
              sourceUrl: pn.source_url?.startsWith('https://') ? pn.source_url : null,
              inRetailerStock: inventoryMap.has(pn.mpn_norm),
            });
          }
        }
      }

      for (const vf of vfRows) {
        const vk = `${vf.brand_en.toLowerCase()}|${vf.model_en.toLowerCase()}`;
        if (!vehicleMap.has(vk)) {
          vehicleMap.set(vk, {
            brand: vf.brand_en,
            model: vf.model_en,
            years: vf.years_label || '—',
            engine: vf.engine_spec || null,
          });
        }
      }
    }
  }

  // Attach live supplier offers matching any resolved part number (fail-soft)
  try {
    const lookupKeys = [
      normalized,
      ...[...aftermarketMap.values()].map(a => a.normalized),
      ...[...oeMap.values()].map(o => o.normalized),
    ].slice(0, 40);
    const offerRows = (await sqlClient`
      SELECT supplier_name, price_egp, stock, mpn
      FROM carzbot_supplier_offers
      WHERE active = TRUE AND stock <> 'sold_out' AND expires_at > now()
        AND upper(regexp_replace(mpn, '[^A-Za-z0-9]', '', 'g')) = ANY(${lookupKeys}::text[])
      LIMIT 20
    `) as unknown as Array<{ supplier_name: string; price_egp: number | null; stock: string; mpn: string }>;
    for (const o of offerRows) {
      const ok = `${o.supplier_name}|${o.mpn}`;
      if (!offerMap.has(ok)) {
        offerMap.set(ok, {
          supplier: o.supplier_name,
          priceEgp: typeof o.price_egp === 'number' ? o.price_egp : null,
          stock: o.stock === 'available' ? 'available' : 'limited',
          mpn: o.mpn,
        });
      }
    }
  } catch {
    // Supplier offers table optional
  }

  const matchedSet = new Set<string>();
  const allEquivKeys = new Set<string>([normalized]);
  for (const oe of oeMap.values()) allEquivKeys.add(oe.normalized);
  for (const eq of aftermarketMap.values()) allEquivKeys.add(eq.normalized);

  if (inventoryActive) {
    for (const key of allEquivKeys) {
      const originalSku = inventoryMap.get(key);
      if (originalSku) matchedSet.add(originalSku);
    }
  }

  const oeCrossReferences = [...oeMap.values()].slice(0, 60);
  const aftermarketEquivalents = [...aftermarketMap.values()]
    .sort((a, b) => Number(b.inRetailerStock) - Number(a.inRetailerStock))
    .slice(0, 40);
  const compatibleVehicles = [...vehicleMap.values()].slice(0, 80);
  const supplierOffers = [...offerMap.values()].slice(0, 20);
  const found = oeCrossReferences.length > 0 || aftermarketEquivalents.length > 0 || compatibleVehicles.length > 0;

  return {
    query: raw,
    normalizedPartNumber: normalized,
    found,
    responseTimeMs: Math.max(1, Math.round(performance.now() - started)),
    partNameAr,
    partNameEn,
    category,
    dimensionsMm: null,
    oeCrossReferences,
    aftermarketEquivalents,
    compatibleVehicles,
    supplierOffers,
    inventoryFilter: {
      active: inventoryActive,
      suppliedSkus: inventoryMap.size,
      matchedSkus: [...matchedSet],
      unstockedEquivalentsCount: inventoryActive
        ? Math.max(0, aftermarketEquivalents.length - aftermarketEquivalents.filter(a => a.inRetailerStock).length)
        : 0,
    },
  };
}
