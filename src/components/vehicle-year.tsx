"use client";
import {comparisonParts} from '@/lib/search/intent';
import {CalendarDays} from 'lucide-react';
import {useEnglish} from './language';

// Years here are user input, never a list of verified applications.
export function YearPicker({value,vehicle,onChange,choices=[],id}:{value?:number|null;vehicle:string;onChange?:(y:number)=>void;choices?:number[];id?:string}){
 const en=useEnglish();
 const top=Math.min(2026,new Date().getUTCFullYear());
 const bottom=2002;
 const fallbackYears=Array.from({length:top-bottom+1},(_,i)=>top-i);
 const options=Array.from(new Set([...choices,...(value?[value]:[]),...fallbackYears])).sort((a,b)=>b-a);
 return <label className="inline-flex min-h-10 flex-wrap max-w-full items-center gap-2 rounded-xl border border-teal-900/20 bg-white px-3 py-1.5 text-sm font-bold text-teal-950 focus-within:ring-2 focus-within:ring-teal-600">
  <CalendarDays size={16} aria-hidden className="shrink-0 text-teal-700"/>
  <span>{en?'Model year':'سنة الموديل'}</span>
  <select aria-label={(en?'Model year for ':'سنة موديل ')+vehicle} className="min-w-[4.5rem] shrink-0 cursor-pointer py-1 font-bold outline-none" disabled={!onChange} id={id} value={value??''} onChange={e=>onChange?.(Number(e.target.value))}>
    <option value="" disabled>{en?'Select':'اختر'}</option>
    {options.map(y=><option key={y} value={y}>{y}</option>)}
  </select>
 </label>
}

const dateToken=/(?<![\p{L}\p{N}])(?:[1١۱][9٩۹]|[2٢۲][0٠۰])[0-9٠-٩۰-۹]{2}(?![\p{L}\p{N}])/gu;
export const removeQueryYear=(query:string)=>query.replace(dateToken,' ').replace(/\s+/g,' ').trim();
export function changeQueryYear(query:string,year:number,side=0){
 const parts=comparisonParts(query);
 if(parts.length!==2||!parts.every(part=>part.trim()))parts.splice(0,parts.length,query);
 if(!parts[side])return query;
 const base=parts[side].replace(dateToken,' ').replace(/(?:\s*[,،/]|\s+(?:or|أو|او))+\s*$/iu,' ').trim().replace(/\s+/g,' ');
 parts[side]=base+' '+year;
 return parts.join(' vs ');
}
