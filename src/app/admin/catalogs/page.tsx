import { requireStaff } from "@/lib/auth-guard";
import { getV2Sql } from "@/lib/v2-db";

export const dynamic = "force-dynamic";

export default async function CatalogAdmin() {
  await requireStaff();
  const v2 = getV2Sql();
  const rows = v2
    ? ((await v2`
        SELECT
          source_kind,
          count(*) FILTER (WHERE active = TRUE)::int AS active_parts,
          count(*) FILTER (WHERE active = FALSE)::int AS quarantined_parts,
          max(updated_at)::text AS last_updated
        FROM carzbot_v2.part_groups
        GROUP BY source_kind
        ORDER BY active_parts DESC, source_kind ASC
      `) as unknown as Array<{
        source_kind: string;
        active_parts: number;
        quarantined_parts: number;
        last_updated: string | null;
      }>)
    : [];

  return (
    <section className="space-y-5">
      <h1 className="text-2xl font-bold">مصادر وإصدارات الكتالوج (CarzBot 2.0)</h1>
      <p className="text-sm text-muted-foreground">
        عرض حي من قاعدة <code dir="ltr">carzbot_v2.part_groups</code> يوضح توزيع القطع النشطة الموثقة مقابل المعزولة حسب المصدر.
      </p>
      {!rows.length && <p>لا توجد مصادر مسجلة.</p>}
      <div className="grid gap-3 sm:grid-cols-2">
        {rows.map((r) => (
          <article key={r.source_kind} className="rounded-xl border bg-white p-4">
            <p className="font-mono text-sm font-bold text-slate-900" dir="ltr">
              {r.source_kind}
            </p>
            <p className="mt-1 text-sm font-semibold text-teal-900">
              نشط: {r.active_parts.toLocaleString("ar-EG")} · معزول: {r.quarantined_parts.toLocaleString("ar-EG")}
            </p>
            {r.last_updated && (
              <p className="mt-1 text-xs text-muted-foreground" dir="ltr">
                {r.last_updated.slice(0, 19)}
              </p>
            )}
          </article>
        ))}
      </div>
    </section>
  );
}
