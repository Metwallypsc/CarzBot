import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { getV2Sql } from "@/lib/v2-db";
import { typesenseHealth } from "@/lib/search/typesense-v2";
import { ReviewConsole, type DemandRow, type ExtractionRow, type OverrideRow, type V2Stats } from "./review-console";

export const dynamic = "force-dynamic";

export default async function AdminReviewPage() {
  const session = await auth();
  if (!session?.user || !["admin", "staff"].includes(session.user.role)) {
    redirect("/admin/login");
  }

  const sql = getV2Sql();
  if(!sql) return <p role="alert">اتصال الكتالوج غير متاح.</p>;
  const ts = await typesenseHealth();

  let stats: V2Stats = {
    vehicles: 0,
    part_groups: 0,
    quarantined_part_groups: 0,
    part_numbers: 0,
    fitments: 0,
    pending_extractions: 0,
  };
  let extractions: ExtractionRow[] = [];
  let overrides: OverrideRow[] = [];
  let demand: DemandRow[] = [];

  if (sql) {
    try {
      const [cRows, eRows, oRows, dRows] = await Promise.all([
        sql`SELECT
          (SELECT count(*)::int FROM carzbot_v2.egypt_vehicles ev JOIN carzbot_v2.families f ON f.slug = ev.family_slug WHERE ev.active = TRUE AND f.active = TRUE) AS vehicles,
          (SELECT count(*)::int FROM carzbot_v2.part_groups pg JOIN carzbot_v2.families f ON f.slug = pg.family_slug WHERE pg.active = TRUE AND f.active = TRUE) AS part_groups,
          (SELECT count(*)::int FROM carzbot_v2.part_groups WHERE active = FALSE) AS quarantined_part_groups,
          (SELECT count(*)::int FROM carzbot_v2.part_numbers pn JOIN carzbot_v2.part_groups pg ON pg.id = pn.part_group_id JOIN carzbot_v2.families f ON f.slug = pg.family_slug WHERE pg.active = TRUE AND f.active = TRUE) AS part_numbers,
          (SELECT count(*)::int FROM carzbot_v2.vehicle_fitments vf JOIN carzbot_v2.part_groups pg ON pg.id = vf.part_group_id JOIN carzbot_v2.families f ON f.slug = pg.family_slug WHERE pg.active = TRUE AND f.active = TRUE AND vf.is_egypt_market = TRUE) AS fitments,
          (SELECT count(*)::int FROM carzbot_v2.llm_extractions WHERE status = 'pending') AS pending_extractions`,
        sql`SELECT id, source_name, source_ref, raw_snippet, extracted_json, model_id,
                   confidence_score, safety_sensitive, status, reviewed_by, created_at::text
            FROM carzbot_v2.llm_extractions
            ORDER BY CASE status WHEN 'pending' THEN 0 ELSE 1 END, created_at DESC
            LIMIT 50`,
        sql`SELECT o.id, o.part_group_id, o.override_type, o.payload, o.reason, o.author_email, o.active,
                   pg.name_ar, pg.name_en
            FROM carzbot_v2.curated_overrides o
            LEFT JOIN carzbot_v2.part_groups pg ON pg.id = o.part_group_id
            ORDER BY o.created_at DESC
            LIMIT 50`,
        sql`SELECT id, kind, query_or_part, hit_count, last_seen_at::text, status, notes
            FROM carzbot_v2.demand_backlog
            ORDER BY CASE status WHEN 'open' THEN 0 ELSE 1 END, hit_count DESC
            LIMIT 40`,
      ]);
      if (cRows[0]) stats = cRows[0] as unknown as V2Stats;
      extractions = eRows as unknown as ExtractionRow[];
      overrides = oRows as unknown as OverrideRow[];
      demand = dRows as unknown as DemandRow[];
    } catch {
      return <p role="alert">تعذّر تحميل بيانات المراجعة.</p>;
    }
  }

  return (
    <ReviewConsole
      initialStats={stats}
      initialExtractions={extractions}
      initialOverrides={overrides}
      initialDemand={demand}
      typesense={ts}
    />
  );
}
