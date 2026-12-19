import 'server-only';
import { sqlClient } from '@/db';
import { CATEGORY, numberKey, parseSearch } from './intent';
import { activeCatalog, publishedHits } from './release-search';
import { attachDimensions } from './technical';
import { attachOffers } from './offers';
import { getFamilyPartById, searchFamilies } from './families';
import type {
  OemAftermarketItem,
  OemCompatiblesResponse,
  OemCrossRefItem,
  OemSupplierOfferItem,
  OemVehicleFitment,
} from './automotive-dataset-types';

function formatAppYear(app: { model_year?: unknown; production_from?: unknown; production_to?: unknown }): string {
  if (typeof app.model_year === 'number' || (typeof app.model_year === 'string' && /^\d{4}/.test(app.model_year))) {
    return String(app.model_year).slice(0, 4);
  }
  const f = typeof app.production_from === 'string' ? app.production_from.slice(0, 4) : '';
  const t = typeof app.production_to === 'string' ? app.production_to.slice(0, 4) : '';
  if (f && t) return f === t ? f : `${f}–${t}`;
  if (f) return `${f}+`;
  return '—';
}

/**
 * AutoWiz + PartWiz quality OEM Cross-Reference & Inventory-Scoped Resolver.
 * - Accepts ANY OEM or aftermarket part number (spaces, dashes, slashes ignored).
 * - Resolves OE-to-OE cross-references, OE-to-aftermarket equivalents, physical dimensions (mm),
 *   full vehicle fitment (Brand | Model | Years | Engine), live CarzBot supplier offers,
 *   AND optional retailer inventory SKU matching (AutoWiz's signature B2B workflow).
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

  const intent = {
    ...parseSearch('', []),
    mode: 'identifier' as const,
    exactNumber: normalized,
  };

  // Query BOTH Family Master DBs (local instant) AND Live Published Neon Catalog (with OE chains + offers)
  const familyParts = searchFamilies(intent, raw);
  let hits: Awaited<ReturnType<typeof publishedHits>> = [];
  try {
    const catalog = await activeCatalog(sqlClient, false);
    if (catalog.sha) {
      hits = await publishedHits(sqlClient, catalog, intent);
      attachDimensions(hits);
      await attachOffers(hits).catch(() => {});
    }
  } catch {
    // Allow Family Master DB lookups to still work offline / without DB
  }

  const oeMap = new Map<string, OemCrossRefItem>();
  const aftermarketMap = new Map<string, OemAftermarketItem>();
  const vehicleMap = new Map<string, OemVehicleFitment>();
  const offerMap = new Map<string, OemSupplierOfferItem>();
  let category: string | null = null;
  let partNameAr: string | null = null;
  let partNameEn: string | null = null;
  let dimensionsMm: number[] | null = null;

  // 1) Collect from Live Published Neon Catalog (MANN, WIX, BIG Filter, MASUMA, etc. + OE links)
  for (const hit of hits) {
    if (!category) category = hit.category;
    if (!partNameAr) partNameAr = CATEGORY[hit.category]?.label ?? hit.name;
    if (!partNameEn) {
      partNameEn = hit.category
        .split('_')
        .map(w => w.charAt(0).toUpperCase() + w.slice(1))
        .join(' ');
    }
    const mm = hit.measurement?.mm ?? null;
    if (!dimensionsMm && mm?.length) dimensionsMm = mm;

    const mpnKey = numberKey(hit.mpn);
    const brandName = (hit.manufacturer ?? hit.supplier ?? 'OEM').trim();
    if (mpnKey) {
      const key = `${brandName.toLowerCase()}|${mpnKey}`;
      if (!aftermarketMap.has(key)) {
        aftermarketMap.set(key, {
          brand: brandName,
          mpn: hit.mpn,
          normalized: mpnKey,
          category: hit.category,
          dimensionsMm: mm,
          sourceUrl: hit.applications[0]?.source?.startsWith('https://') ? hit.applications[0].source : null,
          inRetailerStock: inventoryMap.has(mpnKey),
        });
      }
    }

    for (const oe of hit.oeReferences ?? []) {
      const k = numberKey(oe.number);
      if (!k) continue;
      const mapKey = `${oe.issuer.toUpperCase()}|${k}`;
      if (!oeMap.has(mapKey)) {
        oeMap.set(mapKey, { issuer: oe.issuer, number: oe.number, normalized: k });
      }
    }

    for (const sh of hit.shared ?? []) {
      const sk = numberKey(sh.mpn);
      if (sk) {
        const key = `${sh.maker.toLowerCase()}|${sk}`;
        if (!aftermarketMap.has(key)) {
          aftermarketMap.set(key, {
            brand: sh.maker,
            mpn: sh.mpn,
            normalized: sk,
            category: hit.category,
            dimensionsMm: null,
            sourceUrl: null,
            inRetailerStock: inventoryMap.has(sk),
          });
        }
      }
      for (const oePart of sh.oe.split('·')) {
        const cleanOe = oePart.trim();
        const ok = numberKey(cleanOe);
        if (ok) {
          const mapKey = `${sh.issuer.toUpperCase()}|${ok}`;
          if (!oeMap.has(mapKey)) {
            oeMap.set(mapKey, { issuer: sh.issuer, number: cleanOe, normalized: ok });
          }
        }
      }
    }

    for (const app of hit.applications) {
      const b = String(app.brand ?? '').trim();
      const m = String(app.model ?? '').trim();
      if (!b || !m) continue;
      const vk = `${b.toLowerCase()}|${m.toLowerCase()}`;
      if (!vehicleMap.has(vk)) {
        vehicleMap.set(vk, {
          brand: b,
          model: m,
          years: formatAppYear(app),
          engine: app.engine_code ? String(app.engine_code) : null,
        });
      }
    }

    for (const rel of hit.related ?? []) {
      const vk = `${rel.brand.toLowerCase()}|${rel.model.toLowerCase()}`;
      if (!vehicleMap.has(vk)) {
        const y = rel.from ? `${rel.from.slice(0, 4)}${rel.to ? `–${rel.to.slice(0, 4)}` : '+'}` : '—';
        vehicleMap.set(vk, { brand: rel.brand, model: rel.model, years: y, engine: null });
      }
    }

    for (const offer of hit.offers ?? []) {
      const ok = `${offer.name}|${hit.mpn}`;
      if (!offerMap.has(ok)) {
        offerMap.set(ok, {
          supplier: offer.name,
          priceEgp: typeof offer.price === 'number' ? offer.price : null,
          stock: offer.available ? 'available' : 'limited',
          mpn: hit.mpn,
        });
      }
    }
  }

  // 2) Merge CarzBot Family Master DBs (all 8 interconnected Egypt Master Families)
  for (const fp of familyParts) {
    if (!category) category = fp.category;
    if (!partNameAr) partNameAr = fp.nameAr;
    if (!partNameEn) partNameEn = fp.nameEn;

    const owner = getFamilyPartById(fp.id);
    const famBrand = owner?.family.family.brand ?? 'OEM';
    const modelBySlug = new Map((owner?.family.models ?? []).map(m => [m.slug, m]));

    for (const oem of fp.oemNumbers) {
      const k = numberKey(oem);
      if (!k) continue;
      const mapKey = `${famBrand.toUpperCase()}|${k}`;
      if (!oeMap.has(mapKey)) {
        oeMap.set(mapKey, { issuer: famBrand, number: oem, normalized: k });
      }
    }
    for (const rep of fp.replacements) {
      const rk = numberKey(rep.mpn);
      if (!rk) continue;
      const key = `${rep.brand.toLowerCase()}|${rk}`;
      if (!aftermarketMap.has(key)) {
        aftermarketMap.set(key, {
          brand: rep.brand,
          mpn: rep.mpn,
          normalized: rk,
          category: fp.category,
          dimensionsMm: null,
          sourceUrl: rep.sourceUrl.startsWith('https://') ? rep.sourceUrl : null,
          inRetailerStock: inventoryMap.has(rk),
        });
      }
    }
    for (const slug of fp.vgvModels) {
      const rec = modelBySlug.get(slug);
      const brandLabel = rec?.brand ?? famBrand;
      const modelLabel = rec
        ? rec.name.replace(new RegExp(`^(?:Sinotruk\\s+)?${brandLabel}\\s+`, 'i'), '').trim()
        : slug.toUpperCase().replace(/-/g, ' ').replace('PRO', 'Pro').replace('PLUS', 'Plus');
      const vk = `${brandLabel.toLowerCase()}|${modelLabel.toLowerCase()}`;
      if (!vehicleMap.has(vk)) {
        vehicleMap.set(vk, {
          brand: brandLabel,
          model: modelLabel,
          years: rec?.years ?? (slug.startsWith('bolden') ? '2024+' : slug === 'u70' ? '2019+' : '2021+'),
          engine: fp.engineCodes[0] ?? null,
        });
      }
    }
    for (const donor of fp.donors) {
      const vk = `${donor.brand.toLowerCase()}|${donor.model.toLowerCase()}`;
      if (!vehicleMap.has(vk)) {
        vehicleMap.set(vk, {
          brand: donor.brand,
          model: donor.model,
          years: donor.years || '—',
          engine: donor.engine || null,
        });
      }
    }
  }

  // Compute AutoWiz-style retailer inventory intersection across ALL resolved OE & aftermarket numbers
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
    dimensionsMm,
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
