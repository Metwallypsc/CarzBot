"use client";
import {useText} from "@/components/language";
import {cdnImageUrl} from '@/lib/media-cdn';
import {ZoomPhoto} from './zoom-photo';

// Only a specific maker and exact printed number may select these originals.
export function PartPhoto({maker,mpn,detail=false}:{maker?:string|null;mpn:string;detail?:boolean}){
  const t=useText();

  if(maker!=='NGK'||mpn!=='BKR6E')return null;
  return <figure className="mt-4 flex flex-wrap items-center gap-4 rounded-xl bg-slate-50 p-3">
    <div className="flex gap-2">
      {['ngk-bkr6e-code','ngk-bkr6e'].map((file,i)=><ZoomPhoto credit="Slcreza · CC BY-SA 4.0 · Wikimedia Commons" key={file} src={cdnImageUrl('/parts/'+file+'.jpg')}
        alt={i?t("بوجيه NGK BKR6E من جهة العلامة"):t("رقم BKR6E المطبوع على البوجيه")}
        width={detail?132:74} height={detail?235:132} className="rounded-lg object-contain"/>)}
    </div>
    <figcaption className="max-w-xs text-xs leading-6 text-slate-600">
      <p className="font-bold text-slate-950"><bdi>NGK BKR6E</bdi> {t("· صورتان لنفس نوع البوجيه")}</p>
      <p>{t("عينة مستعملة للتعرّف على رقم القطعة فقط.")}</p>
      <p dir="ltr">Slcreza · <a className="underline" target="_blank" rel="noreferrer" href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a> · Wikimedia Commons</p>
      <a className="underline" target="_blank" rel="noreferrer" href="https://commons.wikimedia.org/wiki/File:Spark_Plug_20180205_110424.jpg">{t("صورة الرقم")}</a> · <a className="underline" target="_blank" rel="noreferrer" href="https://commons.wikimedia.org/wiki/File:Spark_Plug_20180205_110413.jpg">{t("صورة العلامة")}</a>
    </figcaption>
  </figure>;
}
