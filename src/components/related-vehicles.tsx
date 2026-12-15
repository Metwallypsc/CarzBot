"use client";
import {useState} from 'react';
import {GitCompareArrows,Link2} from 'lucide-react';
import type {Relationship} from '@/lib/search/research-preview';
import {useEnglish} from './language';
import {YearPicker} from './vehicle-year';

import {vehicleLabel} from '@/lib/search/vehicle-types';
export {vehicleLabel};

export function RelatedVehicles({rows,mpn,compare,supplierListing}:{supplierListing?:boolean;rows:Relationship[];mpn:string;compare?:(name:string,year:number)=>void}){
 const en=useEnglish();
 const [allVariants,setAllVariants]=useState<string[]>([]);
 const [filter,setFilter]=useState('');
 const [expanded,setExpanded]=useState(false);
 const [selected,setSelected]=useState<string|null>(null);
 const [year,setYear]=useState<number|null>(null);
 const groups=new Map<string,Relationship[]>();
 for(const row of rows){
   const name=vehicleLabel(row.brand,row.model);
   const variants=groups.get(name)??[];
   variants.push(row);groups.set(name,variants);
 }
 const items=[...groups.entries()];
 const visible=items.filter(([name])=>name.toLowerCase().includes(filter.toLowerCase().trim()));
 const label=supplierListing?(en?'Other models listed under this number':'موديلات تانية مذكورة بنفس الرقم'):en?'Other vehicles with this part':'عربيات تانية بنفس القطعة';
 return <section aria-label={label} className="mt-4 overflow-hidden rounded-2xl border border-teal-900/15 bg-[#f1f9f7] text-teal-950">
  <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm font-extrabold">
   <h4 className="flex items-center gap-2"><Link2 size={18} aria-hidden/>{label}</h4>
   <bdi dir="ltr" className="rounded-md bg-[#124a43] px-2.5 py-1 text-xs font-bold text-white">{mpn}</bdi>
  </div>
  {items.length>8&&<div className="mx-2 mb-2">
   <input type="search" dir="auto" placeholder={en?'Find another vehicle':'دوّر على عربية تانية'} aria-label={en?'Filter related vehicles':'فلترة العربيات المرتبطة'} value={filter} onChange={e=>{setFilter(e.target.value);setExpanded(false)}} className="min-h-10 w-full rounded-lg border bg-white px-3 py-2 text-base"/>
   {!visible.length&&<p className="p-2 text-sm">{en?'No matching vehicle':'مفيش عربية مطابقة'}</p>}
  </div>}
  <ul className="mx-2 divide-y divide-slate-100 rounded-xl bg-white px-3">
   {(expanded?visible:visible.slice(0,3)).map(([name,variants])=>{
    const dated=variants.filter(r=>r.year||r.engine&&r.from);
    const listed=[...new Set(dated.flatMap(r=>r.year?[r.year]:[]))].sort((a,b)=>b-a);
    const open=selected===name;
    return <li key={name} className="py-3 text-sm">
     <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
       <p className="font-extrabold text-slate-950"><bdi>{name}</bdi></p>
       {compare&&dated.length>0&&<button className="inline-flex min-h-8 items-center gap-1.5 rounded-lg border border-teal-100 px-2.5 text-xs font-bold text-teal-800 hover:bg-teal-50" aria-expanded={open} aria-label={(en?'Compare with ':'قارن مع ')+name} onClick={()=>{
         setYear(listed.length===1?listed[0]:null);setSelected(open?null:name);
       }}><GitCompareArrows size={15} aria-hidden/>{en?'Compare':'قارن'}</button>}
     </div>
     {(allVariants.includes(name)?variants:variants.slice(0,3)).map((r,i)=><p key={i} className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-xs leading-5 text-slate-700">
        {r.generation&&<bdi>{r.generation}</bdi>}
        <span>{r.year?<>{en?'Model year':'موديل'} {r.year}</>:r.from?<>{en?'Production from':'إنتاج من'} <bdi dir="ltr">{r.from}</bdi>{r.to?<> {en?'to':'إلى'} <bdi dir="ltr">{r.to}</bdi></>:en?' · End date unknown':' · النهاية غير محددة'}</>:en?'Year unknown':'السنة غير محددة'}</span>
        <span>{en?'Engine':'المحرك'} <bdi className="break-all font-bold">{r.engine||(en?'unknown':'غير محدد')}</bdi></span>
        {r.qualifier&&<bdi>{r.qualifier}</bdi>}
     </p>)}
     {variants.length>3&&<button type="button" className="mt-2 text-xs font-bold underline" aria-expanded={allVariants.includes(name)} onClick={()=>setAllVariants(prev=>prev.includes(name)?prev.filter(n=>n!==name):[...prev,name])}>
       {allVariants.includes(name)?(en?'Show fewer':'عرض أقل'):(en?'Show all engine options':'كل اختيارات المحرك')+' ('+variants.length+')'}
     </button>}
     {compare&&open&&<div className="mt-3 flex flex-wrap items-center gap-2">
      <YearPicker vehicle={name} value={year} onChange={setYear} choices={listed}/>
      <button disabled={!year} onClick={()=>{if(year)compare(name,year)}} className="rounded-xl bg-teal-900 px-4 py-2.5 text-sm font-bold text-white disabled:opacity-50">{en?'Compare years':'قارن السنتين'}</button>
     </div>}
    </li>;
   })}
  </ul>
  {visible.length>3&&<button className="mx-4 mt-2 text-xs font-bold underline" onClick={()=>setExpanded(!expanded)}>{expanded?(en?'Show less':'عرض أقل'):(en?'All vehicles':'كل العربيات')+' ('+visible.length+')'}</button>}
  <p className="px-4 py-3 text-xs leading-5 text-teal-950">{en?'The same number appears in both listings. Check each engine, production date and market before assuming fit.':'نفس الرقم مذكور في المصدر. راجع كود المحرك وتاريخ الإنتاج والسوق لكل عربية قبل اعتبارها بديل.'}</p>
 </section>;
}
