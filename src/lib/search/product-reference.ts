import 'server-only';
import { getV2Sql } from '@/lib/v2-db';
import { sourceOwner } from '@/lib/evidence-policy';
import { numberKey, type Intent } from './intent';
import type { FamilyPart } from './families/types';

// A standalone lookup can identify a product without claiming that it fits a vehicle.
// Never use it to answer a contextual query, populate a family page or attach an offer.
export async function productReferences(intent: Intent, raw: string): Promise<FamilyPart[]> {
  const sql = getV2Sql();
  if (
    !sql ||
    intent.mode !== 'identifier' ||
    intent.unresolvedVehicle ||
    intent.brand ||
    intent.model ||
    intent.year ||
    intent.category ||
    intent.engineCode ||
    intent.engineHint ||
    intent.compareWith ||
    intent.oeIssuer ||
    intent.side ||
    intent.positions?.length ||
    !intent.exactNumber ||
    !/^[a-z0-9 .\/-]{5,48}$/i.test(raw) ||
    numberKey(raw) !== numberKey(intent.exactNumber)
  )
    return [];
  try {
    const rows = await sql`SELECT supplier,mpn,code,category,specs,primary_source,secondary_source
      FROM carzbot_v2.product_references WHERE active AND verification_status='verified_primary'
        AND code=${numberKey(raw)} ORDER BY supplier LIMIT 5`;
    const out: FamilyPart[] = [];
    for (const r of rows) {
      const refs = [r.primary_source, r.secondary_source];
      const owners = refs.map(sourceOwner);
      if (!owners.every(Boolean) || new Set(owners).size !== 2 || owners[0] !== r.supplier.toLowerCase())
        continue;
      out.push({
        id: 'product:' + r.supplier + ':' + r.code,
        system: 'product',
        category: r.category,
        photoCategory: r.category,
        safetySensitive: true,
        bestTier: 'manufacturer_catalog',
        nameEn: r.supplier + ' ' + r.mpn,
        nameAr: r.supplier + ' ' + r.mpn,
        position: '',
        vgvModels: [],
        engineCodes: [],
        oemNumbers: [],
        specs: r.specs,
        warnings: 'لم يتم تأكيد توافق هذه القطعة مع سيارة.',
        replacements: [
          {
            brand: r.supplier,
            mpn: r.mpn,
            tier: 'manufacturer_catalog',
            sourceUrl: r.primary_source,
            notes: '',
          },
        ],
        donors: [],
        productSources: refs,
      });
    }
    return out;
  } catch {
    console.warn('Product references unavailable');
    return [];
  }
}
