"use client";
import {useText} from "@/components/language";
export default function ErrorPage({reset}:{reset:()=>void}){
  const t=useText();
  return <section className="mx-auto w-full max-w-lg space-y-4 p-8"><h1 className="text-2xl font-bold">{t("الموقع غير متاح مؤقتًا")}</h1><p>{t("تعذر تحميل البيانات. ده لا يعني عدم وجود القطعة.")}</p><button className="rounded-lg border px-4 py-2" onClick={reset}>{t("إعادة المحاولة")}</button></section>}
