import Link from "next/link";
import { requireStaff } from "@/lib/auth-guard";
import { sqlClient } from "@/db";
import { getV2Sql } from "@/lib/v2-db";
import { CATEGORY } from "@/lib/search/intent";

export const dynamic = "force-dynamic";

type Row = { result_id: string; helpful: number; not_helpful: number; mismatch: number; total: number; last_at: string };

function describe(resultId: string, namesById: Map<string, string>) {
  if (namesById.has(resultId)) return namesById.get(resultId)!;
  if (resultId.startsWith("community:")) return `تقارير مجتمع: ${resultId.slice(10)}`;
  return resultId;
}

export default async function FeedbackReview({searchParams}:{searchParams:Promise<{page?:string}>}) {
  await requireStaff();
  // Aggregates only: no user identities, no raw query text.
  const page = Math.max(1,Math.min(100000,Math.floor(Number((await searchParams).page)||1)));
  const [totals] = await sqlClient`SELECT
    count(*) FILTER (WHERE vote='helpful')::int AS helpful,
    count(*) FILTER (WHERE vote='not_helpful')::int AS not_helpful,
    count(*) FILTER (WHERE vote='suspected_mismatch')::int AS mismatch,
    count(DISTINCT result_id)::int AS products
    FROM search_result_feedback`;
  const rows = (await sqlClient`SELECT result_id,
      count(*) FILTER (WHERE vote='helpful')::int AS helpful,
      count(*) FILTER (WHERE vote='not_helpful')::int AS not_helpful,
      count(*) FILTER (WHERE vote='suspected_mismatch')::int AS mismatch,
      count(*)::int AS total, max(updated_at) AS last_at
    FROM search_result_feedback GROUP BY result_id
    ORDER BY count(*) FILTER (WHERE vote='suspected_mismatch') DESC, count(*) FILTER (WHERE vote='not_helpful') DESC, max(updated_at) DESC, result_id LIMIT 50 OFFSET ${50*(page-1)}`) as unknown as Row[];
  const namesById = new Map<string, string>();
  const v2 = getV2Sql();
  const ids = rows.map(r => r.result_id).filter(Boolean);
  if (v2 && ids.length) {
    const pgRows = (await v2`
      SELECT id, category, name_ar, name_en
      FROM carzbot_v2.part_groups
      WHERE id = ANY(${ids}::text[])
    `.catch(() => [])) as unknown as Array<{ id: string; category: string; name_ar: string; name_en: string }>;
    for (const p of pgRows) {
      namesById.set(p.id, `${CATEGORY[p.category]?.label ?? p.category} · ${p.name_ar || p.name_en}`);
    }
  }
  const queue = rows.filter(r => r.mismatch > 0);
  return (
    <section className="space-y-6">
      <h1 className="text-2xl font-bold">تقييمات النتائج</h1>
      <p className="rounded-lg border bg-muted/30 p-3 text-sm">إحصائيات مجمعة فقط. التقييم والبلاغات لا تغيّر حالة التوثيق ولا تعتمد أي بديل؛ هي إشارات للمراجعة البشرية.</p>
      <div className="grid grid-cols-3 gap-3 text-center">
        <div className="rounded-lg border p-4"><p className="text-sm">مفيدة</p><p className="text-2xl font-bold">{Number(totals.helpful)}</p></div>
        <div className="rounded-lg border p-4"><p className="text-sm">مش مفيدة</p><p className="text-2xl font-bold">{Number(totals.not_helpful)}</p></div>
        <div className="rounded-lg border p-4"><p className="text-sm">بلاغات عدم تطابق</p><p className="text-2xl font-bold">{Number(totals.mismatch)}</p></div>
      </div>
      <section className="space-y-2">
        <h2 className="font-semibold">بلاغات عدم التطابق في الصفحة دي ({queue.length})</h2>
        {!queue.length && <p className="text-sm text-muted-foreground">لا توجد بلاغات في الصفحة دي.</p>}
        {queue.map(r => (
          <article key={r.result_id} className="rounded-lg border p-3">
            <p className="break-words text-sm font-medium" dir="auto">{describe(r.result_id, namesById)}</p>
            <p className="mt-1 text-xs text-muted-foreground">بلاغات: {r.mismatch} · مش مفيدة: {r.not_helpful} · مفيدة: {r.helpful}</p>
          </article>
        ))}
      </section>
      <section className="space-y-2">
        <h2 className="font-semibold">النتائج المقيّمة ({Number(totals.products)})</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead><tr className="text-start"><th className="p-2 text-start">النتيجة</th><th className="p-2">مفيدة</th><th className="p-2">مش مفيدة</th><th className="p-2">عدم تطابق</th><th className="p-2">آخر تحديث</th></tr></thead>
            <tbody>
              {rows.map(r => (
                <tr key={r.result_id} className="border-t">
                  <td className="max-w-xs break-words p-2" dir="auto">{describe(r.result_id, namesById)}</td>
                  <td className="p-2 text-center">{r.helpful}</td><td className="p-2 text-center">{r.not_helpful}</td><td className="p-2 text-center">{r.mismatch}</td>
                  <td className="p-2 text-center">{new Date(r.last_at).toLocaleString("ar-EG")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      <nav className="flex gap-5 text-sm">
        {page>1 && <Link href={`?page=${page-1}`}>السابق</Link>}
        {page*50<Number(totals.products) && <Link href={`?page=${page+1}`}>التالي</Link>}
      </nav>
    </section>
  );
}
