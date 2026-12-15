"use client";
import Link from 'next/link';
import {useState} from 'react';
import {ArrowUpRight, Link2} from 'lucide-react';
import {CATEGORY,knownBrands,norm,queryText} from '@/lib/search/intent';
import type {NumberLink, SearchHit} from '@/lib/search/research-preview';
import {useEnglish,useText} from './language';
import {vehicleLabel} from './related-vehicles';

export function NumberConnections({links,comparison=false}:{links:NumberLink[];comparison?:boolean}){
 const en=useEnglish();
 if(!links.length)return null;
 return <section className="mt-3 rounded-xl border border-amber-200/80 bg-amber-50/50 p-3 text-sm text-slate-900">
   <h4 className="font-bold">{comparison?(en?'Shared supplier number':'رقم مشترك في قوائم الموردين'):(en?'Same number in another source':'نفس الرقم في مصدر تاني')}</h4>
   <p className="mt-1 text-xs leading-5 text-amber-900">{en?'The number matches. These sources do not confirm interchangeability or model years.':'الرقم متطابق، لكن ده مش تأكيد للتوافق أو لسنة الموديل.'}</p>
   <ul className="mt-2 divide-y divide-amber-200/60">
    {links.map(link=><li key={link.id}>
     <Link href={`/parts/${encodeURIComponent(link.id)}`} className="flex items-center justify-between gap-2 rounded-lg py-2 text-teal-900 hover:underline">
      <span className="min-w-0 break-words">
       <bdi className="font-bold">{link.maker} {link.mpn}</bdi>
       {link.issuer&&<span className="block text-xs"><bdi>{link.issuer} · {link.number}</bdi></span>}
       {link.vehicles.length>0&&<span className="mt-1 block text-xs text-slate-600"><bdi>{link.vehicles.slice(0,3).join(' · ')}{link.vehicles.length>3?' +'+(link.vehicles.length-3):''}</bdi></span>}
      </span><ArrowUpRight size={16} aria-hidden className="shrink-0"/>
     </Link>
    </li>)}
   </ul>
 </section>;
}

export function otherCarNames(hit:SearchHit){
 return [...new Set(hit.related?.map(r=>vehicleLabel(r.brand,r.model)))];
}

// Filter the current response only. No new search, inferred year, or guest charge.
export function ConnectedCars({hits,selected,select}:{hits:SearchHit[];selected:string;select:(name:string)=>void}){
 const en=useEnglish(),t=useText();
 const [expanded,setExpanded]=useState(false);
 const [filter,setFilter]=useState('');
 const byVehicle=new Map<string,SearchHit[]>();
 const make=new Map<string,string>();
 for(const hit of hits){
   for(const r of hit.related??[])make.set(vehicleLabel(r.brand,r.model),r.brand);
   for(const name of otherCarNames(hit)){
     const matches=byVehicle.get(name)??[];
     matches.push(hit);byVehicle.set(name,matches);
   }
 }
 if(!byVehicle.size)return null;
 // Lead with the broadest match, then include a cross-make example per
 // category. Several oil filters on one trim should not hide other parts.
 const byCount=[...byVehicle.entries()].sort((a,b)=>b[1].length-a[1].length);
 const priority=new Set([byCount[0][0]]);
 const source=hits[0]?.applications[0]?.brand;
 const represented=new Set<string>();
 for(const [name,parts] of byVehicle){
   if(make.get(name)===source)continue;
   for(const part of parts){
     if(!represented.has(part.category))priority.add(name);
     represented.add(part.category);
   }
 }
 const makes=new Set([...priority].map(name=>make.get(name)));
 for(const [name] of byCount){
   const brand=make.get(name);
   if(!makes.has(brand))priority.add(name);
   makes.add(brand);
 }
 const vehicles=[...priority,...byCount.map(([name])=>name).filter(name=>!priority.has(name))];
 const text=queryText(filter);
 const term=norm(knownBrands.get(text)??text).replaceAll(' ','');
 const visible=vehicles.filter((name,i)=>term?queryText(name).replaceAll(' ','').includes(term):expanded||i<4||name===selected);
 return <section aria-label={en?'Filter by linked vehicle':'تصفية بالعربية المرتبطة'} className="rounded-2xl bg-[#103d39] p-4 text-white sm:p-5">
  <div className="flex flex-wrap items-center justify-between gap-2">
   <h3 className="flex items-center gap-2 font-bold"><Link2 size={18} aria-hidden/>{en?'Which cars share these numbers?':'نفس الأرقام موجودة في عربيات إيه؟'}</h3>
   {selected&&<button className="text-xs font-bold underline underline-offset-4" onClick={()=>{select('');setFilter('');}}>{en?'Clear filter':'إلغاء التصفية'}</button>}
  </div>
  <p className="mt-1 text-xs leading-5 text-teal-100">{en?'Select a car to isolate shared numbers. Check its own dates and engine below.':'اختار عربية عشان تشوف الأرقام المشتركة بس. راجع سنة ومحرك كل عربية تحت.'}</p>
  {vehicles.length>4&&<input type="search" value={filter} onChange={e=>setFilter(e.target.value)}
    className="mt-3 min-h-11 w-full rounded-lg bg-white px-3 text-base text-slate-900 placeholder:text-slate-500"
    aria-label={en?'Find a linked car':'ابحث في العربيات المرتبطة'}
    placeholder={en?'Filter by make or model':'اكتب الماركة أو الموديل'}/>}
  {!visible.length&&<p className="mt-2 text-sm">{en?'No linked car matches this filter.':'مفيش عربية مرتبطة بالاسم ده.'}</p>}
  <div className="mt-3 grid gap-2 sm:grid-cols-2">
   {visible.map(name=>{
     const parts=byVehicle.get(name)!;
     const active=name===selected;
     const categories=[...new Set(parts.map(h=>t(CATEGORY[h.category]?.label??h.name)))];
     return <button key={name} aria-pressed={active} onClick={()=>select(active?'':name)}
       className={`min-w-0 rounded-xl border px-3 py-2.5 text-start text-sm transition-colors ${active?'border-teal-100 bg-teal-100 text-teal-950':'border-white/20 bg-white/5 hover:bg-white/15'}`}>
       <span className="flex justify-between gap-2 font-bold"><bdi>{name}</bdi><span>{parts.length}</span></span>
       <span className="mt-1 block text-xs opacity-90">{categories.slice(0,3).join(' · ')}{categories.length>3?' …':''} {parts.length===1&&<bdi> · {parts[0].mpn}</bdi>}</span>
     </button>;
   })}
  </div>
  {!term&&vehicles.length>4&&<button onClick={()=>setExpanded(!expanded)} className="mt-3 text-xs font-bold underline underline-offset-4">{expanded?(en?'Show fewer':'عرض أقل'):(en?'Show all linked cars':'كل العربيات المرتبطة')+' ('+vehicles.length+')'}</button>}
 </section>;
}

// Community records have year-specific observations, separate from catalog links.
export function CommunityConnections({hits}:{hits:SearchHit[]}){
 const en=useEnglish();
 const [selected,setSelected]=useState('');
 const groups=new Map<string,Map<string,number[]>>();
 for(const h of hits){
   for(const v of h.oilVehicles??[]){
     const name=vehicleLabel(v.brand,v.model);
     const numbers=groups.get(name)??new Map<string,number[]>();
     numbers.set([h.manufacturer,h.mpn].join(' '),v.years);
     groups.set(name,numbers);
   }
 }
 if(!groups.size)return null;
 const entries=[...groups.entries()].sort((a,b)=>b[1].size-a[1].size);
 const matches=groups.get(selected);
 return <section className="space-y-2 rounded-xl border border-sky-200 bg-sky-50 p-4 text-sm text-sky-950">
   <label className="block font-bold">
     {en?'Other vehicles in community reports':'عربيات تانية في بيانات المجتمع'} · {groups.size}
     <select className="mt-2 block w-full min-w-0 rounded-lg border border-sky-200 bg-white p-2 font-normal" value={selected} onChange={e=>setSelected(e.target.value)}>
       <option value="">{en?'Choose a car to see numbers and reported years':'اختار عربية عشان تشوف الأرقام والسنين المذكورة'}</option>
       {entries.map(([name,parts])=><option key={name} value={name}>{name} ({parts.size})</option>)}
     </select>
   </label>
   {matches&&<ul className="divide-y divide-sky-200">{[...matches].map(([number,years])=>
    <li key={number} className="py-2"><bdi className="font-bold">{number}</bdi>
      <p className="mt-1 text-xs leading-5"><bdi>{selected}</bdi> · <bdi>{years.join(' · ')}</bdi></p>
    </li>)}</ul>}
   {matches&&<p className="text-xs">{en?'Reported years only. Engine and fitment still need checking.':'دي سنين مذكورة في بيانات المجتمع بس. المحرك والتوافق محتاجين مراجعة.'}</p>}
 </section>;
}
