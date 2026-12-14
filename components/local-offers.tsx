"use client";
import {useText} from "@/components/language";
import {useState} from 'react';
import type {Offer} from '@/lib/search/research-preview';
export function LocalOffers({offers}:{offers:Offer[]}){
  const t=useText();

 const [district,setDistrict]=useState('');
 const areas=[...new Set(offers.map(o=>o.district))];
 return <section aria-label={t("عروض الموزّعين")} className="mt-4 space-y-3 rounded-xl border border-teal-100 bg-teal-50/40 p-4 text-sm">
  <div className="flex flex-wrap items-center justify-between gap-2">
    <h4 className="font-bold text-teal-950">{t("عروض الموزّعين")}</h4>
    {areas.length>1&&<select aria-label={t("منطقة البيع")} className="max-w-full rounded-lg border bg-white px-3 py-2" value={district} onChange={e=>setDistrict(e.target.value)}>
      <option value="">{t("كل المناطق")}</option>{areas.map(area=><option key={area}>{area}</option>)}
    </select>}
  </div>
  {offers.filter(o=>!district||o.district===district).map((o,i)=><div key={i} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white p-3">
    <div className="break-words"><b>{o.name}</b> · {o.district} {o.sponsored&&<span className="rounded-md bg-amber-100 px-2 text-xs text-amber-950">{t("إعلان ممول")}</span>}
    <p className="text-xs text-slate-600">{o.available?t("متوفر"):t("بالطلب")} {t("· حتى")} <bdi>{o.expiresAt.slice(0,10)}</bdi></p></div>
    <strong>{o.price.toLocaleString('en-US')} {t("ج.م")}</strong>
    {o.phone&&<a href={'tel:'+o.phone} className="text-teal-900 underline">{t("اتصل بالموزّع")}</a>}
  </div>)}
  <p className="text-xs text-slate-600">{t("العروض من الموزّعين. تأكد من السعر والتوافق قبل الشراء.")}</p>
 </section>
}
