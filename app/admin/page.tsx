import Link from "next/link";
import {requireStaff} from "@/lib/auth-guard";
import {sqlClient} from "@/db";
export default async function AdminDashboard(){
 await requireStaff();const [stats]=await sqlClient`SELECT (SELECT count(*)::int FROM users) AS accounts,(SELECT count(*)::int FROM search_events) AS searches,(SELECT count(*)::int FROM search_events WHERE status='no_results') AS gaps,(SELECT count(DISTINCT product_id)::int FROM carzbot_catalog.claims JOIN carzbot_catalog.active_release USING(sha) WHERE slot=1) AS products`;
 const metrics=[["الحسابات",stats.accounts],["عمليات البحث",stats.searches],["عمليات بدون نتائج",stats.gaps],["المنتجات المنشورة",stats.products]];
 return <section className="space-y-6"><h1 className="text-2xl font-bold">CarzBot — إدارة محرك البحث</h1><div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{metrics.map(([label,n])=><div key={String(label)} className="rounded-xl border p-4"><p className="text-sm text-muted-foreground">{String(label)}</p><p className="mt-2 text-3xl font-bold">{String(n)}</p></div>)}</div><div className="flex flex-wrap gap-4"><Link className="underline" href="/admin/search-analytics">تحليل البحث</Link><Link className="underline" href="/admin/catalogs">إصدارات الكتالوجات</Link></div><p className="text-sm text-muted-foreground">لا تشمل الأرقام السجلات البحثية المحلية غير المنشورة.</p></section>;
}
