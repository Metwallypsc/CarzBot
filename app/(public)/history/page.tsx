import Link from "next/link";
import {getEnglish} from "@/lib/locale";
import {auth} from "@/auth";
import {sqlClient} from "@/db";
import {redirect} from "next/navigation";
export default async function History(){const session=await auth();if(!session?.user.id)redirect("/login");const rows=await sqlClient`SELECT id,query,status,created_at FROM search_events WHERE user_id=${Number(session.user.id)} ORDER BY created_at DESC LIMIT 100`;const en=await getEnglish();
 return <section className="mx-auto w-full max-w-3xl space-y-4 px-4 py-8">
 <Link href="/account" className="text-sm font-bold text-teal-800">{en?'My account':'حسابي'}</Link>
 <h1 className="text-2xl font-bold">{en?'Search history':'سجل البحث'}</h1>
 {!rows.length&&<p>{en?'No saved searches.':'لا توجد عمليات بحث محفوظة.'}</p>}
 {rows.map(r=><Link href={'/search?q='+encodeURIComponent(String(r.query))} prefetch={false} key={String(r.id)} className="block rounded-2xl border p-5 hover:border-teal-600">
 <p className="break-words font-semibold"><bdi>{String(r.query)}</bdi></p>
 <p className="mt-1 text-sm text-slate-600">{new Date(r.created_at).toLocaleString(en?'en-GB':'ar-EG',{timeZone:'Africa/Cairo'})} · {r.status==="answered"?(en?'Results found':'نتائج موجودة'):r.status==="no_results"?(en?'No results':'لم نجد نتائج'):(en?'Incomplete':'غير مكتمل')}</p></Link>)}</section>}
