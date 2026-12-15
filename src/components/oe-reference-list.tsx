'use client';
import {useState} from 'react';
import {useEnglish} from './language';
import type {SearchHit} from '@/lib/search/research-preview';

// Only direct supplier references in each BIG Filter catalog's Cross section.
// They cannot contribute a fitment or create a second hop between brands.
const replacements:Record<string,Record<string,string[]>>={
  'GB-1072':{
    'BOSCH':["0 986 452 041","F 026 407 025","F 026 407 347"],
    'DONALDSON':["P502007","P502063"],
    'FILTRON':["OP 545/2","OP 575"],
    'FLEETGUARD':["LF3644"],
    'HENGST':["H97W02","H97W05","H97W11","H313W"],
    'KNECHT/MAHLE':["OC 196","OC 495","OC 521","OC 986","OC 986 A"],
    'MANN FILTER':["W 67","W 610","W 610/3","W 610/7"],
    'MICRO':["T8307"],
    'PIAA':["AM8"],
    'PURFLUX':["LS225","LS287","LS910"],
    'U.F.I.':["23.265.00","23.438.00"],
    'VIC':["C-225","C-320","C-415"],
  },
  'GB-1107':{
    'BOSCH':["0 986 AF0 364","F 026 407 080"],
    'FILTRON':["OP 526/7"],
    'FLEETGUARD':["LF16375"],
    'HENGST':["H14W30","H14W41"],
    'KNECHT/MAHLE':["OC 456"],
    'MANN FILTER':["W 719/45","W 719/45M","W 719/53"],
    'PURFLUX':["LS937"],
    'U.F.I.':["23.493.00","23.597.00"],
  },
};

export function ReferenceList({hit}:{hit:SearchHit}){
 const en=useEnglish();
 const [query,setQuery]=useState('');
 const [expanded,setExpanded]=useState(false);
 const refs=hit.oeReferences??[];
 const matched=refs.filter(r=>r.matched);
 const big=hit.manufacturer==='BIG Filter'&&hit.category==='oil_filter'&&Object.hasOwn(replacements,hit.mpn);
 const cross=big?Object.entries(replacements[hit.mpn]):[];
 const extra=cross.reduce((n,[,items])=>n+items.length,0);
 if(!refs.length&&!extra)return null;
 const normalize=(s:string)=>s.toLowerCase().replace(/[^a-z0-9]/g,'');
 const filter=normalize(query);
 const rows=refs.filter(r=>normalize(r.issuer+r.number).includes(filter))
    .sort((a,b)=>Number(b.matched)-Number(a.matched)||a.issuer.localeCompare(b.issuer)||a.number.localeCompare(b.number));
 const leads=cross.flatMap(([brand,numbers])=>{
   const visible=numbers.filter(num=>normalize(brand+num).includes(filter));
   return visible.length?[{brand,numbers:visible}]:[];
 });
 return <div className="mt-3 text-sm">
  {!!matched.length&&<p className="rounded-xl bg-teal-50 p-3 font-semibold text-teal-950">
    {en?'Matching OE reference':'رقم المصنع المطابق'} · <bdi dir="ltr">{matched.map(r=>r.issuer+' '+r.number).join(' · ')}</bdi>
  </p>}
  <details className="mt-2 rounded-xl border border-slate-200 px-3 py-2.5" data-oe-references>
   <summary className="cursor-pointer font-bold text-teal-900">
     {en?'Original equipment numbers':'أرقام المصنع'} ({refs.length})
     {!!extra&&<> · {en?'Supplier references':'مراجع المورد'} ({extra})</>}
   </summary>
   <p className="my-2 text-xs leading-5 text-slate-600">
    {en?'These numbers refer to the listed product. Check the original part and engine before ordering.':'الأرقام دي مرتبطة بالمنتج المعروض. طابق رقم القطعة الأصلية وكود المحرك قبل الشراء.'}
   </p>
   {refs.length+extra>8&&<input type="search" dir="auto" aria-label={en?'Filter reference numbers':'فلترة الأرقام المرجعية'}
     className="my-1 w-full rounded-lg border px-3 py-2 text-base" value={query} placeholder={en?'Brand or part number':'اسم الشركة أو رقم القطعة'}
     onChange={e=>{setQuery(e.target.value);setExpanded(false)}}/>}
   <ul className="divide-y divide-slate-100">
   {(expanded?rows:rows.slice(0,6)).map((r,i)=><li key={i} className="flex flex-wrap items-center justify-between gap-2 py-2">
    <bdi className="break-words text-sm" dir="ltr">{r.issuer} · <strong>{r.number}</strong></bdi>
    <a href={r.source} target="_blank" rel="noreferrer" className="text-xs text-teal-900 underline">{en?'Source':'المصدر'} ↗</a>
    {r.issuerSource&&<a href={r.issuerSource} target="_blank" rel="noreferrer" className="text-xs underline">{en?'Issuer source':'مصدر اسم الشركة'}</a>}
   </li>)}
   </ul>
   {rows.length>6&&<button type="button" aria-expanded={expanded} className="py-2 font-semibold text-teal-900 underline" onClick={()=>setExpanded(!expanded)}>
     {expanded?(en?'Show less':'عرض أقل'):(en?'Show all':'عرض الكل')+' ('+rows.length+')'}
   </button>}
   {!!leads.length&&<div className="mt-3 rounded-lg bg-slate-50 p-3 text-xs leading-5">
    <a href={'https://bigfilter.com/filters/'+hit.mpn.toLowerCase()+'/'} rel="noreferrer" target="_blank" className="font-bold text-teal-900 underline">BIG Filter ↗</a>
    <p>{en?'Supplier cross-references only. Vehicle fitment is unconfirmed.':'مراجع من المورد فقط. توافقها مع عربيتك غير مؤكد.'}</p>
    {leads.map(row=><p dir="ltr" className="mt-1 break-words" key={row.brand}><strong>{row.brand}</strong> · {row.numbers.join(' · ')}</p>)}
   </div>}
   {!rows.length&&!leads.length&&<p className="p-2">{en?'No matching number':'مفيش رقم مطابق'}</p>}
  </details>
 </div>;
}
