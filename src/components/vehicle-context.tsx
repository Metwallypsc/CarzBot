"use client";
import {changeSavedModel} from '@/lib/actions/bookmarks';
import {YearPicker} from './vehicle-year';
import {vehicleLabel} from './related-vehicles';
import {useEnglish,useText} from "@/components/language";
import {ZoomPhoto} from './zoom-photo';
import type {VehicleInfo} from '@/lib/search/vehicle-types';

type Props={vehicle:VehicleInfo; year:number|null; oil:boolean; requested?:number[]; onYear?:(year:number)=>void};

export function ModelPhoto({photo,label}:{photo:NonNullable<VehicleInfo['photo']>;label:string}){
  const t=useText();
  return (<figure className="w-full max-w-full sm:w-36 text-center text-[11px] leading-5 text-slate-600">
        <ZoomPhoto credit={photo.author+' · '+photo.license} src={photo.src} alt={t("صورة توضيحية لموديل ")+label} width={144} height={96} className="mx-auto h-20 sm:h-24 w-full rounded-lg object-contain" />
        <figcaption>{t("صورة للموديل فقط")} {' '}
          <span dir="ltr" className="ms-1 inline-block"><a href={photo.source} target="_blank" rel="noreferrer" className="underline">{photo.author}</a> · <a href={photo.licenseUrl} target="_blank" rel="noreferrer" className="underline whitespace-nowrap">{photo.license}</a></span>
        </figcaption>
      </figure>);
}

export function VehicleContext({vehicle,year,oil,onYear,requested=[]}:Props){
  const t=useText(),en=useEnglish();

  const {brand,model,parent,years,generations,history=[],photo,filterYears}=vehicle;
  const chooseYear=oil&&!year&&filterYears.length>0&&onYear;
  const label=vehicleLabel(brand,model);
  const coverage=vehicle.catalogYears??[];
  const suggested=requested.length>1?requested:chooseYear?filterYears:coverage.map(x=>x.year);
  const sameYear=coverage.find(x=>x.year===year);
  return (
    <aside aria-label={t("بيانات العربية")} className="flex flex-wrap items-center gap-4 rounded-2xl border border-slate-200 bg-slate-50/70 p-4 sm:p-5">
      {photo&&<ModelPhoto photo={photo} label={label}/>}
      <div className="min-w-0 flex-[1_1_195px] space-y-2 text-sm">
        <div className="flex flex-wrap items-center justify-between gap-3"><p><bdi className="block text-lg font-extrabold text-slate-950">{label}</bdi>{parent&&<span className="text-xs text-slate-600"> <bdi>{parent}</bdi></span>}</p>
        <YearPicker id="filter-year" vehicle={label} value={year} onChange={onYear} choices={suggested}/>
        </div>
        {coverage.length>0&&requested.length<2&&<div className="space-y-2 border-t border-slate-200 pt-3">
          <p className="text-xs font-semibold text-teal-950">
            {en?'Parts listed by year · all engines':'قطع مسجلة حسب السنة · كل المحركات'}
          </p>
          <div className="flex flex-wrap gap-1.5">
            {coverage.slice(0,10).map(item=><button key={item.year} type="button"
              aria-pressed={item.year===year} disabled={!onYear||item.year===year}
              onClick={()=>onYear?.(item.year)}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-teal-900/15 bg-white px-2.5 text-sm font-bold text-teal-950 enabled:hover:border-teal-700 focus-visible:ring-2 focus-visible:ring-teal-600 aria-pressed:bg-teal-900 aria-pressed:text-white">
              {item.year}<span className="rounded-md bg-teal-50 px-1.5 text-xs text-teal-900">{item.products}</span>
            </button>)}
          </div>
          {!!year&&!sameYear&&<p className="text-xs text-amber-900">
            {en?'No dated catalog listing for this year.':'مفيش قطع مسجلة بتاريخ للسنة دي.'}
          </p>}
        </div>}
        {!!vehicle.providers?.length&&<p className="text-xs leading-5 text-slate-600">
          {en?'Check the year and engine before choosing a part.':'راجع سنة الصنع ونوع المحرك قبل اختيار القطعة.'}
        </p>}
        {!!vehicle.providers?.length&&!!year&&<form action={changeSavedModel}>
          <input type="hidden" name="brand" value={brand}/><input type="hidden" name="model" value={model}/><input type="hidden" name="year" value={year}/>
          <button className="rounded-lg border bg-white px-3 py-2 text-xs font-bold text-teal-900">{en?'Save vehicle':'حفظ العربية في حسابي'}</button>
        </form>}
        {requested.length>1?<div className="mt-3"><p className="text-sm font-bold text-teal-950">{en?'Choose one year to check the parts':'اختار سنة واحدة علشان نراجع القطع'}</p>
          <div className="mt-2 flex flex-wrap gap-2">{requested.map(y=><button type="button" key={y} disabled={!onYear} onClick={()=>onYear?.(y)} className="rounded-lg border bg-white px-4 py-2 font-bold text-teal-900">{y}</button>)}</div>
        </div>:chooseYear?<p className="text-xs text-teal-900">{t("اختر سنة الموديل لعرض أرقام الفلاتر المسجلة في بيانات المجتمع")}</p>:!year&&<p className="text-xs text-teal-900">{en?'Choose your year to narrow the results. Parts may change between model years.':'حدّد سنة الموديل علشان نضيّق النتائج. القطع ممكن تختلف من سنة للتانية.'}</p>}
        {vehicle.groupBrands&&vehicle.groupBrands.length>1&&<details className="text-xs leading-6 text-slate-600">
          <summary className="cursor-pointer font-semibold text-teal-800">{en?'Brands in this group':'ماركات في نفس المجموعة'}</summary>
          <p dir="ltr">{vehicle.groupBrands.join(' · ')}</p>
          <p>{en?'Brands in one group can use different parts. Check the part number below.':'ماركات نفس المجموعة ممكن تستخدم قطع مختلفة. راجع رقم القطعة.'}</p>
        </details>}
        {(years.length>0||generations.length>0||history.length>0)&&<details className="text-xs leading-6 text-slate-600">
          <summary className="cursor-pointer font-semibold text-teal-800">{t("سنوات الموديل والمحركات في المصادر")}</summary>
          {(['Egypt','vPIC','NRCan'] as const).map(origin=>{
            const links=years.filter(y=>y.origin===origin);
            if(!links.length)return null;
            if(origin==='NRCan'){
              const specs=links.find(v=>v.year===year)?.powertrains;
              return <div key={origin} className="mt-2">
                <p>{en?'Canada · NRCan model years':'كندا · سنوات الموديل حسب NRCan'} {links.map(v=><a className="mx-1 underline" key={v.year} href={v.source} target="_blank" rel="noreferrer">{v.year}</a>)}</p>
                {specs?.length&&<p>{en?'Canadian specifications':'المواصفات الكندية'} {year} · <bdi dir="ltr">{specs.join(' / ')}</bdi></p>}
                <a className="underline" target="_blank" rel="noreferrer" href="https://open.canada.ca/en/open-government-licence-canada">Open Government Licence – Canada</a>
              </div>;
            }
            return <p className="mt-2" key={origin}>{origin==='Egypt'?t("إعلانات في مصر"):t("السوق الأمريكي · NHTSA")} {links.map(v=><a key={v.year+v.source} href={v.source} target="_blank" rel="noreferrer" className="mx-1 underline">{v.year}</a>)}</p>;
          })}
          {history.length>0&&<div className="mt-2">
            <p className="font-semibold">{t("محطات في تاريخ الموديل · ليست سنوات توافق")}</p>
            {history.map((h,i)=><a className="block underline" key={i} href={h.source} target="_blank" rel="noreferrer"><bdi>{h.generation} · {h.start}{h.end?'–'+h.end:''} · {h.market.replaceAll('_',' ')}</bdi></a>)}
          </div>}
          {generations.length>0&&<>
            <p className="mt-2 font-semibold">{t("أمثلة لمحركات الجيل")} {year?t("حسب نطاق سنة ")+year:''}</p>
            <ul dir="ltr" className="max-h-44 overflow-y-auto text-left">{generations.map((g,i)=><li key={i}>{g.generation} · {g.start}–{g.end??'?'} · {g.label}</li>)}</ul>
            <p dir="ltr"><a href="https://github.com/gor3a/vehicle-makes-models" target="_blank" rel="noreferrer" className="underline">vehicle-makes-models · autoevolution.com</a> · <a href="https://opendatacommons.org/licenses/odbl/1-0/" target="_blank" rel="noreferrer" className="underline">ODbL 1.0</a></p>
          </>}
          <p className="mt-2">{t("السنوات دي تخص المصدر أو الجيل. توافر المحرك في مصر وتوافق القطعة محتاجين مراجعة منفصلة.")}</p>
        </details>}
      </div>
    </aside>
  );
}

export function VehicleChoices({options,brand,term,locked,search,family}:{
  family?:import('@/lib/search/intent').Intent['family'];
  options:string[];brand:string|null;term:string;locked:boolean;search:(q:string)=>void
}){
  const en=useEnglish();
  function choose(option:string){
    if(/\bg2\b/i.test(term))return search(term.replace(/\bg2\b/i,'Jetour'));
    if(brand==='MG'&&/^MG\d/i.test(option)){
      return search(term.replace(/(^|\s)(?:mg|[أإا]م\s*جي)(?=\s|$)/i,(_,prefix)=>prefix+option));
    }
    const name=brand&&option.toLowerCase().startsWith(brand.toLowerCase()+' ')?option.slice(brand.length+1):option;
    search(term+' '+name);
  }
  if(brand==='VGV'&&family?.length)return <div className="mt-3">
    <p className="text-sm leading-6">{en?'Counts cover all parts and years. Choose the exact badge on your vehicle.':'الأعداد لكل القطع والسنين. اختار الاسم المكتوب على عربيتك بالضبط.'}</p>
    <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
     {family.map(({model,dated,regional})=><button type="button" key={model} disabled={locked} onClick={()=>choose(model)}
       className="min-h-20 rounded-xl border bg-white p-3 text-start hover:border-teal-600 focus-visible:ring-2 focus-visible:ring-teal-700">
       <bdi className="block font-bold text-teal-950">{vehicleLabel('VGV',model).replace(/PRO/g,'Pro')}</bdi>
       <span className="text-xs text-slate-600">{dated||regional?
         (en?dated+' dated · '+regional+' undated':dated+' بتاريخ · '+regional+' بدون تاريخ'):
         (en?'Model only':'اسم الموديل فقط')}</span>
     </button>)}
    </div>
  </div>;
  return <>
    <div className="mt-3 flex flex-wrap gap-2">
      {options.slice(0,8).map(option=><button key={option} type="button"
        className="rounded-full border bg-white px-3 py-2 text-sm hover:border-teal-700 focus-visible:ring-2 focus-visible:ring-teal-700"
        disabled={locked} onClick={()=>choose(option)}><bdi>{option}</bdi></button>)}
    </div>
    {options.length>8&&<label className="mt-4 block text-sm">
      {en?'All models':'كل الموديلات'} · {options.length}
      <select value="" disabled={locked} onChange={e=>choose(e.target.value)}
        className="mt-1 block w-full min-w-0 max-w-full rounded-xl border bg-white p-3">
        <option value="" disabled>{en?'Choose a model':'اختار الموديل'}</option>
        {[...options].sort((a,b)=>a.localeCompare(b,'en',{numeric:true})).map(option=>
          <option value={option} key={option}>{option}</option>)}
      </select>
    </label>}
  </>;
}
