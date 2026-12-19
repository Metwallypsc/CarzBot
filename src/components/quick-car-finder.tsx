"use client";
import { useState } from 'react';
import Link from 'next/link';
import {
  ArrowUpRight,
  BatteryCharging,
  Car,
  CloudRain,
  Disc,
  Droplets,
  Flame,
  Layers,
  Search,
  Sparkles,
  Wind,
  Wrench,
  Zap,
} from 'lucide-react';
import { useEnglish } from './language';

type BrandGroup = {
  id: string;
  en: string;
  ar: string;
  models: { label: string; query: string }[];
  familyHref?: string;
};

const BRAND_GROUPS: BrandGroup[] = [
  {
    id: 'ev',
    en: 'EV & Hybrid ⚡',
    ar: 'كهرباء وهايبرد ⚡',
    familyHref: '/ev',
    models: [
      { label: 'VW ID.4', query: 'Volkswagen ID.4' },
      { label: 'BYD Atto 3', query: 'BYD Atto 3' },
      { label: 'BYD Dolphin', query: 'BYD Dolphin' },
      { label: 'MG4 EV', query: 'MG4' },
      { label: 'Corolla Hybrid', query: 'Toyota Corolla Hybrid' },
    ],
  },
  {
    id: 'jetour',
    en: 'Jetour',
    ar: 'جيتور',
    models: [
      { label: 'Dashing', query: 'Jetour Dashing' },
      { label: 'X70', query: 'Jetour X70' },
      { label: 'X70 Plus', query: 'Jetour X70 Plus' },
    ],
  },
  {
    id: 'mg',
    en: 'MG',
    ar: 'إم جي',
    models: [
      { label: 'MG5', query: 'MG5' },
      { label: 'MG6', query: 'MG6' },
      { label: 'ZS', query: 'MG ZS' },
      { label: 'MG One', query: 'MG One' },
    ],
  },
  {
    id: 'chery',
    en: 'Chery',
    ar: 'شيري',
    models: [
      { label: 'Arrizo 5', query: 'Chery Arrizo 5' },
      { label: 'Tiggo 7', query: 'Chery Tiggo 7' },
      { label: 'Tiggo 8', query: 'Chery Tiggo 8' },
    ],
  },
  {
    id: 'vag',
    en: 'VW & Audi',
    ar: 'فولكس وأودي',
    models: [
      { label: 'VW Golf VII', query: 'Volkswagen Golf VII' },
      { label: 'VW Tiguan', query: 'Volkswagen Tiguan' },
      { label: 'Audi A1', query: 'Audi A1' },
      { label: 'Audi Q5', query: 'Audi Q5' },
    ],
  },
  {
    id: 'korean',
    en: 'Hyundai & Kia',
    ar: 'هيونداي وكيا',
    models: [
      { label: 'Elantra', query: 'Hyundai Elantra' },
      { label: 'Tucson', query: 'Hyundai Tucson' },
      { label: 'Sportage', query: 'Kia Sportage' },
      { label: 'Cerato', query: 'Kia Cerato' },
    ],
  },
  {
    id: 'vgv',
    en: 'VGV',
    ar: 'في جي في',
    familyHref: '/families/vgv',
    models: [
      { label: 'U70 Pro', query: 'VGV U70 Pro' },
      { label: 'U75 Plus', query: 'VGV U75 Plus' },
      { label: 'U70 Plus', query: 'VGV U70 Plus' },
      { label: 'VX7', query: 'VGV VX7' },
      { label: 'Bolden S6', query: 'VGV Bolden S6' },
    ],
  },
  {
    id: 'japanese',
    en: 'Mitsubishi & More',
    ar: 'ميتسوبيشي وغيرها',
    models: [
      { label: 'Lancer Shark', query: 'Mitsubishi Lancer Shark' },
      { label: 'Ford Fiesta', query: 'Ford Fiesta' },
      { label: 'Toyota Corolla', query: 'Toyota Corolla' },
    ],
  },
];

const PART_PILLS = [
  { id: 'oil_filter', en: 'Oil Filter', ar: 'فلتر زيت', qEn: 'oil filter', qAr: 'فلتر زيت', icon: Droplets, tone: 'text-amber-700 bg-amber-50' },
  { id: 'air_filter', en: 'Air Filter', ar: 'فلتر هواء', qEn: 'air filter', qAr: 'فلتر هواء', icon: Wind, tone: 'text-sky-700 bg-sky-50' },
  { id: 'cabin_filter', en: 'Cabin Filter', ar: 'فلتر تكييف', qEn: 'cabin filter', qAr: 'فلتر تكييف', icon: Sparkles, tone: 'text-teal-700 bg-teal-50' },
  { id: 'brake_pad', en: 'Brake Pads', ar: 'تيل فرامل', qEn: 'brake pads', qAr: 'تيل فرامل', icon: Disc, tone: 'text-rose-700 bg-rose-50' },
  { id: 'spark_plug', en: 'Spark Plugs', ar: 'بوجيهات', qEn: 'spark plug', qAr: 'بوجيهات', icon: Flame, tone: 'text-orange-700 bg-orange-50' },
  { id: 'wiper', en: 'Wipers', ar: 'مساحات', qEn: 'wiper', qAr: 'مساحات', icon: CloudRain, tone: 'text-indigo-700 bg-indigo-50' },
  { id: 'battery', en: 'Battery', ar: 'بطارية', qEn: 'battery', qAr: 'بطارية', icon: BatteryCharging, tone: 'text-emerald-700 bg-emerald-50' },
  { id: 'all', en: 'All Parts', ar: 'كل القطع', qEn: '', qAr: '', icon: Wrench, tone: 'text-slate-700 bg-slate-100' },
];

const EVERYDAY_PROBLEMS = [
  { id: 'squeak', ar: 'صفارة مع الفرامل', en: 'Brakes squeaking', partAr: 'تيل فرامل', partEn: 'Brake Pads', category: 'brake_pad' },
  { id: 'ac', ar: 'التكييف ضعيف أو ريحة', en: 'Weak A/C or odor', partAr: 'فلتر تكييف', partEn: 'Cabin Filter', category: 'cabin_filter' },
  { id: 'bumps', ar: 'خبط في المطبات', en: 'Noise over bumps', partAr: 'مساعدين', partEn: 'Shock Absorbers', category: 'shock_absorber' },
  { id: 'misfire', ar: 'تنتيش أو تقطيع', en: 'Engine hesitation', partAr: 'بوجيهات', partEn: 'Spark Plugs', category: 'spark_plug' },
  { id: 'battery', ar: 'البطارية نامت', en: 'Dead battery', partAr: 'بطارية', partEn: 'Battery', category: 'battery' },
] as const;

// Friendly, brand-neutral 2-step Car Finder on homepage (SVG icons only — zero <img> tags on /).
export function QuickCarFinder({
  onSearch,
  onPickPart,
}: {
  onSearch: (q: string) => void;
  onPickPart?: (label: string, category: string) => void;
}) {
  const en = useEnglish();
  const [brandIdx, setBrandIdx] = useState(1);
  const [modelIdx, setModelIdx] = useState(0);
  const [partIdx, setPartIdx] = useState(0);

  const activeBrand = BRAND_GROUPS[brandIdx];
  const activeModel = activeBrand.models[modelIdx] ?? activeBrand.models[0];
  const activePart = PART_PILLS[partIdx];

  const builtQuery = [activeModel.query, en ? activePart.qEn : activePart.qAr]
    .filter(Boolean)
    .join(' ');

  return (
    <section
      aria-label={en ? 'Quick Car Part Finder' : 'البحث السريع حسب عربيتك'}
      className="cb-fade-up mt-8 rounded-3xl border border-teal-900/12 bg-white/95 p-5 shadow-sm sm:p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="cb-float grid size-10 place-items-center rounded-2xl bg-gradient-to-br from-[#103f39] to-[#238577] text-white shadow-xs">
            <Car size={20} aria-hidden />
          </span>
          <div>
            <h2 className="text-base font-black text-slate-950 sm:text-lg">
              {en ? 'Pick your car in 2 taps' : 'اختار عربيتك في خطوتين'}
            </h2>
            <p className="text-xs text-slate-500">
              {en
                ? 'No part numbers needed — we find matching replacements & other cars using the same part.'
                : 'من غير ما تحفظ أرقام — هنلاقي لك البديل المناسب والعربيات اللي بتركب نفس القطعة.'}
            </p>
          </div>
        </div>

        <Link
          href="/families"
          className="cb-pill inline-flex items-center gap-1.5 rounded-full bg-teal-50 px-3.5 py-2 text-xs font-extrabold text-teal-900 ring-1 ring-teal-200 hover:bg-teal-100"
        >
          <Layers size={14} aria-hidden />
          {en ? 'Browse Car Families' : 'تصفّح عائلات السيارات'}
          <ArrowUpRight size={14} aria-hidden />
        </Link>
      </div>

      {/* Step 1: Brand pills */}
      <div className="mt-4 flex flex-wrap gap-1.5" role="group" aria-label={en ? 'Choose car brand' : 'اختار الماركة'}>
        {BRAND_GROUPS.map((b, i) => {
          const active = i === brandIdx;
          return (
            <button
              key={b.id}
              type="button"
              aria-pressed={active}
              onClick={() => {
                setBrandIdx(i);
                setModelIdx(0);
              }}
              className={`cb-pill rounded-full border px-3.5 py-1.5 text-xs font-extrabold ${
                active
                  ? 'border-[#103f39] bg-[#103f39] text-white shadow-xs'
                  : 'border-slate-200 bg-slate-50/70 text-slate-700 hover:border-teal-400 hover:bg-white'
              }`}
            >
              {en ? b.en : b.ar}
            </button>
          );
        })}
      </div>

      {/* Model pills for chosen brand */}
      <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label={en ? 'Choose model' : 'اختار الموديل'}>
        {activeBrand.models.map((m, i) => {
          const active = i === modelIdx;
          return (
            <button
              key={m.label}
              type="button"
              aria-pressed={active}
              onClick={() => setModelIdx(i)}
              dir="ltr"
              className={`cb-pill rounded-xl border px-3 py-1.5 text-xs font-bold ${
                active
                  ? 'border-teal-700 bg-teal-50 text-teal-950 ring-1 ring-teal-700'
                  : 'border-slate-200 bg-white text-slate-700 hover:border-teal-400'
              }`}
            >
              {m.label}
            </button>
          );
        })}
      </div>

      {/* Step 2: Friendly visual part chips */}
      <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4" role="group" aria-label={en ? 'Choose part' : 'اختار القطعة'}>
        {PART_PILLS.map((p, i) => {
          const active = i === partIdx;
          const Icon = p.icon;
          return (
            <button
              key={p.id}
              type="button"
              aria-pressed={active}
              onClick={() => setPartIdx(i)}
              className={`cb-pill flex items-center gap-2 rounded-2xl border p-2.5 text-start text-xs font-bold ${
                active
                  ? 'border-[#103f39] bg-[#103f39] text-white shadow-xs'
                  : 'border-slate-200 bg-white text-slate-800 hover:border-teal-400 hover:bg-slate-50/70'
              }`}
            >
              <span
                className={`grid size-7 shrink-0 place-items-center rounded-xl ${
                  active ? 'bg-white/20 text-white' : p.tone
                }`}
              >
                <Icon size={15} aria-hidden />
              </span>
              <span className="truncate">{en ? p.en : p.ar}</span>
            </button>
          );
        })}
      </div>

      {/* Action button */}
      <div className="mt-4 flex flex-wrap items-center gap-2.5">
        <button
          type="button"
          onClick={() => onSearch(builtQuery)}
          className="cb-pill inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-2xl bg-[#103f39] px-5 py-2.5 text-sm font-extrabold text-white shadow-xs hover:bg-teal-800 sm:flex-none"
        >
          <Search size={16} aria-hidden />
          {en
            ? `Find ${activeModel.label} ${activePart.en}`
            : `ابحث عن ${activePart.ar} لـ ${activeModel.label}`}
        </button>

        {activeBrand.familyHref && (
          <Link
            href={activeBrand.familyHref}
            className="cb-pill inline-flex min-h-11 items-center gap-1.5 rounded-2xl border border-teal-200 bg-teal-50/70 px-4 py-2 text-xs font-extrabold text-teal-950 hover:bg-teal-100"
          >
            {activeBrand.id === 'ev'
              ? en
                ? 'Open Egypt EV Cables & Adapters Hub'
                : 'افتح دليل كابلات وأدابتورات الكهرباء'
              : en
                ? `Explore ${activeBrand.en} Family Photos`
                : `استكشف عائلة ${activeBrand.ar} بالصور`}
            <ArrowUpRight size={14} aria-hidden />
          </Link>
        )}
      </div>

      {/* Non-technical Plain-Language Problem Helper ("Don't know the part name?") */}
      <div className="mt-5 border-t border-slate-100 pt-4">
        <p className="text-xs font-extrabold text-slate-700">
          {en
            ? "Don't know the technical part name? Pick what your car needs:"
            : 'مش عارف اسم القطعة الفني؟ اختار اللي حاسس بيه في عربيتك:'}
        </p>
        <div className="mt-2.5 flex flex-wrap gap-2">
          {EVERYDAY_PROBLEMS.map(item => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                if (onPickPart) onPickPart(en ? item.partEn : item.partAr, item.category);
                else onSearch(en ? item.partEn : item.partAr);
              }}
              className="cb-pill inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50/80 px-3 py-1.5 text-xs font-bold text-slate-800 transition hover:border-teal-600 hover:bg-teal-50 hover:text-teal-950"
            >
              <span>{en ? item.en : item.ar}</span>
              <span className="text-[10px] font-semibold text-teal-800">→ {en ? item.partEn : item.partAr}</span>
            </button>
          ))}
          <Link
            href="/ev"
            className="cb-pill inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50/80 px-3 py-1.5 text-xs font-extrabold text-emerald-950 transition hover:bg-emerald-100"
          >
            <Zap size={13} aria-hidden />
            {en ? 'EV charging cable / DC adapter' : 'كابل أو أدابتور عربية كهرباء'}
          </Link>
        </div>
      </div>
    </section>
  );
}
