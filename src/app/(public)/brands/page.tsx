import { BrandDirectory } from '@/components/brand-directory';
import { engineLabels, type Car } from '@/lib/catalog';
import { getEnglish } from '@/lib/locale';
import { getV2Sql } from '@/lib/v2-db';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'ماركات السيارات في مصر | CarzBot Egypt' };

export default async function BrandsPage() {
  const sql = getV2Sql();
  if (!sql) throw new Error('Directory unavailable');
  const [en, rows] = await Promise.all([
    getEnglish(),
    sql`
    SELECT v.id, v.family_slug AS family, v.brand_en AS brand, v.model_en AS model,
      v.model_ar AS arabic, v.generation_code AS generation, v.years_label AS years,
      v.year_from AS first, v.year_to AS last, v.engine_codes AS engines, v.powertrain AS power
    FROM carzbot_v2.egypt_vehicles v
    JOIN carzbot_v2.families f ON f.slug=v.family_slug
    WHERE f.active AND v.active AND v.sold_in_egypt
    ORDER BY v.brand_en, v.model_en, v.id
  `,
  ]);
  if (!rows.length)
    return (
      <p className="p-8 text-center">{en ? 'No vehicles published yet.' : 'لا توجد سيارات منشورة حاليًا.'}</p>
    );
  const cars = (rows as Car[]).map((c) => ({ ...c, engines: engineLabels(c.engines) }));
  return <BrandDirectory cars={cars} en={en} />;
}
