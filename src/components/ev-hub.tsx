'use client';
import { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  ChevronDown,
  ChevronUp,
  PlugZap,
  Wind,
  Wrench,
  Zap,
} from 'lucide-react';
import { useEnglish } from './language';
import { AlternativesTable } from './alternatives-table';
import type { EvCatalogData, EvPortMode } from '@/lib/search/ev';

const POPULAR_SLUGS = [
  'vw-id4',
  'byd-atto-3',
  'byd-dolphin',
  'mg4-ev',
  'tesla-model-3',
  'toyota-corolla-hybrid',
] as const;

function simplePortMessage(mode: EvPortMode, en: boolean): { label: string; tone: string } {
  switch (mode) {
    case 'gbt_only':
      return {
        label: en ? 'Chinese plug — needs adapter for Egypt stations' : 'فيشة صيني — تحتاج تحويلة لمحطات مصر',
        tone: 'border-amber-200 bg-amber-50 text-amber-950',
      };
    case 'gbt_or_ccs2':
      return {
        label: en ? 'China import needs adapter · EU import plugs directly' : 'لو استيراد الصين تحتاج تحويلة · لو أوروبي بتركب مباشرة',
        tone: 'border-teal-200 bg-teal-50 text-teal-950',
      };
    case 'ccs2':
      return {
        label: en ? 'European plug — fits Egypt fast stations directly' : 'فيشة أوروبي — بتركب مباشرة في محطات مصر بدون تحويلة',
        tone: 'border-emerald-200 bg-emerald-50 text-emerald-950',
      };
    case 'ccs2_or_nacs':
      return {
        label: en ? 'EU version plugs directly · US import needs adapter' : 'النسخة الأوروبي مباشرة · استيراد أمريكا يحتاج تحويلة',
        tone: 'border-teal-200 bg-teal-50 text-teal-950',
      };
    case 'chademo_type1_or_type2':
      return {
        label: en ? 'Japanese / older plug — check adapter below' : 'فيشة ياباني — تحتاج تحويلة لمحطات مصر الحديثة',
        tone: 'border-amber-200 bg-amber-50 text-amber-950',
      };
    case 'type2_or_gbt':
      return {
        label: en ? 'Plug-in Hybrid — charges at home or slow AC stations' : 'هايبرد بشحن — بتتشحن في البيت أو الشحن البطيء',
        tone: 'border-sky-200 bg-sky-50 text-sky-950',
      };
    case 'self_charging_hev':
      return {
        label: en ? 'Self-charging Hybrid — no charging cable needed' : 'هايبرد ذاتية الشحن — مش بتحتاج كابل شحن',
        tone: 'border-emerald-200 bg-emerald-50 text-emerald-950',
      };
  }
}

function simpleTitle(title: string): string {
  return title.replace(/\s*\([^)]*\)\s*/g, ' ').replace(/\s+/g, ' ').trim() || title;
}

export function EvHub({ catalog }: { catalog: EvCatalogData }) {
  const en = useEnglish();
  const [selectedSlug, setSelectedSlug] = useState<string>('vw-id4');
  const [showMechanic, setShowMechanic] = useState(false);

  const modelBySlug = useMemo(
    () => new Map(catalog.models.map(m => [m.slug, m])),
    [catalog.models],
  );

  const popularModels = useMemo(
    () => POPULAR_SLUGS.map(s => modelBySlug.get(s)).filter((m): m is NonNullable<typeof m> => Boolean(m)),
    [modelBySlug],
  );

  const activeModel = useMemo(
    () => modelBySlug.get(selectedSlug) ?? catalog.models[0],
    [modelBySlug, selectedSlug, catalog.models],
  );

  const matchingItems = useMemo(() => {
    if (!activeModel) return [];
    return catalog.items.filter(item => item.compatibleModels.includes(activeModel.slug));
  }, [catalog.items, activeModel]);

  const chargingItems = matchingItems.filter(i => i.system.startsWith('charging_'));
  const filterItems = matchingItems.filter(i => i.system === 'ev_filters');
  const portInfo = activeModel ? simplePortMessage(activeModel.egyptPortMode, en) : null;

  return (
    <div className="mx-auto w-full min-w-0 max-w-3xl px-4 py-8 sm:px-6 sm:py-12">
      {/* Quiet back link */}
      <Link
        href="/"
        className="inline-flex items-center gap-1.5 text-xs font-bold text-teal-800 transition hover:text-teal-950 hover:underline"
      >
        {en ? <ArrowLeft size={14} /> : <ArrowRight size={14} />}
        {en ? 'Back to search' : 'الرجوع للبحث'}
      </Link>

      {/* Calm, jargon-free heading */}
      <header className="mt-4">
        <h1 className="text-2xl font-black tracking-tight text-slate-950 sm:text-3xl">
          {en ? 'Electric & Hybrid Helper' : 'عربيتك كهرباء أو هايبرد؟'}
        </h1>
        <p className="mt-1.5 text-sm leading-6 text-slate-600">
          {en
            ? 'Pick your car below to see in plain language which charging cable/adapter and filters fit in Egypt.'
            : 'اختار عربيتك وهنقولك ببساطة نوع الفيشة، الكابل أو التحويلة المناسبة في مصر، والفلتر اللي تحتاجه.'}
        </p>
      </header>

      {/* Step 1: Calm selector (6 popular picks + clean dropdown for all 31 — NO 31-car wall!) */}
      <section className="mt-6 rounded-3xl border border-slate-200/90 bg-white p-5 shadow-xs">
        <p className="text-xs font-extrabold text-slate-500">
          {en ? 'Popular cars in Egypt' : 'الأكثر انتشاراً في مصر'}
        </p>
        <div className="mt-2.5 flex flex-wrap gap-2">
          {popularModels.map(m => {
            const active = activeModel?.slug === m.slug;
            return (
              <button
                key={m.slug}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  setSelectedSlug(m.slug);
                  setShowMechanic(false);
                }}
                className={`cb-pill rounded-full border px-3.5 py-2 text-xs font-extrabold transition ${
                  active
                    ? 'border-[#103f39] bg-[#103f39] text-white'
                    : 'border-slate-200 bg-slate-50/80 text-slate-800 hover:border-teal-500 hover:bg-white'
                }`}
              >
                <bdi dir="ltr">{m.make === 'Volkswagen' ? 'VW' : m.make} {simpleTitle(m.model)}</bdi>
              </button>
            );
          })}
        </div>

        <label className="mt-4 block">
          <span className="text-xs font-bold text-slate-500">
            {en
              ? `Or choose another electric / hybrid car (${catalog.models.length} models):`
              : `أو اختار عربية تانية من القائمة (${catalog.models.length} موديل):`}
          </span>
          <select
            value={activeModel?.slug ?? ''}
            onChange={e => {
              setSelectedSlug(e.target.value);
              setShowMechanic(false);
            }}
            className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3 text-sm font-bold text-slate-900 outline-none focus:border-teal-700 focus:bg-white"
          >
            {catalog.models.map(m => (
              <option key={m.slug} value={m.slug}>
                {en ? `${m.make} ${m.model}` : `${m.nameAr} — ${m.make} ${m.model}`}
              </option>
            ))}
          </select>
        </label>
      </section>

      {/* Step 2: Plain-Language Answer Right Above the Fold */}
      {activeModel && portInfo && (
        <section className="cb-fade-up mt-6 space-y-4">
          <div className="rounded-3xl border border-slate-200/90 bg-white p-5 shadow-xs sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h2 className="text-xl font-black text-slate-950 sm:text-2xl">
                  {en ? `${activeModel.make} ${activeModel.model}` : activeModel.nameAr}
                </h2>
                {!en && (
                  <p className="text-xs font-semibold text-slate-500" dir="ltr">
                    {activeModel.make} {activeModel.model}
                  </p>
                )}
              </div>
              <span className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-extrabold ${portInfo.tone}`}>
                <Zap size={13} aria-hidden />
                {portInfo.label}
              </span>
            </div>

            <p className="mt-3 text-sm leading-6 text-slate-700">
              {en ? activeModel.egyptNoteEn : activeModel.egyptNoteAr}
            </p>

            {/* Charging Cables & Adapters — Plain Arabic First */}
            {chargingItems.length > 0 && (
              <div className="mt-5 border-t border-slate-100 pt-4">
                <h3 className="flex items-center gap-2 text-sm font-black text-slate-950">
                  <PlugZap size={16} className="text-teal-800" aria-hidden />
                  {en ? 'Charging cables & adapters you may need' : 'الكابلات والتحويلات المناسبة للشحن'}
                </h3>
                <div className="mt-3 space-y-2.5">
                  {chargingItems.map(item => (
                    <div key={item.id} className="rounded-2xl border border-slate-100 bg-slate-50/70 p-4">
                      <p className="text-sm font-black text-slate-950">
                        {en ? item.nameEn : item.nameAr}
                      </p>
                      <p className="mt-1 text-xs leading-6 text-slate-600">
                        {en ? item.plainExplanationEn : item.plainExplanationAr}
                      </p>
                      {showMechanic && (
                        <div className="mt-2.5 flex flex-wrap items-center gap-2 border-t border-slate-200/70 pt-2.5 text-[11px]">
                          <span dir="ltr" className="rounded-lg bg-white px-2.5 py-1 font-mono font-bold text-teal-950 ring-1 ring-slate-200">
                            {item.standard} · {item.powerRating}
                          </span>
                          <span className="flex items-center gap-1 text-amber-900">
                            <AlertTriangle size={12} aria-hidden />
                            {en ? item.safetyNoteEn : item.safetyNoteAr}
                          </span>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Verified Filters — Clean & Easy */}
            {filterItems.length > 0 && (
              <div className="mt-5 border-t border-slate-100 pt-4">
                <h3 className="flex items-center gap-2 text-sm font-black text-slate-950">
                  <Wind size={16} className="text-teal-800" aria-hidden />
                  {en ? 'Maintenance filters' : 'فلاتر الصيانة'}
                </h3>
                <div className="mt-3 space-y-3">
                  {filterItems.map(item => {
                    const sharedCars = item.compatibleModels
                      .filter(slug => slug !== activeModel.slug)
                      .map(slug => modelBySlug.get(slug))
                      .filter((m): m is NonNullable<typeof m> => Boolean(m))
                      .map(m => ({ brand: m.make, model: simpleTitle(m.model), year: m.years }));

                    return (
                      <div key={item.id} className="rounded-2xl border border-slate-100 bg-slate-50/70 p-4">
                        <p className="text-sm font-black text-slate-950">
                          {en ? item.nameEn : item.nameAr}
                        </p>
                        <p className="mt-1 text-xs leading-6 text-slate-600">
                          {en ? item.plainExplanationEn : item.plainExplanationAr}
                        </p>

                        {sharedCars.length > 0 && (
                          <div className="mt-3">
                            <AlternativesTable rows={sharedCars} initialLimit={4} />
                          </div>
                        )}

                        {showMechanic && item.brands.length > 0 && (
                          <div className="mt-3 flex flex-wrap gap-1.5 border-t border-slate-200/70 pt-2.5">
                            {item.brands.map(code => (
                              <span
                                key={code}
                                dir="ltr"
                                className="rounded-lg bg-white px-2.5 py-1 font-mono text-[11px] font-bold text-teal-950 ring-1 ring-slate-200"
                              >
                                {code}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Collapsed Technical Specs Drawer for Mechanics & Enthusiasts */}
            <div className="mt-5 border-t border-slate-100 pt-3">
              <button
                type="button"
                aria-expanded={showMechanic}
                onClick={() => setShowMechanic(!showMechanic)}
                className="cb-pill inline-flex items-center gap-1.5 rounded-xl bg-slate-100/90 px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-teal-50 hover:text-teal-950"
              >
                <Wrench size={13} aria-hidden />
                {showMechanic
                  ? en ? 'Hide technical specs & part numbers' : 'إخفاء الأرقام والتفاصيل الفنية'
                  : en ? 'Show battery specs & OEM part numbers (for mechanics)' : 'عرض الأرقام والمواصفات الفنية (للفنيين)'}
                {showMechanic ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
              </button>

              {showMechanic && (
                <div className="cb-fade-up mt-3 rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4 text-xs">
                  <dl className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                    {activeModel.batteryKwh && (
                      <div className="rounded-xl bg-white p-2.5">
                        <dt className="text-[11px] font-bold text-slate-500">{en ? 'Battery' : 'البطارية'}</dt>
                        <dd className="mt-0.5 font-black text-slate-900" dir="ltr">
                          {activeModel.batteryKwh} kWh {activeModel.chemistry ? `(${activeModel.chemistry})` : ''}
                        </dd>
                      </div>
                    )}
                    {activeModel.rangeKm && (
                      <div className="rounded-xl bg-white p-2.5">
                        <dt className="text-[11px] font-bold text-slate-500">{en ? 'Range' : 'المدى'}</dt>
                        <dd className="mt-0.5 font-black text-slate-900" dir="ltr">
                          {activeModel.rangeKm} km ({activeModel.rangeCycle ?? 'WLTP'})
                        </dd>
                      </div>
                    )}
                    {activeModel.acMaxKw && (
                      <div className="rounded-xl bg-white p-2.5">
                        <dt className="text-[11px] font-bold text-slate-500">{en ? 'AC Max' : 'شحن بطيء AC'}</dt>
                        <dd className="mt-0.5 font-black text-slate-900" dir="ltr">{activeModel.acMaxKw} kW</dd>
                      </div>
                    )}
                    {activeModel.dcMaxKw && (
                      <div className="rounded-xl bg-white p-2.5">
                        <dt className="text-[11px] font-bold text-slate-500">{en ? 'DC Fast' : 'شحن سريع DC'}</dt>
                        <dd className="mt-0.5 font-black text-slate-900" dir="ltr">{activeModel.dcMaxKw} kW</dd>
                      </div>
                    )}
                  </dl>
                  <p className="mt-3 text-[11px] text-slate-500">
                    {en ? 'Specs source: ' : 'مصدر البيانات: '}
                    <a
                      href={catalog.metadata.sourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-bold text-teal-800 underline"
                    >
                      {activeModel.source}
                    </a>
                    {' · '}
                    <span dir="ltr">OpenEV Data ({catalog.metadata.license})</span>
                  </p>
                </div>
              )}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
