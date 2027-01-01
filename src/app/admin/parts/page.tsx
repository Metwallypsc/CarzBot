import { requireStaff } from '@/lib/auth-guard';
import { getV2Sql } from '@/lib/v2-db';
import { V2PartsBrowser, type V2PartRow } from './v2-parts-browser';

export const dynamic = 'force-dynamic';

export default async function PartsPage() {
  await requireStaff();

  const sql = getV2Sql();
  let initialItems: V2PartRow[] = [];
  let initialTotal = 0;
  let sources:string[]=[];
  let families:string[]=[];

  if (sql) {
    try {
      const [rows, countRows] = await Promise.all([
        sql`
          SELECT
            pg.id,
            pg.family_slug,
            pg.system_slug,
            pg.category,
            pg.name_ar,
            pg.name_en,
            pg.source_kind,
            pg.best_tier,
            pg.safety_sensitive,
            (SELECT count(*)::int FROM carzbot_v2.part_numbers pn WHERE pn.part_group_id = pg.id) AS numbers_count,
            (SELECT count(*)::int FROM carzbot_v2.vehicle_fitments vf WHERE vf.part_group_id = pg.id AND vf.is_egypt_market = TRUE) AS fitments_count,
            COALESCE(
              (SELECT array_agg(DISTINCT o.override_type) FROM carzbot_v2.curated_overrides o WHERE o.part_group_id = pg.id AND o.active = TRUE),
              '{}'::text[]
            ) AS active_overrides
          FROM carzbot_v2.part_groups pg
          WHERE pg.active
          ORDER BY
            CASE pg.source_kind WHEN 'phase4_egypt_core' THEN 0 WHEN 'ws3_egypt_top25' THEN 0 WHEN 'master_family' THEN 1 WHEN 'llm_approved' THEN 2 ELSE 3 END,
            pg.updated_at DESC,
            pg.id ASC
          LIMIT 40
        `,
        sql`SELECT count(*)::int AS total,array_agg(DISTINCT source_kind ORDER BY source_kind) AS sources,
          array_agg(DISTINCT family_slug ORDER BY family_slug) AS families FROM carzbot_v2.part_groups WHERE active`,
      ]);
      sources=countRows[0].sources??[];
      families=countRows[0].families??[];
      initialItems = rows as unknown as V2PartRow[];
      initialTotal = Number((countRows[0] as { total?: number } | undefined)?.total ?? 0);
    } catch {
      return <p role="alert">تعذر تحميل مجموعات القطع.</p>;
    }
  }

  if(!sql) return <p role="alert">لا يتوفر اتصال بقاعدة البيانات.</p>;
  return <V2PartsBrowser sources={sources} families={families} initialItems={initialItems} initialTotal={initialTotal} />;
}
