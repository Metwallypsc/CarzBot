import {getText,getEnglish} from "@/lib/locale";
import Link from "next/link";
import {NumberConnections} from "@/components/part-connections";
import {numberLinks} from "@/lib/search/connections";
import {trustarListings,trustarProduct} from "@/lib/search/trustar";
import {previewProducts} from "@/lib/search/local-preview";
import {PartPhoto} from "@/components/part-photo";
import {PartVisual} from "@/components/part-visual";
import {FamilyPartCard} from "@/components/family-part-card";
import {getFamilyPartById} from "@/lib/search/families";
import {getV2PartById} from "@/lib/search/typesense-v2";
import {relatedReferences,hiddenResearchCategory,researchWarning} from "@/lib/search/research-preview";
import {CATEGORY} from "@/lib/search/intent";
import {savePart} from "@/lib/actions/bookmarks";
import { notFound } from "next/navigation";
import { catalogDetail,sharedReferences,safeSource } from "@/lib/search/catalog";
export const dynamic="force-dynamic";
export default async function PartPage({params}:{params:Promise<{id:string}>}){
  const t=await getText();

 let id:string;try{id=decodeURIComponent((await params).id);}catch{notFound();}
 const familyFound=getFamilyPartById(id);
 if(familyFound){
   const en=await getEnglish();
   const {family}=familyFound;
   let part=familyFound.part;
   if(id.startsWith('vgv:catalog-')){
     const liveV2=await getV2PartById(id);
     if(liveV2?.part.nameAr){
       part={...part,nameAr:liveV2.part.nameAr};
     }
   }
   const primaryModel=family.models.find(m=>part.vgvModels.includes(m.slug)&&m.photo)??family.models.find(m=>part.vgvModels.includes(m.slug))??null;
   const modelLabels=Object.fromEntries(family.models.map(m=>[m.slug,m.name.replace(/^Sinotruk\s+/i,'')]));
   return <section className="mx-auto w-full max-w-4xl space-y-5 px-5 py-8">
     <div className="flex flex-wrap items-center justify-between gap-3">
       <Link href={`/families/${family.family.slug}`} className="text-sm font-bold text-teal-900 underline">
         {en?`← Back to ${family.family.nameEn}`:`العودة لـ ${family.family.nameAr} →`}
       </Link>
       <div className="flex flex-wrap items-center gap-3">
         <form action={savePart}><input type="hidden" name="productId" value={part.id}/><button className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50">{t("حفظ القطعة في حسابي")}</button></form>
         <Link href="/search" className="text-sm font-bold text-slate-600 underline">{t("بحث جديد")}</Link>
       </div>
     </div>
     <FamilyPartCard
       part={part}
       detail
       familyBrand={family.family.brand}
       modelLabels={modelLabels}
       carPhoto={primaryModel?.photo??null}
       carLabel={primaryModel?.name}
     />
   </section>;
 }
 const v2Found=await getV2PartById(id);
 if(v2Found){
   return <section className="mx-auto w-full max-w-4xl space-y-5 px-5 py-8">
     <div className="flex flex-wrap items-center justify-between gap-3">
       <Link href={`/families/${v2Found.familySlug}`} className="text-sm font-bold text-teal-900 underline">
         {t("العودة لعائلات السيارات →")}
       </Link>
       <div className="flex flex-wrap items-center gap-3">
         <form action={savePart}><input type="hidden" name="productId" value={v2Found.part.id}/><button className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50">{t("حفظ القطعة في حسابي")}</button></form>
         <Link href="/search" className="text-sm font-bold text-slate-600 underline">{t("بحث جديد")}</Link>
       </div>
     </div>
     <FamilyPartCard part={v2Found.part} detail />
   </section>;
 }
 if(id.startsWith("research:")){
   const products=previewProducts();
   const part=id.startsWith("research:trustar:")?trustarProduct(id.slice("research:trustar:".length)):products.find(p=>`research:${p.id}`===id||p.aliases?.includes(id.slice(9)));
   if(!part||hiddenResearchCategory(part.category))notFound();
   const shared=relatedReferences(products,part);
   const links=numberLinks(part,[...products,...trustarListings()]);
   const sources=Array.from(new Set([part.source,...part.fitments.map(f=>f.source),...part.references.map(r=>r.source)].map(safeSource))).filter((url):url is string=>!!url);
   return <section className="mx-auto w-full max-w-3xl space-y-6 px-5 py-8">
     <Link href="/search" className="text-sm font-bold text-teal-900 underline">{t("بحث جديد")}</Link>
     <header className="rounded-2xl border border-slate-200 p-5 shadow-sm">
       <p className="text-sm font-bold text-amber-900">{part.scope_evidence==='supplier_catalogue_listing'?t("قائمة مورد بحثية — لم يتم التحقق من رقم القطعة أو التوافق"):t("مرجع بحثي — التوافق غير مؤكد")}</p>
       <h1 className="mt-2 text-3xl font-bold">{t(CATEGORY[part.category]?.label??part.category)}</h1>
       {part.name_en&&<p dir="ltr" className="mt-2 text-start text-sm">{part.name_en}</p>}
       <div className="mt-3 flex flex-wrap items-center gap-3 text-teal-950">
         <span>{part.manufacturer??t("هوية المصنع غير موثقة")}</span><bdi className="rounded-lg bg-teal-50 px-3 py-1 font-semibold">{part.mpn}</bdi>
       </div>
       <PartPhoto maker={part.manufacturer} mpn={part.mpn} detail/>
       {part.supplier&&<p className="mt-2 text-sm text-slate-600">{t("المورد الوارد في المصدر:")} {part.supplier}</p>}
       <p className="mt-3 rounded-lg bg-amber-50 p-3 text-sm leading-6 text-amber-900">
         {t(researchWarning(part.scope_evidence)??'')}{' '}
         {part.scope_evidence==='edition_difference' && t("كتالوجات NGK بتذكر أرقام مختلفة لنفس المحرك حسب الإصدار. ")}
         {t("لا تعتمد على اسم الموديل وحده في التركيب. راجع كود المحرك وتاريخ الإنتاج والتجهيزات الخاصة بالسوق المصري.")}
       </p>
     </header>
     <NumberConnections links={links}/>
     {(shared.length>0||!links.length)&&<section className="space-y-3">
       <h2 className="text-xl font-bold">{t("منتجات بمرجع مشترك (ليست بدائل مؤكدة)")}</h2>
       {shared.map(p=><Link key={p.id} className="block rounded-xl border border-teal-200 p-4 hover:bg-teal-50" href={`/parts/${encodeURIComponent('research:'+p.id)}`}>
         <bdi>{p.manufacturer??p.supplier??t("المصنع غير موثق")} · {p.mpn}</bdi>
       </Link>)}
       {!shared.length&&<p className="text-sm text-slate-600">{t("لا توجد بدائل موثقة حاليًا.")}</p>}
     </section>}
     <details className="rounded-xl border p-4">
       <summary className="cursor-pointer font-bold">{t("الأرقام والأدلة الفنية")}</summary>
       {part.references.map((r,i)=><p key={i} dir="ltr" className="mt-2 text-start text-sm">{r.issuer} · {r.oe_number}</p>)}
       {sources.map((url,i)=><a key={url} href={url} target="_blank" rel="noopener noreferrer" className="mt-3 block break-all text-sm text-teal-900 underline">{t("المصدر")} {i+1} · <bdi>{new URL(url).hostname}</bdi></a>)}
     </details>
     <section className="space-y-3">
       <h2 className="text-xl font-bold">{t("التطبيقات المذكورة في المصادر")}</h2>
       {!part.fitments.length&&<p>{t("المرجع متاح من غير بيانات كافية عن العربيات.")}</p>}
       {part.fitments.map((f,i)=><article key={i} className="rounded-xl border p-4">
         <h3 className="font-bold"><bdi>{String(f.brand??"")} {String(f.model??"")}</bdi></h3>
         <div className="mt-2 flex flex-wrap gap-3 text-sm text-slate-600">
           <span>{t("المحرك")} <bdi>{String(f.engine_code||t("غير محدد"))}</bdi></span>
           {f.model_year&&<span>{t(f.market==="Egypt_listing"?"سنة الموديل في كتالوج مصر":"سنة الموديل")} <bdi>{f.model_year}</bdi></span>}
           {f.generation&&<span>{t("الجيل")} <bdi>{f.generation}</bdi></span>}
           <span>{t("بداية الإنتاج")} <bdi>{String(f.production_from||t("غير محددة"))}</bdi></span>
           <span>{t("نهاية الإنتاج")} <bdi>{String(f.production_to||t("غير محددة"))}</bdi></span>
         </div>
         {(!!f.qualifier||!!f.position)&&<p className="mt-2 text-sm"><bdi>{[f.qualifier,f.position].filter(Boolean).map(String).join(" · ")}</bdi></p>}
         {(f.evidence_level==='supplier_catalogue_listing'||f.evidence_level==='supplier_model_claim')&&<p className="mt-2 text-xs text-amber-800">{t("قائمة مورد فقط · ليست سجلاً مؤكداً للتوافق")}</p>}
         {safeSource(f.source)&&<a className="mt-2 inline-block text-xs text-teal-900 underline" href={safeSource(f.source)!} target="_blank" rel="noopener noreferrer">{t("راجع المصدر")}{f.source_page?` · ${t("الصفحة")} ${f.source_page}`:''}</a>}
       </article>)}
     </section>
   </section>;
 }
 const en=await getEnglish();
 const rows=await catalogDetail(id);if(!rows.length)notFound();const p=rows[0];const related=await sharedReferences(p.id);
 return <section className="mx-auto w-full max-w-4xl space-y-6 px-5 py-10"><Link href="/" className="text-sm underline">{t("العودة للبحث")}</Link><header className="flex flex-col gap-4 rounded-xl border p-6 sm:flex-row sm:items-start"><PartVisual category={p.category} label={t(CATEGORY[p.category]?.label??p.category)} size="md"/><div className="min-w-0 flex-1"><p className="text-sm text-amber-900">{en?"Manufacturer listing · Fit unconfirmed":"مرجع من كتالوج الشركة · التركيب غير مؤكد"}</p><h1 className="mt-2 break-words text-3xl font-bold">{t(CATEGORY[p.category]?.label??p.category)}</h1><p className="mt-2" dir="auto">{p.manufacturer}</p><p className="mt-2"><bdi className="rounded-lg bg-teal-900 px-3 py-1 font-bold text-white">{p.mpn}</bdi></p><p className="mt-3 text-muted-foreground">{t("رقم المنتج لدى الشركة المصنعة. راجع كل تطبيق وشروطه قبل اختيار القطعة.")}</p><form className="mt-4" action={savePart}><input type="hidden" name="productId" value={p.id}/><button className="rounded-lg border px-4 py-2">{t("حفظ القطعة في حسابي")}</button></form></div></header>
 {String(p.claim.model_codes).includes('YZ6480YRJB2Z')&&<p className="text-sm font-semibold text-amber-950">{en?'Page 235 prints YZ6480YRJB2Z. Another table prints YZ6480YFJB2Z. Check with the dealer.':'صفحة ٢٣٥ تذكر YZ6480YRJB2Z وجدول آخر يذكر YZ6480YFJB2Z. راجع اختلاف الكود مع الوكيل.'}</p>}
 {p.claim.evidence_level==='regional_model'&&<p className="rounded-xl bg-amber-50 p-4 text-sm leading-6 text-amber-950">{en?'VGV Russia lists this number by model only. No year or engine is given. Verify the original number, VIN and exact position with a qualified workshop before purchase.':'كتالوج VGV روسيا بيذكر الرقم للموديل من غير سنة أو محرك. طابق رقم القطعة الأصلي والشاسيه ومكان القطعة مع مركز متخصص قبل الشراء.'}</p>}
 {(["fitment","oe_reference"] as const).map(kind=><section key={kind} className="space-y-3"><h2 className="text-xl font-bold">{kind==="fitment"?t("تطبيقات الكتالوج المراجعة"):t("الأرقام المرجعية المراجعة")}</h2>{!rows.slice(0,500).some(r=>r.kind===kind)&&<p>{t("لا تتوفر سجلات من هذا النوع.")}</p>}{rows.slice(0,500).filter(r=>r.kind===kind).map((r,i)=><article key={i} className="rounded-xl border p-4"><p className="break-words" dir="ltr">{[r.claim.brand,r.claim.model,r.claim.generation,r.claim.model_codes,r.claim.engine_code,r.claim.model_year,r.claim.production_from ? String(r.claim.production_from)+" – "+(r.claim.production_to||"?") : null,r.claim.issuer,r.claim.oe_number,r.claim.qualifier,r.claim.position].filter(Boolean).map(String).join(" · ")}</p><p className="mt-2 text-sm">{r.egyptVariant==="unknown"?(en?"Egyptian specification unconfirmed. Check the engine and build date.":"المواصفات المصرية غير مؤكدة. راجع كود المحرك وتاريخ الإنتاج."):r.egyptVariant}</p><p className="mt-1 text-sm text-muted-foreground">{kind==="oe_reference"?t("المرجع المشترك لا يثبت قابلية الاستبدال المباشر."):t("التوافق مقيد بالتكوين والفترة المذكورين.")}</p>{r.source&&<a className="mt-2 inline-block text-sm underline" href={r.source} target="_blank" rel="noopener noreferrer">{t("المصدر الفني")}</a>}</article>)}</section>)}{rows.length>500&&<p>{t("تم عرض أول 500 سجل. يلزم تضييق البحث للقطعة ذات التطبيقات الكثيرة.")}</p>}
 <section className="space-y-3"><h2 className="text-xl font-bold">{t("منتجات لها مرجع OE مشترك")}</h2><p className="text-sm text-muted-foreground">{t("علاقات مرجعية من الإصدار المراجع؛ لا تعتبر بدائل مباشرة معتمدة لمجرد اشتراك الرقم.")}</p>{!related.length&&<p>{t("لا توجد مرجعيات مشتركة منشورة حاليًا.")}</p>}{related.map((r,i)=><article key={i} className="rounded-xl border p-4"><Link className="font-medium underline" href={`/parts/${encodeURIComponent(r.id)}`}>{r.manufacturer} {r.mpn}</Link><p dir="ltr" className="text-sm text-start">{r.issuer} · {r.oeNumber}</p></article>)}</section>
 </section>;
}
