import { requireStaff } from '@/lib/auth-guard';
import { getV2Sql } from '@/lib/v2-db';
import { V2PartsBrowser, type V2PartRow } from './v2-parts-browser';

export const dynamic = 'force-dynamic';

export default async function PartsPage() {
  await requireStaff();

  const sql = getV2Sql();
  let initialItems: V2PartRow[] = [];
  let initialTotal = 0;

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
          ORDER BY
            CASE pg.source_kind WHEN 'master_family' THEN 0 WHEN 'llm_approved' THEN 1 ELSE 2 END,
            pg.updated_at DESC,
            pg.id ASC
          LIMIT 40
        `,
        sql`SELECT count(*)::int AS total FROM carzbot_v2.part_groups`,
      ]);
      initialItems = rows as unknown as V2PartRow[];
      initialTotal = Number((countRows[0] as { total?: number } | undefined)?.total ?? 0);
    } catch (err) {
      console.error('Admin parts v2 load failed', err instanceof Error ? err.message : 'unknown');
    }
  }

  return <V2PartsBrowser initialItems={initialItems} initialTotal={initialTotal} />;
}
