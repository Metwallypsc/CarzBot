"use client";
import { useState } from 'react';
import Link from 'next/link';
import {
  Car,
  ChevronDown,
  HelpCircle,
  Layers,
  Search,
  Zap,
} from 'lucide-react';
import { useEnglish } from './language';

type BrandGroup = {
  id: string;
  en: string;
  ar: string;
  models: { label: string; query: string }[];
};

const BRAND_GROUPS: BrandGroup[] = [
  {
    id: 'hyundai_kia',
    en: 'Hyundai & Kia',
    ar: 'هيونداي وكيا',
    models: [
      { label: 'Elantra', query: 'Hyundai Elantra' },
      { label: 'Accent RB', query: 'Hyundai Accent RB' },
      { label: 'Verna', query: 'Hyundai Verna' },
      { label: 'Tucson', query: 'Hyundai Tucson' },
      { label: 'Cerato', query: 'Kia Cerato' },
      { label: 'Sportage', query: 'Kia Sportage' },
    ],
  },
  {
    id: 'toyota_lexus',
    en: 'Toyota',
    ar: 'تويوتا',
    models: [
      { label: 'Corolla', query: 'Toyota Corolla' },
      { label: 'Yaris', query: 'Toyota Yaris' },
      { label: 'Corolla Cross', query: 'Toyota Corolla Cross' },
      { label: 'RAV4', query: 'Toyota RAV4' },
    ],
  },
  {
    id: 'nissan_renault',
    en: 'Nissan & Renault',
    ar: 'نيسان ورينو',
    models: [
      { label: 'Nissan Sunny', query: 'Nissan Sunny' },
      { label: 'Nissan Sentra', query: 'Nissan Sentra' },
      { label: 'Nissan Qashqai', query: 'Nissan Qashqai' },
      { label: 'Renault Logan', query: 'Renault Logan' },
      { label: 'Renault Duster', query: 'Renault Duster' },
      { label: 'Renault Megane', query: 'Renault Megane' },
    ],
  },
  {
    id: 'chevrolet_fiat',
    en: 'Chevrolet & Fiat',
    ar: 'شيفروليه وفيات',
    models: [
      { label: 'Chevy Lanos', query: 'Chevrolet Lanos' },
      { label: 'Chevy Aveo', query: 'Chevrolet Aveo' },
      { label: 'Chevy Optra', query: 'Chevrolet Optra' },
      { label: 'Fiat Tipo', query: 'Fiat Tipo' },
      { label: 'Fiat Punto', query: 'Fiat Punto' },
    ],
  },
  {
    id: 'peugeot_citroen_opel',
    en: 'Peugeot · Citroën · Opel',
    ar: 'بيجو وستروين وأوبل',
    models: [
      { label: 'Peugeot 301', query: 'Peugeot 301' },
      { label: 'Peugeot 3008', query: 'Peugeot 3008' },
      { label: 'Citroën C-Elysée', query: 'Citroen C-Elysee' },
      { label: 'Opel Astra', query: 'Opel Astra' },
      { label: 'Opel Corsa', query: 'Opel Corsa' },
    ],
  },
  {
    id: 'vag',
    en: 'VW · Skoda · Audi · SEAT',
    ar: 'فولكس وسكودا وأودي',
    models: [
      { label: 'Skoda Octavia A7', query: 'Skoda Octavia A7' },
      { label: 'Skoda Kodiaq', query: 'Skoda Kodiaq' },
      { label: 'VW Golf VII', query: 'Volkswagen Golf VII' },
      { label: 'VW Tiguan', query: 'Volkswagen Tiguan' },
      { label: 'VW Passat', query: 'Volkswagen Passat' },
      { label: 'VW ID.4 (EV)', query: 'Volkswagen ID.4' },
    ],
  },
  {
    id: 'mitsubishi_suzuki_honda',
    en: 'Mitsubishi · Suzuki · Honda',
    ar: 'ميتسوبيشي وسوزوكي وهوندا',
    models: [
      { label: 'Lancer Shark', query: 'Mitsubishi Lancer Shark' },
      { label: 'Xpander', query: 'Mitsubishi Xpander' },
      { label: 'Suzuki Swift', query: 'Suzuki Swift' },
      { label: 'Suzuki Dzire', query: 'Suzuki Dzire' },
      { label: 'Honda Civic', query: 'Honda Civic' },
    ],
  },
  {
    id: 'chery_jetour_mg_geely',
    en: 'Chery · Jetour · MG · Geely · BYD',
    ar: 'شيري وجيتور وإم جي وجيلي وBYD',
    models: [
      { label: 'Chery Arrizo 5', query: 'Chery Arrizo 5' },
      { label: 'Chery Tiggo 7', query: 'Chery Tiggo 7' },
      { label: 'Jetour X70', query: 'Jetour X70' },
      { label: 'Jetour Dashing', query: 'Jetour Dashing' },
      { label: 'MG5', query: 'MG5' },
      { label: 'MG ZS', query: 'MG ZS' },
      { label: 'BYD F3', query: 'BYD F3' },
      { label: 'Geely Coolray', query: 'Geely Coolray' },
    ],
  },
  {
    id: 'vgv',
    en: 'VGV',
    ar: 'في جي في',
    models: [
      { label: 'U70 Pro', query: 'VGV U70 Pro' },
      { label: 'U75 Plus', query: 'VGV U75 Plus' },
      { label: 'U70 Plus', query: 'VGV U70 Plus' },
      { label: 'VX7', query: 'VGV VX7' },
    ],
  },
];

const ESSENTIAL_PARTS = [
  { id: 'oil_filter', en: 'Oil Filter', ar: 'فلتر زيت', qEn: 'oil filter', qAr: 'فلتر زيت' },
  { id: 'brake_pad', en: 'Brake Pads', ar: 'تيل فرامل', qEn: 'brake pads', qAr: 'تيل فرامل' },
  { id: 'air_filter', en: 'Air Filter', ar: 'فلتر هواء', qEn: 'air filter', qAr: 'فلتر هواء' },
  { id: 'cabin_filter', en: 'A/C Filter', ar: 'فلتر تكييف', qEn: 'cabin filter', qAr: 'فلتر تكييف' },
  { id: 'spark_plug', en: 'Spark Plugs', ar: 'بوجيهات', qEn: 'spark plug', qAr: 'بوجيهات' },
  { id: 'shock_absorber', en: 'Shock Absorbers', ar: 'مساعدين', qEn: 'shock absorber', qAr: 'مساعدين' },
  { id: 'wiper', en: 'Wipers', ar: 'مساحات', qEn: 'wiper', qAr: 'مساحات' },
  { id: 'all', en: 'All Parts', ar: 'كل القطع', qEn: '', qAr: '' },
];

const EVERYDAY_PROBLEMS = [
  { id: 'squeak', ar: 'الفرامل بتصفر', en: 'Brakes squeaking', partAr: 'تيل فرامل', partEn: 'Brake Pads', category: 'brake_pad' },
  { id: 'ac', ar: 'التكييف ضعيف أو فيه ريحة', en: 'Weak A/C or odor', partAr: 'فلتر تكييف', partEn: 'Cabin Filter', category: 'cabin_filter' },
  { id: 'bumps', ar: 'خبط في المطبات', en: 'Noise over bumps', partAr: 'مساعدين', partEn: 'Shock Absorbers', category: 'shock_absorber' },
  { id: 'misfire', ar: 'تنتيش أو تقطيع في السحب', en: 'Engine hesitation', partAr: 'بوجيهات', partEn: 'Spark Plugs', category: 'spark_plug' },
  { id: 'battery', ar: 'البطارية نامت', en: 'Car won’t start', partAr: 'بطارية', partEn: 'Battery', category: 'battery' },
] as const;

type PanelMode = 'none' | 'car' | 'problem';

/**
 * Calm, clutter-free homepage helper using progressive disclosure:
 * Shows ONLY 4 quiet pills below the search bar — nothing overwhelms a normal driver until tapped.
 */
export function QuickCarFinder({
  onSearch,
  onPickPart,
}: {
  onSearch: (q: string) => void;
  onPickPart?: (label: string, category: string) => void;
}) {
  const en = useEnglish();
  const [panel, setPanel] = useState<PanelMode>('none');
  const [brandIdx, setBrandIdx] = useState(0);
  const [modelIdx, setModelIdx] = useState(0);
  const [partIdx, setPartIdx] = useState(0);

  const activeBrand = BRAND_GROUPS[brandIdx];
  const activeModel = activeBrand.models[modelIdx] ?? activeBrand.models[0];
  const activePart = ESSENTIAL_PARTS[partIdx];
  const builtQuery = [activeModel.query, en ? activePart.qEn : activePart.qAr].filter(Boolean).join(' ');

  return (
    <div className="mt-5">
      {/* Calm 4-pill row — Google-clean default state */}
      <div className="flex flex-wrap items-center justify-center gap-2">
        <button
          type="button"
          aria-expanded={panel === 'car'}
          onClick={() => setPanel(panel === 'car' ? 'none' : 'car')}
          className={`cb-pill inline-flex items-center gap-1.5 rounded-full border px-4 py-2 text-xs font-extrabold transition sm:text-sm ${
            panel === 'car'
              ? 'border-[#103f39] bg-[#103f39] text-white'
              : 'border-slate-200 bg-white/95 text-slate-700 hover:border-teal-600 hover:text-teal-950'
          }`}
        >
          <Car size={15} aria-hidden />
          <span>{en ? 'Pick your car' : 'اختار عربيتك'}</span>
          <ChevronDown size={14} className={`transition-transform ${panel === 'car' ? 'rotate-180' : ''}`} aria-hidden />
        </button>

        <button
          type="button"
          aria-expanded={panel === 'problem'}
          onClick={() => setPanel(panel === 'problem' ? 'none' : 'problem')}
          className={`cb-pill inline-flex items-center gap-1.5 rounded-full border px-4 py-2 text-xs font-extrabold transition sm:text-sm ${
            panel === 'problem'
              ? 'border-[#103f39] bg-[#103f39] text-white'
              : 'border-slate-200 bg-white/95 text-slate-700 hover:border-teal-600 hover:text-teal-950'
          }`}
        >
          <HelpCircle size={15} aria-hidden />
          <span>{en ? "Don't know the part name?" : 'مش عارف اسم القطعة؟'}</span>
        </button>

        <Link
          href="/ev"
          className="cb-pill inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white/95 px-4 py-2 text-xs font-extrabold text-slate-700 transition hover:border-emerald-600 hover:bg-emerald-50/60 hover:text-emerald-950 sm:text-sm"
        >
          <Zap size={15} className="text-emerald-700" aria-hidden />
          <span>{en ? 'Electric / Hybrid?' : 'عربية كهرباء؟'}</span>
        </Link>

        <Link
          href="/families"
          className="cb-pill inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white/95 px-4 py-2 text-xs font-extrabold text-slate-700 transition hover:border-teal-600 hover:bg-teal-50/60 hover:text-teal-950 sm:text-sm"
        >
          <Layers size={15} className="text-teal-700" aria-hidden />
          <span>{en ? 'Car Families' : 'عائلات السيارات'}</span>
        </Link>
      </div>

      {/* On-demand Panel A: Simple 2-step Car Picker */}
      {panel === 'car' && (
        <section
          aria-label={en ? 'Pick your car' : 'اختار عربيتك'}
          className="cb-fade-up mt-4 rounded-3xl border border-slate-200/90 bg-white p-5 shadow-sm"
        >
          <p className="text-xs font-bold text-slate-500">
            {en ? '1. Brand & Model' : '١. اختار الماركة والموديل'}
          </p>
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {BRAND_GROUPS.map((b, i) => (
              <button
                key={b.id}
                type="button"
                aria-pressed={i === brandIdx}
                onClick={() => {
                  setBrandIdx(i);
                  setModelIdx(0);
                }}
                className={`cb-pill rounded-full border px-3.5 py-1.5 text-xs font-extrabold ${
                  i === brandIdx
                    ? 'border-[#103f39] bg-[#103f39] text-white'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-teal-500'
                }`}
              >
                {en ? b.en : b.ar}
              </button>
            ))}
          </div>

          <div className="mt-3 flex flex-wrap gap-2">
            {activeBrand.models.map((m, i) => (
              <button
                key={m.label}
                type="button"
                aria-pressed={i === modelIdx}
                onClick={() => setModelIdx(i)}
                dir="ltr"
                className={`cb-pill rounded-xl border px-3.5 py-1.5 text-xs font-bold ${
                  i === modelIdx
                    ? 'border-teal-700 bg-teal-50 text-teal-950 ring-1 ring-teal-700'
                    : 'border-slate-200 bg-white text-slate-700 hover:border-teal-400'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          <p className="mt-4 text-xs font-bold text-slate-500">
            {en ? '2. What do you need?' : '٢. محتاج قطعة إيه؟'}
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            {ESSENTIAL_PARTS.map((p, i) => (
              <button
                key={p.id}
                type="button"
                aria-pressed={i === partIdx}
                onClick={() => setPartIdx(i)}
                className={`cb-pill rounded-xl border px-3.5 py-2 text-xs font-bold ${
                  i === partIdx
                    ? 'border-[#103f39] bg-[#103f39] text-white'
                    : 'border-slate-200 bg-white text-slate-700 hover:border-teal-400'
                }`}
              >
                {en ? p.en : p.ar}
              </button>
            ))}
          </div>

          <div className="mt-4">
            <button
              type="button"
              onClick={() => onSearch(builtQuery)}
              className="cb-pill inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl bg-[#103f39] px-5 py-2.5 text-sm font-extrabold text-white transition hover:bg-teal-800 sm:w-auto"
            >
              <Search size={16} aria-hidden />
              {en
                ? `Search ${activeModel.label} ${activePart.en}`
                : `ابحث عن ${activePart.ar} لـ ${activeModel.label}`}
            </button>
          </div>
        </section>
      )}

      {/* On-demand Panel B: Everyday Plain-Language Problem Picker */}
      {panel === 'problem' && (
        <section
          aria-label={en ? 'Choose your symptom' : 'اختار المشكلة'}
          className="cb-fade-up mt-4 rounded-3xl border border-slate-200/90 bg-white p-5 shadow-sm"
        >
          <p className="text-sm font-extrabold text-slate-900">
            {en ? 'What are you noticing in your car?' : 'إيه اللي ملاحظه في عربيتك؟'}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {EVERYDAY_PROBLEMS.map(item => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  if (onPickPart) onPickPart(en ? item.partEn : item.partAr, item.category);
                  else onSearch(en ? item.partEn : item.partAr);
                }}
                className="cb-pill inline-flex items-center gap-2 rounded-2xl border border-slate-200 bg-slate-50/70 px-4 py-2.5 text-xs font-bold text-slate-800 transition hover:border-teal-600 hover:bg-teal-50 hover:text-teal-950"
              >
                <span>{en ? item.en : item.ar}</span>
                <span className="rounded-full bg-white px-2 py-0.5 text-[11px] font-extrabold text-teal-800">
                  {en ? item.partEn : item.partAr}
                </span>
              </button>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
