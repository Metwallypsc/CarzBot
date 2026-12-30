import Link from 'next/link';
import { ArrowUpRight, CheckCircle2, Clock, Layers, Link2, Search, ShieldCheck, Sparkles, Users } from 'lucide-react';
import { getEnglish } from '@/lib/locale';
import { cdnImageUrl } from '@/lib/media-cdn';
import { arFamilies, arModels, arParts } from '@/lib/arabic-plural';
import { listAllFamiliesLive } from '@/lib/search/families/live-catalog';

const COMING_SOON_FAMILIES = [
  { slug: 'bmw-mini', nameEn: 'BMW & MINI', nameAr: 'بي إم دبليو وميني', brands: ['BMW', 'MINI'] },
  { slug: 'mercedes', nameEn: 'Mercedes-Benz', nameAr: 'مرسيدس-بنز', brands: ['Mercedes-Benz'] },
  { slug: 'ford', nameEn: 'Ford', nameAr: 'فورد', brands: ['Ford'] },
  { slug: 'mazda-subaru', nameEn: 'Mazda & Subaru', nameAr: 'مازدا وسوبارو', brands: ['Mazda', 'Subaru'] },
] as const;

export const dynamic = 'force-dynamic';

export const metadata = {
  title: 'Car Families & Platform Replacement Hub | CarzBot',
  description:
    'Explore all 14 complete Egypt Master Car Families — Hyundai & Kia, VW/Skoda/SEAT/Audi, Chevrolet, Fiat & Alfa Romeo, Peugeot/Citroën/Opel, Toyota & Lexus, Nissan & Renault, Chery & Jetour, Geely, MG/SAIC, BYD/Changan/Haval/BAIC, Mitsubishi & Suzuki, Honda, and Sinotruk VGV.',
};

export default async function FamiliesHubPage() {
  const [en, families] = await Promise.all([getEnglish(), listAllFamiliesLive()]);

  return (
    <div className="mx-auto w-full min-w-0 max-w-7xl px-4 py-8 sm:px-8 sm:py-10">
      {/* Crystal-Clear Hero explaining WHY Car Families matter */}
      <header className="cb-fade-up relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#0e3834] via-[#145049] to-[#1e7469] p-6 text-white shadow-md sm:p-9">
        <div className="relative z-10 flex flex-wrap items-start justify-between gap-6">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-bold text-teal-100">
              <Sparkles size={14} aria-hidden />
              {en
                ? `${families.filter(f => f.isMasterDb).length} Interconnected Egypt Master Families`
                : `${arFamilies(families.filter(f => f.isMasterDb).length)} رئيسية شاملة ومتصلة في مصر`}
            </span>
            <h1 className="mt-3 text-2xl font-black tracking-tight sm:text-4xl">
              {en ? 'Car Families & Shared Parts' : 'عائلات السيارات والقطع المشتركة'}
            </h1>
            <p className="mt-2 text-sm leading-6 text-teal-50/95 sm:text-base">
              {en
                ? 'Sister brands from the same automotive group (like Hyundai & Kia, VW/Audi/Skoda, Chery & Jetour, or VGV models) share engines, platforms, and spare parts. Pick your family below to browse real models and clean replacement tables.'
                : 'العربيات اللي من نفس المجموعة الأم (زي هيونداي وكيا، أو فولكس وأودي وسكودا، أو شيري وجيتور، أو نيسان ورينو، أو موديلات VGV) بتتبني على نفس المنصة وبتشارك نفس قطع الغيار. اختار عائلتك وهتلاقي الموديلات والبدائل في جدول بسيط.'}
            </p>
          </div>
          <Link
            href="/"
            className="cb-pill inline-flex items-center gap-2 rounded-2xl bg-white px-4 py-2.5 text-sm font-extrabold text-[#103f39] shadow-xs hover:bg-teal-50"
          >
            <Search size={16} aria-hidden />
            {en ? 'Quick Search' : 'البحث السريع'}
          </Link>
        </div>

        {/* 3 crisp pillars answering "Why Families?" in 5 seconds */}
        <div className="relative z-10 mt-6 grid gap-3 border-t border-white/15 pt-5 sm:grid-cols-3">
          <div className="rounded-2xl bg-white/10 p-3.5 backdrop-blur-xs">
            <p className="flex items-center gap-1.5 text-xs font-black text-teal-100">
              <Layers size={14} aria-hidden />
              {en ? '1. Same Platform = Same Parts' : '١. نفس المنصة = نفس القطع'}
            </p>
            <p className="mt-1 text-xs leading-5 text-white/85">
              {en
                ? 'Group sister brands together so you immediately spot parts shared across models.'
                : 'بنجمع الماركات الشقيقة مع بعض عشان تشوف فوراً القطع المشتركة بينها.'}
            </p>
          </div>
          <div className="rounded-2xl bg-white/10 p-3.5 backdrop-blur-xs">
            <p className="flex items-center gap-1.5 text-xs font-black text-teal-100">
              <ShieldCheck size={14} aria-hidden />
              {en ? '2. Simple 3-Column Alternatives' : '٢. جدول بدائل بسيط من ٣ أعمدة'}
            </p>
            <p className="mt-1 text-xs leading-5 text-white/85">
              {en
                ? 'Brand · Model · Year without confusing OEM clutter (mechanic numbers stay one click away).'
                : 'البراند · الموديل · السنة بدون تعقيد أو أرقام تتوهك (والأرقام الفنية موجودة بضغطة لو احتجتها).'}
            </p>
          </div>
          <div className="rounded-2xl bg-white/10 p-3.5 backdrop-blur-xs">
            <p className="flex items-center gap-1.5 text-xs font-black text-teal-100">
              <CheckCircle2 size={14} aria-hidden />
              {en ? '3. Every Family Works Live' : '٣. كل عائلة شغالة فعلياً'}
            </p>
            <p className="mt-1 text-xs leading-5 text-white/85">
              {en
                ? 'Every card below opens a live multi-model catalog connected directly to CarzBot’s verified database.'
                : 'كل عائلة تحت بتفتح دليلها الخاص مباشرةً من قاعدة بيانات CarzBot الموثّقة.'}
            </p>
          </div>
        </div>
      </header>

      {/* Multi-Brand Working Family Grid (ZERO dead redirects or coming-soon cards!) */}
      <section className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {families.map(item => (
          <Link
            key={item.slug}
            href={`/families/${item.slug}`}
            className="cb-card group flex flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xs"
          >
            <div className="relative h-44 w-full overflow-hidden bg-slate-100">
              {item.photo ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={cdnImageUrl(item.photo.src)}
                  alt={en ? item.nameEn : item.nameAr}
                  loading="lazy"
                  className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                />
              ) : (
                <div className={`h-full w-full bg-gradient-to-br ${item.accent}`} />
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-slate-950/15 to-transparent" />
              <span className="absolute start-3 top-3 rounded-full bg-white/90 px-2.5 py-1 text-[11px] font-extrabold text-slate-900 backdrop-blur-xs">
                {en ? item.originEn : item.originAr}
              </span>
              {item.hasOwnerReports ? (
                <span className="absolute end-3 top-3 inline-flex items-center gap-1 rounded-full bg-emerald-600 px-2.5 py-1 text-[11px] font-extrabold text-white shadow-xs">
                  <Users size={12} aria-hidden />
                  {en ? 'Master + Owners' : 'دليل شامل + تجارب'}
                </span>
              ) : item.isMasterDb ? (
                <span className="absolute end-3 top-3 inline-flex items-center gap-1 rounded-full bg-emerald-700/95 px-2.5 py-1 text-[11px] font-extrabold text-white shadow-xs backdrop-blur-xs">
                  <CheckCircle2 size={12} aria-hidden />
                  {en ? 'Egypt Master DB' : 'دليل مصر الشامل'}
                </span>
              ) : (
                <span className="absolute end-3 top-3 inline-flex items-center gap-1 rounded-full bg-[#103f39]/90 px-2.5 py-1 text-[11px] font-extrabold text-white backdrop-blur-xs">
                  <CheckCircle2 size={12} aria-hidden />
                  {en ? 'Live Family' : 'دليل شغال'}
                </span>
              )}
              <div className="absolute inset-x-4 bottom-3 text-white">
                <h2 className="text-xl font-black leading-tight">
                  {en ? item.nameEn : item.nameAr}
                </h2>
                <p className="mt-0.5 line-clamp-1 text-[11px] text-teal-100/95">
                  {en ? item.platformEn : item.platformAr}
                </p>
              </div>
            </div>

            <div className="flex flex-1 flex-col justify-between p-4">
              <div className="space-y-2">
                <div className="flex flex-wrap gap-1.5">
                  {item.brands.map(b => (
                    <span
                      key={b}
                      dir="ltr"
                      className="rounded-lg bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-700"
                    >
                      {b}
                    </span>
                  ))}
                </div>
                <p className="line-clamp-1 text-xs font-medium text-slate-500" dir="ltr">
                  {item.modelsPreview}
                </p>
                {item.connectedFamilies.length > 0 && (
                  <p className="inline-flex items-center gap-1 text-[11px] font-bold text-teal-800">
                    <Link2 size={12} aria-hidden />
                    {en
                      ? `Connected to ${item.connectedFamilies.length} other families`
                      : `متصلة بـ ${arFamilies(item.connectedFamilies.length)} تانية`}
                  </p>
                )}
              </div>

              <div className="mt-4 flex items-center justify-between gap-2 border-t border-slate-100 pt-3">
                <span className="text-xs font-bold text-teal-800">
                  {item.stats.models > 0
                    ? en
                      ? `${item.stats.models} models · ${item.stats.partGroups} parts`
                      : `${arModels(item.stats.models)} · ${arParts(item.stats.partGroups)} موثّقة`
                    : en
                      ? 'Explore shared platform'
                      : 'استعرض المنصة والبدائل'}
                </span>
                <span className="inline-flex items-center gap-1 text-xs font-extrabold text-[#103f39] transition group-hover:translate-x-0.5">
                  {en ? 'Open Family' : 'افتح العائلة'}
                  <ArrowUpRight size={14} aria-hidden />
                </span>
              </div>
            </div>
          </Link>
        ))}
      </section>

      {/* Honest Coming-Soon Families (strictly separated from the 14 active verified families) */}
      <section className="mt-10 rounded-3xl border border-slate-200/90 bg-slate-50/70 p-5 sm:p-6" aria-label={en ? 'Coming soon car families' : 'عائلات قريباً'}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-base font-black text-slate-900">
            <Clock size={17} className="text-teal-700" aria-hidden />
            {en ? 'Coming Soon — Under Verification' : 'قريباً — جاري المراجعة والتوثيق'}
          </h2>
          <span className="rounded-full bg-white px-3 py-1 text-xs font-bold text-slate-600 ring-1 ring-slate-200">
            {en ? `${COMING_SOON_FAMILIES.length} families in verification` : `${arFamilies(COMING_SOON_FAMILIES.length)} تحت التوثيق`}
          </span>
        </div>
        <p className="mt-1.5 text-xs leading-5 text-slate-600">
          {en
            ? 'We only activate a family after independent 2-source verification of core Egypt service parts (oil, air, cabin, spark, and brakes).'
            : 'لا نُفعّل أي عائلة إلا بعد التوثيق المزدوج من مصدرين معتمدين لقطع الصيانة الأساسية في مصر (فلاتر وبوجيهات وفرامل).'}
        </p>
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {COMING_SOON_FAMILIES.map(cs => (
            <div key={cs.slug} className="rounded-2xl border border-dashed border-slate-300 bg-white/80 p-3.5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-extrabold text-slate-800">{en ? cs.nameEn : cs.nameAr}</p>
                <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-extrabold text-amber-800 ring-1 ring-amber-200/80">
                  {en ? 'Coming Soon' : 'قريباً'}
                </span>
              </div>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {cs.brands.map(b => (
                  <bdi key={b} dir="ltr" className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-600">
                    {b}
                  </bdi>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
