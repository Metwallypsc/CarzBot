import {missingDirectory} from '@/lib/search/directory-schema';
import {getFamilyPartById} from '@/lib/search/families';
import {vehicleLabel} from '@/lib/search/vehicle-types';
import {CarFront, History, Bookmark, LogOut, Search, ArrowUpRight, ShieldCheck, LockKeyhole} from 'lucide-react';
import {getEnglish} from '@/lib/locale';
import {changeSavedModel,removePart,removeVehicle} from "@/lib/actions/bookmarks";
import {auth,signOut} from "@/auth";
import {redirect} from "next/navigation";
import Link from "next/link";
import {sqlClient} from "@/db";
import {revalidatePath} from "next/cache";
export default async function Account(){const session=await auth();if(!session?.user.id)redirect("/login");
 const en=await getEnglish();
 const [savedModels,vehicles,parts,recent]=await Promise.all([
 sqlClient`SELECT brand,model,model_year FROM saved_model_years s
 JOIN carzbot_catalog.vehicle_models USING(make_key,model_key)
 WHERE user_id=${Number(session.user.id)} ORDER BY s.created_at DESC LIMIT 100`.catch(missingDirectory),
 sqlClient`SELECT m.id,m.name_ar AS model,b.name_ar AS brand,m.name_en AS model_en,b.name_en AS brand_en FROM saved_vehicles v JOIN car_models m ON m.id=v.model_id JOIN car_makes b ON b.id=m.make_id WHERE v.user_id=${Number(session.user.id)} ORDER BY v.created_at DESC LIMIT 100`,sqlClient`SELECT p.product_id,(SELECT min(c.manufacturer||' '||c.mpn) FROM carzbot_catalog.claims c JOIN carzbot_catalog.active_release a USING(sha) WHERE a.slot=1 AND c.product_id=p.product_id) AS label FROM saved_catalog_parts p WHERE user_id=${Number(session.user.id)} ORDER BY p.created_at DESC LIMIT 100`,
 sqlClient`SELECT id,query FROM search_events WHERE user_id=${Number(session.user.id)} ORDER BY created_at DESC LIMIT 3`]);

 const name=session.user.name?.trim()||(en?'CarzBot member':'عضو CarzBot');
 const card="min-w-0 rounded-3xl border border-slate-200 bg-white p-5 shadow-[0_6px_24px_-18px_#16443D50] sm:p-6";
 const row="flex items-center justify-between gap-3 border-t border-slate-100 py-3 text-sm";
 const link="inline-flex items-center gap-2 rounded-xl bg-teal-50 px-3 py-2 text-sm font-bold text-teal-900 hover:bg-teal-100";
 return <section className="mx-auto w-full max-w-5xl space-y-5 px-4 py-7 sm:px-8 sm:py-12">
   <div className="flex items-center justify-between gap-3">
    <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">{en?'My account':'حسابي'}</h1>
    <form action={async()=>{'use server';await signOut({redirectTo:'/'});}}>
     <button className="inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-50"><LogOut size={16}/>{en?'Sign out':'تسجيل الخروج'}</button>
    </form>
   </div>
   <div className="relative isolate flex flex-wrap items-center gap-4 overflow-hidden rounded-3xl bg-linear-to-br from-[#0c3632] to-[#14665c] p-6 text-white sm:gap-5 sm:p-8">
    <div aria-hidden className="absolute -end-10 -top-24 -z-10 size-72 rounded-full border border-white/10 ring-32 ring-white/4"/>
    <div aria-hidden className="grid size-14 place-items-center rounded-2xl border border-white/20 bg-white/15 text-2xl font-black sm:size-16">{Array.from(name)[0].toUpperCase()}</div>
    <div className="min-w-0 flex-[1_1_180px]"><p className="break-words text-xl font-extrabold"><bdi>{name}</bdi></p><p className="mt-1 break-all text-sm text-teal-50"><bdi>{session.user.email}</bdi></p></div>
    <Link className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-3 text-sm font-bold text-teal-950 hover:bg-teal-50" href="/"><Search size={16}/>{en?'New search':'بحث جديد'}</Link>
   </div>
   <div className="grid gap-5 sm:grid-cols-2">
    <section className={card}>
     <h2 className="mb-4 flex items-center gap-2 text-lg font-bold"><CarFront className="text-teal-700" size={21}/>{en?'Saved vehicles':'عربياتي المحفوظة'}<span className="ms-auto rounded-full bg-slate-100 px-3 py-1 text-sm">{vehicles.length+savedModels.length}</span></h2>
     {!savedModels.length&&!vehicles.length&&<><p className="mb-4 text-sm leading-6 text-slate-600">{en?'Your saved vehicles will appear here.':'العربيات اللي حفظتها هتظهر هنا.'}</p><Link className={link} href="/">{en?'Find a vehicle':'ابحث عن عربيتك'}<ArrowUpRight size={15}/></Link></>}
     {savedModels.map(v=>{
       const brand=String(v.brand),model=String(v.model),year=String(v.model_year);
       const label=vehicleLabel(brand,model)+' '+year;
       return <div key={label} className={row}>
         <Link href={'/search?q='+encodeURIComponent(label)} className="break-words font-bold hover:underline"><bdi>{label}</bdi></Link>
         <form action={changeSavedModel}>
           <input type="hidden" name="brand" value={brand}/><input type="hidden" name="model" value={model}/>
           <input type="hidden" name="year" value={year}/><input type="hidden" name="remove" value="1"/>
           <button className="p-1 text-slate-600 underline">{en?'Remove':'إزالة'}</button>
         </form>
       </div>;
     })}
     {vehicles.map(v=><div key={String(v.id)} className={row}>
      <Link href={`/cars/${v.id}`} className="break-words font-bold hover:underline">{String(en&&v.brand_en||v.brand)} {String(en&&v.model_en||v.model)}</Link>
      <form action={removeVehicle}><input type="hidden" name="modelId" value={String(v.id)}/><button className="p-1 text-slate-600 underline">{en?'Remove':'إزالة'}</button></form>
     </div>)}
    </section>
    <section className={card}>
     <h2 className="mb-4 flex items-center gap-2 text-lg font-bold"><Bookmark size={20} className="text-teal-700"/>{en?'Saved parts':'القطع المحفوظة'}<span className="ms-auto rounded-full bg-slate-100 px-3 py-1 text-sm">{parts.length}</span></h2>
     {!parts.length&&<><p className="mb-4 text-sm leading-6 text-slate-600">{en?'Save catalog parts to find them again.':'احفظ القطع من الكتالوج علشان ترجع لها بسهولة.'}</p><Link className={link} href="/">{en?'Find a part':'ابحث عن قطعة'}<ArrowUpRight size={15}/></Link></>}
     {parts.map(p=>{
      const pid=String(p.product_id);
      const fam=p.label?null:getFamilyPartById(pid);
      const label=p.label?String(p.label):fam?(en?fam.part.nameEn:fam.part.nameAr):null;
      return <div key={pid} className={row}>
       {label?<Link className="break-words font-semibold hover:underline" href={`/parts/${encodeURIComponent(pid)}`}><bdi>{label}</bdi></Link>:<span>{en?'Unavailable in this release':'قطعة غير متاحة في الإصدار الحالي'}</span>}
       <form action={removePart}><input type="hidden" name="productId" value={pid}/><button className="p-1 text-slate-600 underline">{en?'Remove':'إزالة'}</button></form>
      </div>;
     })}
    </section>
   </div>
   <section className={card}>
    <div className="mb-3 flex flex-wrap items-center justify-between gap-2"><h2 className="flex items-center gap-2 text-lg font-bold"><History size={20} className="text-teal-700"/>{en?'Recent searches':'آخر عمليات البحث'}</h2>
     <Link className="text-sm font-bold text-teal-800 hover:underline" href="/history">{en?'View history':'سجل البحث الشخصي'}</Link></div>
    {!recent.length&&<p className="text-sm text-slate-600">{en?'You haven’t searched yet.':'لا توجد عمليات بحث محفوظة.'}</p>}
    {recent.map(r=><Link key={String(r.id)} className={row+' hover:text-teal-800'} prefetch={false} href={'/search?q='+encodeURIComponent(String(r.query))}><bdi className="truncate">{String(r.query)}</bdi><ArrowUpRight className="shrink-0 text-slate-500" size={16}/></Link>)}
   </section>
   <section className={card}>
    <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="flex items-center gap-2 font-bold"><ShieldCheck size={20} className="text-teal-700"/>{en?'Privacy and security':'الخصوصية والأمان'}</h2>
     <div className="flex flex-wrap gap-4 text-sm text-teal-800"><Link href="/privacy" className="hover:underline">{en?'Privacy and data':'الخصوصية والبيانات'}</Link><Link href="/reset" className="flex items-center gap-1 hover:underline"><LockKeyhole size={15}/>{en?'Reset password':'استرجاع كلمة المرور'}</Link></div>
    </div>
    <p className="mt-5 border-t pt-4 text-sm leading-6 text-slate-600">{en?'Clearing history removes searches and feedback for this account. Your account and guest history stay intact.':'الحذف بيشيل عمليات البحث وتقييماتها المرتبطة بحسابك. حسابك وسجل الزائر قبل التسجيل هيفضلوا موجودين.'}</p>
    <form className="mt-3 flex flex-wrap items-center justify-between gap-3 text-sm" action={async(form:FormData)=>{"use server";const current=await auth();if(!current?.user.id||form.get("confirm")!=="yes")return;await sqlClient`DELETE FROM search_events WHERE user_id=${Number(current.user.id)}`;revalidatePath("/account");redirect("/history");}}>
     <label className="flex items-center gap-2"><input className="size-4 accent-teal-900" type="checkbox" name="confirm" value="yes" required/>{en?'I agree to delete my history':'أوافق على حذف سجلي'}</label>
     <button className="rounded-xl border border-red-100 px-3 py-2 font-bold text-red-800 hover:bg-red-50">{en?'Clear search history':'حذف سجل البحث'}</button>
    </form>
   </section>
 </section>;
}
