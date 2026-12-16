import Link from 'next/link';
import { ArrowUpRight, CheckCircle2, Layers, Search, Sparkles } from 'lucide-react';
import { getEnglish } from '@/lib/locale';
import { listFamilies } from '@/lib/search/families';
import vehiclePhotos from '@/lib/search/vehicle-photos.json';
import type { PhotoCredit } from '@/lib/search/families/types';

export const metadata = {
  title: 'Car Families & Replacement Catalog | CarzBot',
  description:
    'Explore CarzBot car families — browse visual model catalogs, aftermarket part replacements, and cross-brand compatibility across European, Chinese, Asian & American vehicles.',
};

type ShowcaseFamily = {
  slug: string;
  nameEn: string;
  nameAr: string;
  originEn: string;
  originAr: string;
  modelsPreview: string;
  photoSlug: string;
  searchQuery: string;
  accent: string;
};

const ALL_FAMILIES: ShowcaseFamily[] = [
  {
    slug: 'jetour',
    nameEn: 'Jetour Family',
    nameAr: 'عائلة جيتور',
    originEn: 'Chinese SUVs',
    originAr: 'SUV صينية',
    modelsPreview: 'Dashing · X70 · X70 Plus · X90',
    photoSlug: 'jetour-dashing',
    searchQuery: 'Jetour Dashing',
    accent: 'from-sky-600 to-teal-700',
  },
  {
    slug: 'mg',
    nameEn: 'MG (SAIC) Family',
    nameAr: 'عائلة إم جي',
    originEn: 'SAIC · Global',
    originAr: 'إم جي · سايك',
    modelsPreview: 'MG5 · MG6 · ZS · HS · One · RX5',
    photoSlug: 'mg-one',
    searchQuery: 'MG5',
    accent: 'from-rose-600 to-red-700',
  },
  {
    slug: 'chery',
    nameEn: 'Chery Family',
    nameAr: 'عائلة شيري',
    originEn: 'Chinese Sedans & SUVs',
    originAr: 'سيدان و SUV',
    modelsPreview: 'Arrizo 5 · Tiggo 4 · Tiggo 7 · Tiggo 8',
    photoSlug: 'chery-tiggo-7',
    searchQuery: 'Chery Arrizo 5',
    accent: 'from-amber-600 to-orange-700',
  },
  {
    slug: 'vgv',
    nameEn: 'Sinotruk VGV Family',
    nameAr: 'عائلة سينوتراك VGV',
    originEn: 'SUVs & Pickups',
    originAr: 'SUV وبيك أب',
    modelsPreview: 'U70 · U70 Pro · U70 Plus · U75 Plus · VX7 · Bolden',
    photoSlug: 'vgv-u75-plus',
    searchQuery: 'VGV U75 Plus',
    accent: 'from-teal-700 to-emerald-800',
  },
  {
    slug: 'vag',
    nameEn: 'Volkswagen & Audi',
    nameAr: 'فولكس فاجن وأودي',
    originEn: 'European Group',
    originAr: 'المجموعة الأوروبية',
    modelsPreview: 'Golf VII · Tiguan · Passat · Audi A1 · A3 · A4 · Q5',
    photoSlug: 'volkswagen-golf-vii',
    searchQuery: 'Volkswagen Golf VII',
    accent: 'from-indigo-600 to-blue-800',
  },
  {
    slug: 'hyundai-kia',
    nameEn: 'Hyundai & Kia',
    nameAr: 'هيونداي وكيا',
    originEn: 'Korean Group',
    originAr: 'المجموعة الكورية',
    modelsPreview: 'Elantra · Tucson · Accent · Cerato · Sportage',
    photoSlug: 'hyundai-tucson',
    searchQuery: 'Hyundai Elantra',
    accent: 'from-emerald-600 to-teal-700',
  },
  {
    slug: 'mitsubishi',
    nameEn: 'Mitsubishi Family',
    nameAr: 'عائلة ميتسوبيشي',
    originEn: 'Japanese',
    originAr: 'ياباني',
    modelsPreview: 'Lancer Shark (CY) · Lancer IX · Outlander · ASX',
    photoSlug: 'mitsubishi-lancer',
    searchQuery: 'Mitsubishi Lancer Shark',
    accent: 'from-red-600 to-rose-800',
  },
  {
    slug: 'changan-gwm',
    nameEn: 'Changan & Haval',
    nameAr: 'شانجان وهافال',
    originEn: 'Chinese SUVs',
    originAr: 'SUV صينية',
    modelsPreview: 'CS55 Plus · CS75 Plus · UNI-T · Haval H9 · F7',
    photoSlug: 'changan-cs55-plus',
    searchQuery: 'Changan CS55 Plus',
    accent: 'from-cyan-700 to-teal-800',
  },
  {
    slug: 'american',
    nameEn: 'Ford & Chevrolet',
    nameAr: 'فورد وشيفروليه',
    originEn: 'American',
    originAr: 'أمريكي',
    modelsPreview: 'Fiesta · Focus · Captiva · Groove',
    photoSlug: 'ford-fiesta-vi',
    searchQuery: 'Ford Fiesta',
    accent: 'from-blue-600 to-sky-800',
  },
];

export default async function FamiliesHubPage() {
  const en = await getEnglish();
  const registered = new Map(listFamilies().map(f => [f.slug, f]));
  const photos = vehiclePhotos as Record<string, PhotoCredit>;

  return (
    <div className="mx-auto w-full min-w-0 max-w-7xl px-4 py-8 sm:px-8 sm:py-10">
      {/* Friendly Hero */}
      <header className="cb-fade-up relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#0e3834] via-[#145049] to-[#1e7469] p-6 text-white shadow-md sm:p-9">
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-4">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-bold text-teal-100">
              <Sparkles size={14} aria-hidden />
              {en ? 'Multi-Brand Replacement Hub' : 'مركز عائلات السيارات والبدائل'}
            </span>
            <h1 className="mt-3 text-2xl font-black tracking-tight sm:text-4xl">
              {en ? 'Explore Car Families' : 'استكشف عائلات السيارات'}
            </h1>
            <p className="mt-2 text-sm leading-6 text-teal-50/90 sm:text-base">
              {en
                ? 'Choose any car family to browse matching spare parts, easy-to-read replacements, and other cars that use the exact same part.'
                : 'اختار عائلة عربيتك عشان تشوف قطع الغيار بالصور، البدائل السهلة والواضحة، والعربيات التانية اللي بتركب نفس القطعة.'}
            </p>
          </div>
          <Link
            href="/"
            className="cb-pill inline-flex items-center gap-2 rounded-2xl bg-white px-4 py-2.5 text-sm font-extrabold text-[#103f39] shadow-xs hover:bg-teal-50"
          >
            <Search size={16} aria-hidden />
            {en ? 'Search any car or part' : 'ابحث عن أي عربية أو قطعة'}
          </Link>
        </div>
      </header>

      {/* Multi-Brand Family Grid */}
      <section className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {ALL_FAMILIES.map(item => {
          const fullDb = registered.get(item.slug);
          const photo = photos[item.photoSlug];
          const href = fullDb
            ? `/families/${item.slug}`
            : `/search?q=${encodeURIComponent(item.searchQuery)}`;

          return (
            <Link
              key={item.slug}
              href={href}
              className="cb-card group flex flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xs"
            >
              <div className="relative h-44 w-full overflow-hidden bg-slate-100">
                {photo ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={photo.src}
                    alt={en ? item.nameEn : item.nameAr}
                    loading="lazy"
                    className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                  />
                ) : (
                  <div className={`h-full w-full bg-gradient-to-br ${item.accent}`} />
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-slate-950/65 via-transparent to-transparent" />
                <span className="absolute start-3 top-3 rounded-full bg-white/90 px-2.5 py-1 text-[11px] font-extrabold text-slate-900 backdrop-blur-xs">
                  {en ? item.originEn : item.originAr}
                </span>
                {fullDb ? (
                  <span className="absolute end-3 top-3 inline-flex items-center gap-1 rounded-full bg-emerald-500 px-2.5 py-1 text-[11px] font-extrabold text-white shadow-xs">
                    <CheckCircle2 size={12} aria-hidden />
                    {en ? 'Full Family DB' : 'دليل كامل'}
                  </span>
                ) : (
                  <span className="absolute end-3 top-3 inline-flex items-center gap-1 rounded-full bg-slate-900/75 px-2.5 py-1 text-[11px] font-bold text-white backdrop-blur-xs">
                    <Layers size={12} aria-hidden />
                    {en ? 'Search Catalog' : 'بحث مباشر'}
                  </span>
                )}
                <div className="absolute inset-x-4 bottom-3 text-white">
                  <h2 className="text-xl font-black leading-tight">
                    {en ? item.nameEn : item.nameAr}
                  </h2>
                </div>
              </div>

              <div className="flex flex-1 flex-col justify-between p-4">
                <p className="text-xs font-medium text-slate-600" dir="ltr">
                  {item.modelsPreview}
                </p>

                <div className="mt-4 flex items-center justify-between gap-2 border-t border-slate-100 pt-3">
                  {fullDb ? (
                    <span className="text-xs font-bold text-teal-800">
                      {en
                        ? `${fullDb.stats.models} models · ${fullDb.stats.replacements} replacements`
                        : `${fullDb.stats.models} موديل · ${fullDb.stats.replacements} بديل`}
                    </span>
                  ) : (
                    <span className="text-xs font-medium text-slate-500">
                      {en ? 'Instant search · Full family DB next' : 'بحث فوري · الدليل الكامل قريباً'}
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1 text-xs font-extrabold text-[#103f39] transition group-hover:translate-x-0.5">
                    {en ? 'Open' : 'افتح'}
                    <ArrowUpRight size={14} aria-hidden />
                  </span>
                </div>
              </div>
            </Link>
          );
        })}
      </section>
    </div>
  );
}
