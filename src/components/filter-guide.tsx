"use client";
import {useId} from 'react';
import {useEnglish,useText} from './language';
import {CATEGORY} from '@/lib/search/intent';

const guide={
 air_filter:['Engine intake','هوا داخل للموتور'],
 oil_filter:['Engine oil','زيت الموتور'],
 cabin_filter:['Air inside the car','هوا التكييف والصالون'],
 fuel_filter:['Fuel supply','البنزين الواصل للموتور']
};

// Original category illustrations only. No dimensions or model-specific identity.
export function FilterIllustration({category}:{category:string}){
 const uid=useId().replace(/:/g,'');
 if(!Object.hasOwn(guide,category))return null;
 const oil=category==='oil_filter',fuel=category==='fuel_filter',air=category==='air_filter';
 const shade=(id:string)=>'url(#'+uid+id+')';
 return <svg aria-hidden="true" viewBox="0 0 144 100" className="h-full w-full">
  <defs>
   <linearGradient id={uid+'metal'}>
    <stop stopColor="#61767d"/><stop offset=".2" stopColor="#ccd9dc"/><stop offset=".36" stopColor="#fff"/>
    <stop offset=".64" stopColor="#b0c1c5"/><stop offset="1" stopColor="#4a6068"/>
   </linearGradient>
   <linearGradient id={uid+'body'}>
    <stop stopColor="#092d31"/><stop offset=".23" stopColor="#24665f"/><stop offset=".41" stopColor="#448b7a"/>
    <stop offset=".72" stopColor="#134340"/><stop offset="1" stopColor="#061f27"/>
   </linearGradient>
   <linearGradient id={uid+'paper'} x2="0" y2="1">
    <stop stopColor={air?'#fff1c7':'#fff'}/><stop offset="1" stopColor={air?'#d58e40':'#98abb2'}/>
   </linearGradient>
   <radialGradient id={uid+'shadow'}><stop stopColor="#092e34" stopOpacity=".24"/><stop offset="1" stopColor="#092e34" stopOpacity="0"/></radialGradient>
  </defs>
  <ellipse cx="74" cy="84" rx="62" ry="12" fill={shade('shadow')}/>
  {air||category==='cabin_filter'?<g transform="translate(72 48) scale(.99 .58) rotate(-30)">
   <rect x="-62" y="-44" width="113" height="88" rx="6" transform="translate(-9 21)" fill={air?'#893b20':'#5c767c'}/>
   <path d="M-56 43h112L44 65H-68Z" fill={air?'#ac4c22':'#849ba2'}/>
   <path d="M-56 -43l-12 22v83l12 -19Z" fill={air?'#db6a31':'#bccbd0'}/>
   <rect x="-57" y="-45" width="114" height="90" rx="5" fill={air?'#f68945':'#dae4e8'} stroke={air?'#af5025':'#859fa5'} strokeWidth="2"/>
   <rect x="-51" y="-38" width="102" height="76" fill={air?'#8d491a':'#668087'}/>
   {Array.from({length:15},(_,i)=><rect key={i} x="-50" y={-38+i*5} width="100" height="4.5" fill={shade('paper')}/>)}
   {air&&<path d="M-21 -38v76M21 -38v76" stroke="#fae2ac" strokeWidth="3"/>}
  </g>:<g transform={fuel?'translate(72 50) rotate(55) scale(.82) translate(-72 -50)':''}>
    {fuel&&<rect x="67" y="-11" width="10" height="122" rx="2" fill={shade('metal')}/>}
    <path d="M41 26v46c0 20 62 20 62 0V26" fill={shade(oil?'body':'metal')}/>
    <rect x="39" y="22" width="66" height="10" rx="5" fill={shade('metal')}/>
    <ellipse cx="72" cy="25" rx="33" ry="14" fill={shade('metal')} stroke="#45565b" strokeWidth="1.5"/>
    <ellipse cx="72" cy="25" rx="26" ry="10" fill="none" stroke="#213033" strokeWidth="3"/>
    <ellipse cx="72" cy="25" rx="8" ry="4" fill="#0f2529"/>
    {oil?<>
      {[0,1,2,3,4,5,6,7].map(i=><ellipse key={i} cx={72+18*Math.cos(i*Math.PI/4)} cy={25+7*Math.sin(i*Math.PI/4)} rx="3" ry="1.8" fill="#394c51"/>)}
      <path d="M42 47Q72 62 102 47M42 52Q72 67 102 52" stroke="#d1ede2" strokeWidth="2.5" opacity=".75" fill="none"/>
    </>:<><rect x="67" y="-10" width="10" height="35" rx="2" fill={shade('metal')}/><path d="M41 62q31 15 62 0" stroke="#657780" fill="none" strokeWidth="4"/></>}
  </g>}
 </svg>;
}

export function FilterGuide({
  choose,
  vehicleLabel,
}: {
  choose: (part: string, category: string) => void;
  vehicleLabel?: string | null;
}){
 const en=useEnglish(),t=useText();
 return <div className="mt-3 rounded-3xl border border-teal-100 bg-white p-5 shadow-sm">
   <h3 className="text-base font-black text-slate-950">
     {vehicleLabel
       ? en
         ? <>Which filter do you need for <bdi dir="ltr">{vehicleLabel}</bdi>?</>
         : <>تقصد أنهي فلتر لـ <bdi dir="ltr">{vehicleLabel}</bdi>؟</>
       : en ? 'Which filter do you mean?' : 'تقصد أنهي فلتر؟'}
   </h3>
   <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
    {Object.entries(guide).map(([key,descriptions])=><button type="button" key={key} onClick={()=>choose(t(CATEGORY[key].label),key)}
       className="cb-pill rounded-2xl border border-slate-200 bg-slate-50 p-3 text-center transition hover:border-teal-600 hover:bg-teal-50 focus-visible:outline-teal-700">
      <span className="mx-auto block h-20"><FilterIllustration category={key}/></span>
      <span className="mt-1 block text-sm font-extrabold text-teal-950">{t(CATEGORY[key].label)}</span>
      <span className="block text-xs leading-5 text-slate-600">{descriptions[en?0:1]}</span>
    </button>)}
   </div>
   <p className="mt-2.5 text-xs leading-5 text-slate-500">
     {vehicleLabel
       ? en
         ? <>Pick the filter type above to show verified parts for <bdi dir="ltr">{vehicleLabel}</bdi> immediately.</>
         : <>اختار نوع الفلتر فوق وهتظهرلك القطع الموثّقة لعربيتك <bdi dir="ltr">{vehicleLabel}</bdi> فوراً.</>
       : en
         ? 'Pick the filter type first — next we will ask for your car brand and model.'
         : 'اختار نوع الفلتر الأول — وبعدها هنطلب منك براند وموديل عربيتك.'}
   </p>
 </div>;
}
