import {getEnglish} from "@/lib/locale";
import Link from 'next/link';
import { Measurement } from './measurement';

export async function SiteFooter(){
  const en=await getEnglish();
  return (
    <footer className="mt-auto border-t border-slate-100/90">
      <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-6 text-xs text-slate-500 sm:px-8">
        <p className="font-medium text-slate-500">
          {en ? 'CarzBot · Smart Car Parts Search' : 'CarzBot · ابحث عن قطعة عربيتك بسهولة'}
        </p>
        <nav className="flex flex-wrap items-center gap-x-4 gap-y-2" aria-label={en?'Secondary links':'روابط إضافية'}>
          <Link href="/families" className="font-semibold text-slate-600 transition hover:text-teal-900 hover:underline">
            {en ? 'Car Families' : 'عائلات السيارات'}
          </Link>
          <Link href="/ev" className="font-semibold text-slate-600 transition hover:text-teal-900 hover:underline">
            {en ? 'Electric & Hybrid' : 'الكهرباء والهايبرد'}
          </Link>
          <Link href="/vin" className="font-semibold text-slate-600 transition hover:text-teal-900 hover:underline">
            {en ? 'VIN Tool (Mechanics)' : 'فحص الشاسيه (للفنيين)'}
          </Link>
          <Link href="/contribute" className="font-semibold text-teal-800 transition hover:text-teal-950 hover:underline">
            {en ? 'Share a Tested Part' : 'شارك بديل مجرّب'}
          </Link>
          <Link href="/privacy" className="transition hover:text-teal-900 hover:underline">
            {en ? 'Privacy' : 'الخصوصية'}
          </Link>
          <Measurement en={en} />
        </nav>
      </div>
    </footer>
  );
}
