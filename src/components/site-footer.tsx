import {getText} from "@/lib/locale";
import Link from 'next/link';
export async function SiteFooter(){
  const t=await getText();
  return <footer className="mt-auto"><div className="mx-auto flex w-full max-w-7xl flex-wrap items-center justify-between gap-4 px-5 py-6 text-xs text-slate-500 sm:px-10"><p>{t("CarzBot · محرك بحث قطع غيار السيارات")}</p><Link href="/privacy" className="hover:underline">{t("الخصوصية والبيانات")}</Link></div></footer>}
