import 'server-only';
import { sqlClient } from '@/db';
import { CATEGORY } from './intent';
import type { FamilyPart, FamilyPartOffer } from './families/types';
import type { SearchHit } from './research-preview';

export type OfferProductOption = {
  id: string;
  name: string;
  familySlug: string;
  mpn: string;
};

function normMpn(raw: string): string {
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, '');
}

/**
 * Lists verified active `carzbot_v2.part_groups` for the admin offer manager,
 * prioritizing Egypt Top-25 (`phase4_egypt_core`) and `master_family` parts first.
 */
export async function listOfferProducts(limit = 500): Promise<OfferProductOption[]> {
  try {
    const rows = await sqlClient`
      SELECT
        pg.id,
        pg.family_slug,
        pg.category,
        pg.name_ar,
        pg.name_en,
        COALESCE(
          (SELECT pn.brand || ' ' || pn.mpn
             FROM carzbot_v2.part_numbers pn
             WHERE pn.part_group_id = pg.id
             ORDER BY (pn.kind <> 'oem') DESC, pn.brand_rank DESC, pn.id ASC
             LIMIT 1),
          ''
        ) AS top_mpn
      FROM carzbot_v2.part_groups pg
      JOIN carzbot_v2.families f ON f.slug = pg.family_slug
      WHERE pg.active = TRUE AND f.active = TRUE
        AND NOT EXISTS (
          SELECT 1 FROM carzbot_v2.curated_overrides co
          WHERE co.part_group_id = pg.id AND co.active = TRUE AND co.override_type = 'suppress'
        )
      ORDER BY
        CASE pg.source_kind
          WHEN 'phase4_egypt_core' THEN 0
          WHEN 'master_family' THEN 1
          WHEN 'admin_manual' THEN 2
          WHEN 'mannfilter_catalog' THEN 3
          WHEN 'denso_catalog' THEN 4
          ELSE 5
        END,
        pg.id ASC
      LIMIT ${Math.min(Math.max(1, limit), 1000)}
    `;
    return (rows as Array<Record<string, unknown>>).map((r) => {
      const catLabel = CATEGORY[String(r.category)]?.label ?? String(r.category);
      const topMpn = String(r.top_mpn ?? '').trim();
      const title = String(r.name_ar || r.name_en || r.id).trim();
      return {
        id: String(r.id),
        familySlug: String(r.family_slug),
        mpn: topMpn,
        name: [topMpn, title, catLabel].filter(Boolean).join(' · '),
      };
    });
  } catch (err) {
    console.warn('listOfferProducts failed', err instanceof Error ? err.message : 'unknown');
    return [];
  }
}

/**
 * Verifies that a target `resultId` points to an active, non-suppressed `carzbot_v2.part_groups` row.
 */
export async function isValidV2OfferTarget(resultId: string): Promise<boolean> {
  const id = resultId.trim();
  if (!id) return false;
  try {
    const rows = await sqlClient`
      SELECT 1
      FROM carzbot_v2.part_groups pg
      JOIN carzbot_v2.families f ON f.slug = pg.family_slug
      WHERE pg.id = ${id} AND pg.active = TRUE AND f.active = TRUE
        AND NOT EXISTS (
          SELECT 1 FROM carzbot_v2.curated_overrides co
          WHERE co.part_group_id = pg.id AND co.active = TRUE AND co.override_type = 'suppress'
        )
      LIMIT 1
    `;
    return rows.length > 0;
  } catch {
    return false;
  }
}

/**
 * Resolves either an exact `carzbot_v2.part_groups.id` OR any verified OEM/aftermarket MPN
 * (e.g. `SP1564`, `W 719/30`, `P 23 178`, `09.5148.10`) to its active `part_group_id`.
 * Enables 30-second Merchant CSV price-sheet imports without requiring merchants to know internal IDs.
 */
export async function resolveV2PartGroupId(identifier: string): Promise<string | null> {
  const raw = identifier.trim();
  if (!raw) return null;
  if (raw.includes(':') && (await isValidV2OfferTarget(raw))) {
    return raw;
  }
  const normalized = normMpn(raw);
  if (normalized.length < 3) return null;
  try {
    const rows = await sqlClient`
      SELECT pg.id
      FROM carzbot_v2.part_numbers pn
      JOIN carzbot_v2.part_groups pg ON pg.id = pn.part_group_id
      JOIN carzbot_v2.families f ON f.slug = pg.family_slug
      WHERE pn.mpn_norm = ${normalized}
        AND pg.active = TRUE AND f.active = TRUE
        AND NOT EXISTS (
          SELECT 1 FROM carzbot_v2.curated_overrides co
          WHERE co.part_group_id = pg.id AND co.active = TRUE AND co.override_type = 'suppress'
        )
      ORDER BY
        CASE pg.source_kind
          WHEN 'phase4_egypt_core' THEN 0
          WHEN 'master_family' THEN 1
          WHEN 'admin_manual' THEN 2
          ELSE 3
        END,
        pn.brand_rank DESC,
        pg.id ASC
      LIMIT 1
    `;
    return rows[0]?.id ? String(rows[0].id) : null;
  } catch {
    return null;
  }
}

/**
 * Attaches active, non-expired Egyptian shop offers (EGP prices, Cairo districts, WhatsApp contact)
 * directly to `FamilyPart[]` results.
 * Governance: stock and sponsorship NEVER affect part compatibility verification or fitment ranking.
 */
export async function attachOffersToFamilyParts(parts: FamilyPart[]): Promise<void> {
  const ids = [...new Set(parts.map((p) => p.id).filter(Boolean))];
  if (!ids.length) return;
  try {
    const rows = await sqlClient`
      WITH offers AS (
        SELECT
          o.id,
          o.result_id,
          s.name AS supplier_name,
          o.district,
          o.stock,
          o.sponsored,
          o.public_phone,
          s.phone AS supplier_phone,
          s.whatsapp AS supplier_whatsapp,
          o.price_egp,
          o.updated_at,
          o.expires_at,
          row_number() OVER (
            PARTITION BY o.result_id
            ORDER BY (o.stock = 'available') DESC, o.price_egp ASC, o.sponsored DESC, o.updated_at DESC, o.id
          ) AS pos
        FROM carzbot_supplier_offers o
        JOIN suppliers s ON s.id = o.supplier_id
        WHERE o.active = TRUE
          AND o.stock <> 'sold_out'
          AND o.expires_at > now()
          AND o.result_id IN (SELECT jsonb_array_elements_text(${JSON.stringify(ids)}::text::jsonb))
      )
      SELECT * FROM offers WHERE pos <= 5 ORDER BY pos ASC
    `;
    if (!rows.length) return;
    const byId = new Map<string, FamilyPartOffer[]>();
    for (const r of rows as Array<Record<string, unknown>>) {
      const rid = String(r.result_id);
      const list = byId.get(rid) ?? [];
      const publicPhone = r.public_phone ? String(r.public_phone).trim() : null;
      const supplierWhatsapp = r.supplier_whatsapp ? String(r.supplier_whatsapp).trim() : null;
      const supplierPhone = r.supplier_phone ? String(r.supplier_phone).trim() : null;
      list.push({
        id: String(r.id),
        supplierName: String(r.supplier_name),
        district: String(r.district),
        priceEgp: Number(r.price_egp),
        stock: r.stock === 'order' ? 'order' : 'available',
        sponsored: Boolean(r.sponsored),
        phone: publicPhone || supplierPhone || null,
        whatsapp: publicPhone || supplierWhatsapp || supplierPhone || null,
        updatedAt: new Date(String(r.updated_at)).toISOString(),
        expiresAt: new Date(String(r.expires_at)).toISOString(),
      });
      byId.set(rid, list);
    }
    for (const part of parts) {
      const offers = byId.get(part.id);
      if (offers?.length) part.offers = offers;
    }
  } catch {
    console.warn('Supplier listings unavailable for v2 family parts');
  }
}

// Legacy SearchHit helper retained for backward compatibility with existing tests/callers.
export async function attachOffers(hits: SearchHit[]) {
  const ids = hits.filter((h) => h.status === 'published' || h.id.startsWith('research:')).map((h) => h.id);
  if (!ids.length) return;
  try {
    const rows = await sqlClient`
      WITH offers AS (
        SELECT o.result_id, s.name, o.district, o.stock, o.sponsored, o.public_phone, o.price_egp, o.expires_at,
          row_number() OVER(PARTITION BY result_id ORDER BY (stock='available') DESC, price_egp, o.id) AS position
        FROM carzbot_supplier_offers o JOIN suppliers s ON s.id=o.supplier_id
        WHERE active AND stock<>'sold_out' AND expires_at>now()
          AND result_id IN (SELECT jsonb_array_elements_text(${JSON.stringify(ids)}::text::jsonb))
      ) SELECT * FROM offers WHERE position<=20 ORDER BY position
    `;
    const byId = new Map(hits.map((h) => [h.id, h]));
    for (const r of rows) {
      const hit = byId.get(String(r.result_id));
      if (hit) {
        (hit.offers ??= []).push({
          name: String(r.name),
          district: String(r.district),
          price: Number(r.price_egp),
          sponsored: Boolean(r.sponsored),
          available: r.stock === 'available',
          phone: r.public_phone ? String(r.public_phone) : null,
          expiresAt: new Date(String(r.expires_at)).toISOString(),
        });
      }
    }
  } catch {
    console.warn('Supplier listings unavailable');
  }
}
