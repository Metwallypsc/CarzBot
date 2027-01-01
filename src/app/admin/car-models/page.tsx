import { requireStaff } from '@/lib/auth-guard';
import { getV2Sql } from '@/lib/v2-db';
import { V2VehiclesManager, type V2VehicleRow } from './v2-vehicles-manager';

export const dynamic = 'force-dynamic';

export default async function CarModelsPage() {
  await requireStaff();

  const sql = getV2Sql();
  let initialItems: V2VehicleRow[] = [];

  if (sql) {
    try {
      const rows = await sql`
        SELECT id, family_slug, brand_en, model_en, model_ar, model_slug,
               years_label, powertrain, egypt_popularity, photo_url, active, sold_in_egypt
        FROM carzbot_v2.egypt_vehicles
        ORDER BY sold_in_egypt DESC, egypt_popularity DESC, family_slug ASC, model_en ASC
        LIMIT 350
      `;
      initialItems = rows as unknown as V2VehicleRow[];
    } catch {
      return <p role="alert">تعذر تحميل قائمة السيارات.</p>;
    }
  }

  if(!sql) return <p role="alert">اتصال الكتالوج غير متاح.</p>;
  return <V2VehiclesManager initialItems={initialItems} />;
}
