"use client";
import {FilterGuide} from './filter-guide';
import {useEnglish,useText} from "@/components/language";
import {useEffect,useRef,useState} from 'react';
import {ArrowUpLeft,Search,SlidersHorizontal,X} from 'lucide-react';

export function SearchEntry({value,change,run,disabled,busy,home}:{value:string;change:(text:string)=>void;run:()=>void;disabled:boolean;busy:boolean;home:boolean}){
  const t=useText(),en=useEnglish();

 const [guide,setGuide]=useState(false);
 const input=useRef<HTMLInputElement>(null);
 const [active,setActive]=useState(-1);
 const [items,setItems]=useState<string[]>([]);
 const [editing,setEditing]=useState(false);
 useEffect(()=>{
  if(!editing||disabled||value.trim().length<2||value.length>120)return;
  const ac=new AbortController();
  const timer=setTimeout(async()=>{
    try{
      const r=await fetch('/api/suggest',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({q:value,language:en?'en':'ar'}),signal:ac.signal});
      if(!r.ok)return;
      const data=await r.json();
      if(!ac.signal.aborted)setItems(data.items);
    }catch{/* Suggestions are optional. The form remains usable. */}
  },175);
  return ()=>{clearTimeout(timer);ac.abort();};
 },[editing,value,disabled,en]);
 function close(){setEditing(false);setItems([]);setActive(-1);}
 function fill(text:string){setGuide(false);change(text);close();input.current?.focus();}
 const open=editing&&!disabled&&items.length>0;
 return <>
  <form className="relative z-10" onSubmit={e=>{e.preventDefault();if(open&&active>=0){fill(items[active]);return;}close();run();}} onBlur={event=>{if(!event.currentTarget.contains(event.relatedTarget))close();}}>
    <div className={`cb-search flex gap-2 rounded-[26px] border border-[#cddfdc] bg-white p-2 sm:flex-row sm:items-center ${home?'flex-col':'flex-row items-center'}`}>
      <div className="flex min-w-0 flex-1 items-center gap-3 px-3">
        <Search aria-hidden="true" size={23} className="shrink-0 text-teal-800"/>
        <input ref={input} dir={value?'auto':en?'ltr':'rtl'} aria-label={t("البحث عن قطعة")} role="combobox" aria-expanded={open} aria-autocomplete="list" aria-controls={open?'search-choices':undefined} aria-activedescendant={open&&active>=0?'suggest-'+active:undefined}
         onKeyDown={e=>{
           if(e.nativeEvent.isComposing)return;
           if(e.key==='Escape')close();
           if(!open||!['ArrowDown','ArrowUp'].includes(e.key))return;
           e.preventDefault();setActive((active+(e.key==='ArrowDown'?1:active<0?0:-1)+items.length)%items.length);
         }}
         value={value} onChange={e=>{change(e.target.value);setGuide(false);setActive(-1);setItems([]);setEditing(true);}}
         maxLength={500} placeholder={t("مثلاً فلتر هوا جيتور X70 2024")} autoComplete="off" className="h-14 w-full min-w-0 bg-transparent text-base text-slate-950 outline-none placeholder:text-slate-400 sm:text-lg"/>
        {value&&<button type="button" aria-label={t("مسح البحث")} disabled={busy} className="rounded-full bg-slate-100 p-1.5 text-slate-500 hover:bg-slate-200" onClick={()=>fill('')}><X size={16}/></button>}
      </div>
      <button type="submit" disabled={!value.trim()||disabled} className={`h-12 shrink-0 rounded-[18px] bg-[#103f39] font-bold text-white transition hover:bg-teal-800 active:scale-[.98] disabled:opacity-80 sm:h-14 sm:px-10 ${home?'px-10':'px-4'}`}>{busy?t("جاري البحث…"):t("ابحث")}</button>
    </div>
    {open&&<div className={`${home?'':'absolute inset-x-0 top-full'} mt-2 rounded-2xl border bg-white p-2 shadow-xl`}>
      <ul id="search-choices" role="listbox" aria-label={t("اقتراحات البحث")}>
       {items.map((item,i)=><li key={item} id={'suggest-'+i} role="option" aria-selected={i===active} onMouseDown={e=>e.preventDefault()} onClick={()=>fill(item)}
        className="flex cursor-pointer items-center gap-3 rounded-xl px-3 py-3 text-sm hover:bg-slate-50 aria-selected:bg-teal-50">
        <Search aria-hidden size={16} className="shrink-0 text-teal-700"/><bdi className="flex-1 break-words">{item}</bdi><ArrowUpLeft size={16} className="shrink-0 text-slate-400"/>
       </li>)}
      </ul>
      <p dir="ltr" className="border-t px-3 py-2 text-xs text-slate-500">Vehicle data by <a className="underline" href="https://vehiclesdb.com" target="_blank" rel="noreferrer">VehiclesDB</a></p>
    </div>}
  </form>
  {home&&!open&&!value&&<div className="mt-4 text-center">
    <button type="button" aria-expanded={guide} onClick={()=>setGuide(!guide)} className="rounded-lg px-3 py-2 text-sm font-bold text-teal-800 hover:bg-teal-50">
      {guide?(en?'Close guide':'اقفل الدليل'):(en?'Choose a filter by picture':'اختار الفلتر بالصورة')}
    </button>
    {guide&&<FilterGuide choose={part=>fill(part+' ')}/>}
  </div>}
  {home&&!guide&&!open&&<div className="mt-4 flex flex-wrap items-center justify-center gap-2 text-sm">
   <span className="inline-flex items-center gap-1.5 text-slate-500"><SlidersHorizontal size={15}/> {t("جرّب")}</span>
   {[t("فلتر هوا جيتور X70"),'VGV U75 Plus 2022',en?'MG5 air filter 2022':'فلتر هوا ام جي ٥ ٢٠٢٢'].map(text=><button key={text} type="button" className="rounded-full border border-slate-200 bg-white/90 px-3 py-2 text-slate-700 transition hover:border-teal-600 hover:text-teal-900" onClick={()=>fill(text)}>{text}</button>)}
  </div>}
 </>;
}
