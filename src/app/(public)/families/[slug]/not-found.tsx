import Link from 'next/link';
import { getEnglish } from '@/lib/locale';

export default async function FamilyNotFound() {
  const en = await getEnglish();
  return (
    <section className="mx-auto w-full max-w-lg space-y-4 px-5 py-14 text-center">
      <p className="font-mono text-xs font-extrabold tracking-widest text-teal-700">404</p>
      <h1 className="text-2xl font-black text-slate-950">
        {en ? 'Car family not available yet' : 'عائلة السيارات دي غير متاحة حالياً'}
      </h1>
      <p className="text-sm leading-6 text-slate-600">
        {en
          ? 'This car family is not published in the active Egypt catalog yet, or the link has moved.'
          : 'عائلة السيارات دي لسه ما اتنشرتش في الكتالوج المصري المعتمد أو الرابط اتغيّر.'}
      </p>
      <div className="flex flex-wrap justify-center gap-3 pt-2">
        <Link
          href="/families"
          className="rounded-xl bg-[#103f39] px-5 py-2.5 text-sm font-extrabold text-white transition hover:bg-teal-800"
        >
          {en ? 'Browse active car families' : 'تصفح عائلات السيارات المتاحة'}
        </Link>
        <Link
          href="/"
          className="rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-bold text-slate-700 hover:bg-slate-50"
        >
          {en ? 'Back to search' : 'العودة للبحث'}
        </Link>
      </div>
    </section>
  );
}
