import {getText} from "@/lib/locale";
import Link from 'next/link';
export async function SiteFooter(){
  const t=await getText();
  return <footer className="mt-auto"><div className="mx-auto flex w-full max-w-7xl flex-wrap items-center justify-between gap-4 px-5 py-6 text-xs text-slate-500 sm:px-10"><p>{t("CarzBot · محرك بحث قطع غيار السيارات")}</p><span dir="ltr">Vehicle data by <a href="https://vehiclesdb.com" target="_blank" rel="noreferrer" className="font-semibold underline">VehiclesDB</a> · <a href="https://creativecommons.org/licenses/by/4.0/" className="underline" target="_blank" rel="noreferrer">CC BY 4.0</a></span><Link href="/privacy" className="hover:underline">{t("الخصوصية والبيانات")}</Link></div></footer>}
