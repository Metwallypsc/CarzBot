'use client';

import {useState} from 'react';
import type {SearchHit} from '@/lib/search/research-preview';
import type {EngineRecord,SupplierRow} from '@/lib/search/technical-types';
import {CATEGORY} from '@/lib/search/intent';
import {useEnglish,useText} from './language';

function Source({url,label}:{url:string;label:string}){
 return <a className="inline-block break-words font-semibold text-teal-800 underline underline-offset-2" target="_blank" rel="noreferrer" href={url}>{label} ↗</a>;
}

function dimension(raw:string){
 const s=raw.trim().replace(/[٠-٩]/g,n=>String('٠١٢٣٤٥٦٧٨٩'.indexOf(n))).replace(/[٫,]/g,'.');
 return /^\d{1,4}(?:\.\d+)?$/.test(s)&&Number(s)>0?Number(s):null;
}

function FilterGroup({category,hits,leads}:{category:string;hits:SearchHit[];leads:SupplierRow[]}){
 const en=useEnglish(),t=useText();
 const [input,setInput]=useState<string[]>([]);
 const panel=category==='air_filter'||category==='cabin_filter';
 const fields=panel?(en?['Length','Width','Height']:['الطول','العرض','الارتفاع']):(en?['Outer Ø','Height']:['القطر الخارجي','الارتفاع']);
 const measured=fields.map((_,i)=>dimension(input[i]??''));
 const complete=measured.every(n=>n!==null);
 const rows=hits.flatMap(h=>h.measurement?[h.measurement]:[]);
 const sizes=[...rows,...leads].filter(r=>r.mm.length>0);
 const differs=new Set(sizes.map(r=>r.mm.join('/'))).size>1;
 function dimensions(mm:number[]){
  if(!mm.length)return null;
  const same=complete&&measured.length===mm.length&&measured.every((n,i)=>n===mm[i]);
  return <div className="mt-1">
   <bdi dir="ltr" className="font-mono text-sm font-bold">{mm.join(' × ')} mm</bdi>
   {complete&&<span className={'block text-xs font-semibold '+(same?'text-teal-800':'text-amber-900')}>
    {same?(en?'Entered dimensions match only':'المقاسات المدخلة متطابقة فقط'):(en?'Dimensions differ':'المقاسات مختلفة')}
   </span>}
  </div>;
 }
 return <section data-filter-specs={category} className="rounded-xl border border-slate-200 bg-white p-3">
  <h4 className="font-bold">{t(CATEGORY[category].label)}</h4>
  {sizes.length>0&&<>
   <p className="mt-1 text-xs text-slate-600">{fields.join(' × ')} · mm</p>
   {differs&&<p className="mt-2 rounded-lg bg-amber-50 p-2 text-xs font-semibold text-amber-950">
    {en?'The listed dimensions differ. Match the original label and housing before ordering.':'المقاسات المنشورة مختلفة. طابق رقم الفلتر الأصلي وعلبته قبل الشراء.'}
   </p>}
   <details className="mt-2 rounded-lg bg-slate-50 p-2">
    <summary className="cursor-pointer font-semibold text-teal-900">{en?'Compare my measurements':'قارن بمقاسات الفلتر عندي'}</summary>
    <div className="mt-2 flex gap-2" dir="ltr">{fields.map((f,i)=><label className="min-w-0 flex-1 text-xs" key={f}>
     {f}<input className="mt-1 w-full rounded-md border bg-white p-2 text-base" type="text" placeholder="mm" inputMode="decimal" maxLength={8} value={input[i]??''}
      onChange={e=>setInput(fields.map((_,j)=>j===i?e.target.value:input[j]??''))}/>
    </label>)}</div>
    <p className="mt-1 text-xs" aria-live="polite">{complete?
     (en?'Compared measurements only. Fit remains unconfirmed.':'المقارنة للأبعاد فقط. التركيب غير مؤكد.'):
     (en?'Enter every dimension in millimeters.':'اكتب كل الأبعاد بالمليمتر.')}</p>
   </details>
  </>}
  <ul className="divide-y divide-slate-100">
   {hits.map(h=><li key={h.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
    <div><bdi dir="ltr" className="font-semibold">{h.manufacturer} {h.mpn}</bdi>
     {!!h.measurement?.thread&&<p className="text-xs" dir="ltr">{h.measurement.thread} · {h.measurement.extra}</p>}
    </div>
    {h.measurement?<div>{dimensions(h.measurement.mm)}<Source label={en?'Specifications':'المواصفات'} url={h.measurement.source}/></div>:<span>{en?'Dimensions unavailable':'المقاسات غير متاحة'}</span>}
   </li>)}
  </ul>
  {!!leads.length&&<div className="mt-2 rounded-lg bg-slate-50 px-3 py-2">
   <p className="font-semibold">{en?'Supplier listings without model years':'مراجع موردين بدون سنة موديل'}</p>
   <p className="mb-1 text-xs text-slate-600">{en?'These vehicles share a supplier number. Check the exact version and original code.':'العربيات دي ليها نفس رقم المورد. طابق الفئة ورقم القطعة الأصلية.'}</p>
   <ul className="divide-y divide-slate-200">{leads.map(r=><li className="py-2" key={r.maker+r.mpn}>
    <Source label={r.maker+' '+r.mpn} url={r.source}/>
    <p dir="ltr" className="break-words text-start">VGV {r.models.join(' / ')} {r.engine}</p>
    {!!r.mm.length&&<>{dimensions(r.mm)}<Source label={en?'Dimensions':'الأبعاد'} url={r.dimensionsSource}/></>}
    <div dir="ltr" className="mt-1 flex flex-wrap gap-x-3 text-xs">{r.others.map(o=><Source key={o.brand+o.model} label={[o.brand,o.model,o.variant].filter(Boolean).join(' ')} url={o.source}/>)}</div>
   </li>)}</ul>
  </div>}
 </section>;
}

export function TechnicalComparison({hits,leads,engines,expanded}:{hits:SearchHit[];leads:SupplierRow[];engines:EngineRecord[];expanded:boolean}){
 const en=useEnglish();
 const filters=hits.filter(h=>h.status==='published'&&h.category.endsWith('_filter')&&h.scopeEvidence!=='regional_model');
 const categories=[...new Set([...filters.filter(h=>h.measurement).map(h=>h.category),...leads.map(r=>r.category)])];
 if(!categories.length&&!engines.length)return null;
 return <div className="space-y-3 text-sm leading-6 text-slate-800">
  {!!engines.length&&<details open={expanded||undefined} data-engine-specs className="rounded-2xl border border-teal-200 bg-teal-50 p-4">
   <summary className="cursor-pointer font-bold">{en?'Engine identification':'تحديد نسخة الموتور'}</summary>
   <p>{en?'No complete replacement engine is confirmed. Verify the assembly number, mounts, transmission, wiring, ECU and emissions version by VIN.':'مفيش بديل مؤكد للموتور كامل. طابق رقم التجميعة والقواعد والفتيس والضفيرة والكمبيوتر ونسخة الانبعاثات برقم الشاسيه.'}</p>
   <ul className="mt-2 grid gap-2 sm:grid-cols-2">{engines.map(r=><li key={r.model+r.market+r.code} className="rounded-xl bg-white p-3">
    <bdi dir="ltr" className="block font-bold">VGV {r.model} · {r.code||(en?'Code unavailable':'الكود غير مذكور')}</bdi>
    <bdi dir="ltr">{[r.cc&&r.cc+' cc',r.kw&&r.kw+' kW',r.market].filter(Boolean).join(' · ')}</bdi>
    <p>{r.start?(en?'Listed from ':'مذكور من ')+r.start:(en?'Model year unspecified':'السنة غير محددة')}</p>
    {r.extra&&<bdi dir="ltr" className="block text-xs">{r.extra}</bdi>}
    {r.market==='AE'&&<p className="text-xs text-amber-900">{en?'Brochure conflict. Specification table lists 130 kW, summary lists 140 kW. Check the engine plate.':'النشرة فيها تعارض بين 130 و140 كيلووات. راجع لوحة الموتور.'}</p>}
    {r.peer&&<p className="text-xs">{en?'Same code and power in the filter catalog':'نفس الكود والقدرة في كتالوج الفلاتر'} · <bdi dir="ltr">{r.peer}</bdi></p>}
    <Source url={r.source} label={r.market==='RU'?'VGV Russia':r.market==='AE'?'Sinotruk UAE':r.market==='EG'?'VGV Egypt':'MANN-FILTER'}/>
   </li>)}</ul>
  </details>}
  {!!categories.length&&<details className="rounded-2xl border border-teal-200 bg-teal-50/60 p-4" open={expanded||undefined}>
   <summary className="cursor-pointer font-bold text-teal-950">{en?'Filter sizes and related vehicles':'مقاسات الفلاتر والعربيات المشتركة'}</summary>
   <p className="my-2 text-xs leading-5">{en?'Numbers and dimensions alone cannot confirm fit. Check the seal and shape. For oil filters also check thread, valves and bypass pressure.':'الرقم والمقاس لوحدهم مش ضمان للتركيب. راجع شكل الفلتر والجوان، ولفلتر الزيت راجع القلاوظ والصمامات وضغط الفتح كمان.'}</p>
   <div className="space-y-2">{categories.map(c=><FilterGroup key={c} category={c} hits={filters.filter(h=>h.category===c)} leads={leads.filter(r=>r.category===c)}/>)}</div>
  </details>}
 </div>;
}
