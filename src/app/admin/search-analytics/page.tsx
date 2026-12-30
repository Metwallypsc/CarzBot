import { requireStaff } from "@/lib/auth-guard";
import { sqlClient } from "@/db";
import { CATEGORY, parseIntent } from "@/lib/search/intent";
import { loadV2ActiveVehicles } from "@/lib/search/v2-search";

const labels: Record<string, string> = {
  answered: "بحث بنتائج",
  no_results: "بدون نتائج",
  error: "تعذّر البحث",
  pending: "قيد التنفيذ",
};

export default async function SearchAnalytics() {
  await requireStaff();
  const [vehicles, counts, recent] = await Promise.all([
    loadV2ActiveVehicles(),
    sqlClient`SELECT status, count(*)::int AS count FROM search_events GROUP BY status ORDER BY status`,
    sqlClient`WITH recent AS (
        SELECT query, status, model_id FROM search_events ORDER BY created_at DESC LIMIT 1000
      ) SELECT query, m.name_ar AS model, count(*)::int AS total,
        count(*) FILTER (WHERE status='no_results')::int AS missing
      FROM recent LEFT JOIN car_models m ON m.id=recent.model_id GROUP BY query,m.name_ar`,
  ]);
  const groups = new Map<string, { total: number; missing: number }>();
  for (const row of recent) {
    const { category, brand, model } = parseIntent(String(row.query), vehicles);
    if (!category) continue;
    const vehicle = [brand, model ?? row.model].filter(Boolean).join(" ") || "غير محدد";
    const label = CATEGORY[category].label + " · " + vehicle;
    const group = groups.get(label) ?? { total: 0, missing: 0 };
    group.total += Number(row.total);
    group.missing += Number(row.missing);
    groups.set(label, group);
  }
  const ranked = [...groups.entries()].sort((a, b) => b[1].total - a[1].total);
  return (
    <section className="space-y-6">
      <h1 className="text-2xl font-bold">تحليل البحث</h1>
      <p>إحصائيات مجمعة بدون عرض نصوص المستخدمين أو بياناتهم الشخصية.</p>
      <div className="grid grid-cols-2 gap-3">
        {counts.map((r) => (
          <div key={String(r.status)} className="rounded-lg border p-4">
            <p>{labels[String(r.status)]}</p>
            <p className="text-2xl font-bold">{String(r.count)}</p>
          </div>
        ))}
      </div>
      <h2 className="font-bold">أكثر القطع المطلوبة في آخر ١٠٠٠ عملية بحث</h2>
      <p className="text-sm text-slate-600">
        يشمل الطلبات اللي قدرنا نحدد فيها نوع القطعة. البحث بدون نتائج ممكن يحتاج توضيح الموديل.
      </p>
      <table className="w-full text-sm">
        <thead>
          <tr>
            <th className="text-start">القطعة والعربية</th>
            <th>عمليات البحث</th>
            <th>بدون نتائج</th>
          </tr>
        </thead>
        <tbody>
          {ranked.slice(0, 20).map(([label, r]) => (
            <tr key={label} className="border-t">
              <td className="py-3">{label}</td>
              <td className="text-center">{r.total}</td>
              <td className="text-center">{r.missing}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
