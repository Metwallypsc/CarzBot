'use client';

import Link from 'next/link';
import {useEnglish,useText} from './language';
import {ResultFeedback,type Vote} from './result-feedback';
import {CATEGORY,type RegionalReference} from '@/lib/search/intent';

const descriptions:Record<string,string>={
 'Front driver arm and blade':'المساحة الأمامية بذراعها · ناحية السائق',
 'Front passenger arm and blade':'المساحة الأمامية بذراعها · ناحية الراكب',
 'Rear assembly':'طقم المساحة الخلفية',
 'Front axle kit (4)':'طقم أمامي كامل (٤ قطع)',
 'Rear axle kit (4)':'طقم خلفي كامل (٤ قطع)',
 'Front inner left':'أمامي داخلي شمال','Front inner right':'أمامي داخلي يمين','Front outer':'أمامي خارجي',
 'Rear inner left':'خلفي داخلي شمال','Rear inner right':'خلفي داخلي يمين','Rear outer':'خلفي خارجي',
 'Front disc':'طنبورة أمامية','Rear disc':'طنبورة خلفية',
 'Oil drain bolt':'مسمار تصريف الزيت','Drain bolt washer':'وردة مسمار التصريف',
 'Air filter element':'عنصر فلتر الهواء','With bracket':'بالحامل','Drain plug':'طبة تصريف',
 'AT':'فتيس أوتوماتيك','MT':'فتيس مانيوال','AT · M8':'أوتوماتيك · M8','AT · M18':'أوتوماتيك · M18'
};

type Entry=RegionalReference & {eventId?:string|null;vote?:Vote};

export function RegionalParts({entries,yearSelected}:{entries:Entry[];yearSelected:boolean}){
 const en=useEnglish(),t=useText();
 if(!entries.length)return null;
 const groups=new Map<string,Entry[]>();
 for(const entry of entries)groups.set(entry.category,[...(groups.get(entry.category)??[]),entry]);
 const brakes=entries.some(e=>e.category.startsWith('brake_'));
 const single=groups.size===1;
 return <section className="rounded-2xl border border-amber-200 bg-amber-50/50 p-4 text-slate-900" data-regional>
   <h3 className="font-bold">{en?'VGV Russia · Model references only':'كتالوج VGV روسيا · أرقام حسب الموديل فقط'}</h3>
   <p className="my-2 text-sm leading-6 text-amber-950">
     {yearSelected&&(en?'No year match is implied. ':'الأرقام دي مش تأكيد للسنة المختارة. ')}
     {en?'The source omits the year and engine. Check the original number and VIN with the dealer for Egyptian specifications.':'المصدر مفيهوش سنة أو كود محرك. طابق رقم القطعة الأصلي ورقم الشاسيه مع الوكيل للنسخة المصرية.'}
   </p>
   {brakes&&<p className="mb-2 text-sm font-semibold text-amber-950">{en?'Brake numbers are for identification only. Have a qualified workshop verify the axle, side and kit before purchase.':'أرقام الفرامل للتعريف فقط. راجع المحور والناحية ومكونات الطقم مع مركز متخصص قبل الشراء.'}</p>}
   <div className="divide-y rounded-xl border bg-white px-3">
    {[...groups.entries()].sort(([a],[b])=>a.localeCompare(b)).map(([category,items])=>
     <details key={category} open={single||undefined}>
      <summary className="cursor-pointer py-3 text-sm font-bold">{t(CATEGORY[category]?.label??category)} <span className="text-slate-500">({items.length})</span></summary>
      {items.map(entry=>{
       const description=en?entry.qualifier:descriptions[entry.qualifier]??(entry.qualifier.includes('HND')?entry.qualifier:'');
       return <div key={entry.id} className="border-t py-3 text-sm">
        <Link href={'/parts/'+encodeURIComponent(entry.id)} className="flex flex-wrap items-center justify-between gap-2 font-bold text-teal-900 hover:underline">
          <bdi dir="ltr" className="rounded-lg bg-teal-50 px-2 py-1">{entry.mpn} ↗</bdi>
          <span>{description}</span>
        </Link>
        <p className="mt-1 text-xs leading-6 text-slate-600">{en?'Listed for':'مذكور مع'} <bdi dir="ltr">{entry.models.join(' · ')}</bdi></p>
        {entry.eventId&&<ResultFeedback key={entry.eventId+entry.id} initialVote={entry.vote} eventId={entry.eventId} resultId={entry.id}/>}
       </div>;
      })}
     </details>)}
   </div>
   <a className="mt-3 inline-block text-sm font-bold text-teal-900 underline" href="https://vgvmotor.ru/parts/" target="_blank" rel="noreferrer">{en?'View VGV source':'راجع كتالوج VGV'} ↗</a>
 </section>;
}
