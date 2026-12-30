import Link from 'next/link';
import { requireStaff } from '@/lib/auth-guard';
import { sqlClient } from '@/db';
import { getV2Sql } from '@/lib/v2-db';

export const dynamic = 'force-dynamic';

export default async function AdminDashboard() {
  await requireStaff();

  const v2 = getV2Sql();
  const [legacyRows, v2Rows] = await Promise.all([
    sqlClient`SELECT
      (SELECT count(*)::int FROM users) AS accounts,
      (SELECT count(*)::int FROM search_events) AS searches,
      (SELECT count(*)::int FROM search_events WHERE status='no_results') AS gaps
    `,
    v2
      ? v2`SELECT
          (SELECT count(*)::int FROM carzbot_v2.families WHERE active = TRUE) AS families,
          (SELECT count(*)::int FROM carzbot_v2.egypt_vehicles ev JOIN carzbot_v2.families f ON f.slug = ev.family_slug WHERE ev.active = TRUE AND f.active = TRUE AND ev.sold_in_egypt = TRUE) AS egypt_vehicles,
          (SELECT count(*)::int FROM carzbot_v2.part_groups pg JOIN carzbot_v2.families f ON f.slug = pg.family_slug WHERE pg.active = TRUE AND f.active = TRUE) AS part_groups,
          (SELECT count(*)::int FROM carzbot_v2.vehicle_fitments vf JOIN carzbot_v2.part_groups pg ON pg.id = vf.part_group_id JOIN carzbot_v2.families f ON f.slug = pg.family_slug WHERE pg.active = TRUE AND f.active = TRUE AND vf.is_egypt_market = TRUE) AS fitments,
          (SELECT count(*)::int FROM carzbot_v2.llm_extractions WHERE status = 'pending') AS pending_ai,
          (SELECT count(*)::int FROM carzbot_v2.demand_backlog WHERE status = 'open') AS open_demand
        `.catch(() => [])
      : Promise.resolve([]),
  ]);

  const legacy = (legacyRows[0] ?? {}) as Record<string, number>;
  const v2Stats = (v2Rows[0] ?? {}) as Record<string, number>;

  const v2Cards = [
    ['العائلات المصرية النشطة', v2Stats.families ?? 12, '/families'],
    ['سيارات السوق المصري', v2Stats.egypt_vehicles ?? 0, '/admin/car-models'],
    ['مجموعات القطع الحية', v2Stats.part_groups ?? 0, '/admin/parts'],
    ['روابط التوافق المصرية', v2Stats.fitments ?? 0, '/admin/parts'],
    ['مقترحات AI بانتظار المراجعة', v2Stats.pending_ai ?? 0, '/admin/review'],
    ['بحث غير مُلبّى (Demand Flywheel)', v2Stats.open_demand ?? 0, '/admin/review'],
  ] as const;

  const opsCards = [
    ['حسابات المستخدمين', legacy.accounts ?? 0],
    ['إجمالي عمليات البحث', legacy.searches ?? 0],
    ['عمليات بدون نتائج', legacy.gaps ?? 0],
  ] as const;

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black">CarzBot 2.0 — لوحة إدارة محرك البحث والبيانات</h1>
          <p className="text-sm text-muted-foreground">
            متصلة مباشرةً بقاعدة Neon `carzbot_v2` ومحرك البحث السريع Typesense على خادم Oracle.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            className="rounded-xl bg-[#103f39] px-4 py-2 text-xs font-bold text-white hover:bg-[#145049]"
            href="/admin/agents"
          >
            وكلاء Oracle والقاعدة الديناميكية
          </Link>
          <Link
            className="rounded-xl border px-4 py-2 text-xs font-bold hover:bg-muted"
            href="/admin/review"
          >
            مراجعة AI والترتيب
          </Link>
          <Link
            className="rounded-xl border px-4 py-2 text-xs font-bold hover:bg-muted"
            href="/admin/parts"
          >
            إدارة القطع
          </Link>
          <Link
            className="rounded-xl border px-4 py-2 text-xs font-bold hover:bg-muted"
            href="/admin/car-models"
          >
            بوابة سيارات مصر
          </Link>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {v2Cards.map(([label, n, href]) => (
          <Link
            key={label}
            href={href}
            className="rounded-2xl border bg-white p-4 shadow-xs transition hover:border-teal-600"
          >
            <p className="text-xs font-semibold text-muted-foreground">{label}</p>
            <p className="mt-2 text-3xl font-black text-slate-900">{Number(n).toLocaleString('ar-EG')}</p>
          </Link>
        ))}
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        {opsCards.map(([label, n]) => (
          <div key={label} className="rounded-2xl border bg-slate-50/70 p-4">
            <p className="text-xs font-semibold text-muted-foreground">{label}</p>
            <p className="mt-1.5 text-2xl font-bold text-slate-800">{Number(n).toLocaleString('ar-EG')}</p>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap gap-4 text-sm">
        <Link className="underline" href="/admin/search-analytics">
          تحليل البحث
        </Link>
        <Link className="underline" href="/admin/catalogs">
          إصدارات الكتالوجات
        </Link>
        <Link className="underline" href="/admin/feedback">
          تقييمات النتائج
        </Link>
      </div>
    </section>
  );
}
