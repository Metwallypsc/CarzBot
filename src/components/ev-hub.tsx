'use client';
import { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BatteryCharging,
  ChevronDown,
  ChevronUp,
  Droplets,
  Flame,
  PlugZap,
  Wind,
  Wrench,
  Zap,
} from 'lucide-react';
import { useEnglish } from './language';
import { AlternativesTable } from './alternatives-table';
import type { EvCatalogData, EvPartOrAdapter, EvPortMode } from '@/lib/search/ev';

const POPULAR_SLUGS = [
  'vw-id4',
  'byd-atto-3',
  'byd-song-plus',
  'byd-qin-plus-dmi',
  'mg4-ev',
  'toyota-corolla-hybrid',
] as const;

type PowertrainFilter = 'ALL' | 'BEV' | 'PHEV' | 'HEV';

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
        label: en ? 'Japanese / older plug — check adapter below' : 'فيشة ياباني / أمريكي — تحتاج تحويلة لمحطات مصر',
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

function powertrainBadge(pt: string, en: boolean): string {
  if (pt === 'BEV') return en ? 'Full Electric (EV)' : 'كهرباء بالكامل (EV)';
  if (pt === 'PHEV') return en ? 'Plug-in Hybrid (PHEV)' : 'هايبرد بشحن (PHEV)';
  if (pt === 'BEV_PHEV') return en ? 'EV & Plug-in Hybrid' : 'كهرباء / هايبرد بشحن';
  return en ? 'Self-Charging Hybrid (HEV)' : 'هايبرد ذاتي (HEV)';
}

function formatEvModelEn(make: string, model: string): string {
  const cleanModel = model
    .replace(/\s*\((?:BEV|PHEV|HEV|Plug-in Hybrid)\)\s*$/i, '')
    .replace(/\s*\/\s*Chery Tiggo 8 Pro.*$/i, '')
    .replace(/\s*\/\s*E300e\s*\/\s*/i, ' / ')
    .replace(/\s*\/\s*Chazor\b/i, '')
    .trim();
  if (cleanModel.toLowerCase().startsWith(make.toLowerCase())) {
    return cleanModel;
  }
  return `${make} ${cleanModel}`;
}

function simpleTitle(title: string): string {
  return title.replace(/\s*\([^)]*\)\s*/g, ' ').replace(/\s+/g, ' ').trim() || title;
}

function EvItemCard({
  item,
  en,
  showMechanic,
  sharedCars = [],
}: {
  item: EvPartOrAdapter;
  en: boolean;
  showMechanic: boolean;
  sharedCars?: { brand: string; model: string; year: string }[];
}) {
  return (
    <div className="rounded-2xl border border-slate-100 bg-slate-50/75 p-4">
      <p className="text-sm font-black text-slate-950">{en ? item.nameEn : item.nameAr}</p>
      <p className="mt-1 text-xs leading-6 text-slate-600">
        {en ? item.plainExplanationEn : item.plainExplanationAr}
      </p>

      {sharedCars.length > 0 && (
        <div className="mt-3">
          <AlternativesTable rows={sharedCars} initialLimit={4} />
        </div>
      )}

      {showMechanic && (
        <div className="mt-3 space-y-2 border-t border-slate-200/70 pt-2.5 text-[11px]">
          <div className="flex flex-wrap items-center gap-1.5">
            <span
              dir="ltr"
              className="rounded-lg bg-white px-2.5 py-1 font-mono font-bold text-teal-950 ring-1 ring-slate-200"
            >
              {item.standard}
            </span>
            {item.powerRating && (
              <span dir="ltr" className="rounded-lg bg-teal-50 px-2 py-1 font-bold text-teal-900">
                {item.powerRating}
              </span>
            )}
          </div>
          {item.brands.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {item.brands.map(code => (
                <bdi
                  key={code}
                  dir="ltr"
                  className="rounded-lg bg-white px-2 py-0.5 font-mono text-[11px] font-bold text-slate-800 ring-1 ring-slate-200"
                >
                  {code}
                </bdi>
              ))}
            </div>
          )}
          <p className="flex items-start gap-1.5 text-amber-900">
            <AlertTriangle size={13} className="mt-0.5 shrink-0" aria-hidden />
            <span>{en ? item.safetyNoteEn : item.safetyNoteAr}</span>
          </p>
        </div>
      )}
    </div>
  );
}

export function EvHub({ catalog }: { catalog: EvCatalogData }) {
  const en = useEnglish();
  const [ptFilter, setPtFilter] = useState<PowertrainFilter>('ALL');
  const [selectedSlug, setSelectedSlug] = useState<string>('vw-id4');
  const [showMechanic, setShowMechanic] = useState(false);

  const modelBySlug = useMemo(
    () => new Map(catalog.models.map(m => [m.slug, m])),
    [catalog.models],
  );

  const filteredModels = useMemo(() => {
    if (ptFilter === 'ALL') return catalog.models;
    if (ptFilter === 'BEV') return catalog.models.filter(m => m.powertrain === 'BEV' || m.powertrain === 'BEV_PHEV');
    if (ptFilter === 'PHEV') return catalog.models.filter(m => m.powertrain === 'PHEV' || m.powertrain === 'BEV_PHEV');
    return catalog.models.filter(m => m.powertrain === 'HEV');
  }, [catalog.models, ptFilter]);

  const popularModels = useMemo(
    () => POPULAR_SLUGS.map(s => modelBySlug.get(s)).filter((m): m is NonNullable<typeof m> => Boolean(m)),
    [modelBySlug],
  );

  const activeModel = useMemo(
    () => modelBySlug.get(selectedSlug) ?? filteredModels[0] ?? catalog.models[0],
    [modelBySlug, selectedSlug, filteredModels, catalog.models],
  );

  const matchingItems = useMemo(() => {
    if (!activeModel) return [];
    return catalog.items.filter(item => item.compatibleModels.includes(activeModel.slug));
  }, [catalog.items, activeModel]);

  const chargingItems = matchingItems.filter(i => i.system.startsWith('charging_'));
  const batteryItems = matchingItems.filter(i => i.system === 'ev_batteries');
  const filterItems = matchingItems.filter(i => i.system === 'ev_filters');
  const phevEngineItems = matchingItems.filter(i => i.system === 'phev_engine');
  const fluidBrakeItems = matchingItems.filter(i => i.system === 'ev_fluids_brakes');
  const portInfo = activeModel ? simplePortMessage(activeModel.egyptPortMode, en) : null;

  const selectFilter = (next: PowertrainFilter) => {
    setPtFilter(next);
    setShowMechanic(false);
    const list =
      next === 'ALL'
        ? catalog.models
        : next === 'BEV'
          ? catalog.models.filter(m => m.powertrain === 'BEV' || m.powertrain === 'BEV_PHEV')
          : next === 'PHEV'
            ? catalog.models.filter(m => m.powertrain === 'PHEV' || m.powertrain === 'BEV_PHEV')
            : catalog.models.filter(m => m.powertrain === 'HEV');
    if (list.length && !list.some(m => m.slug === selectedSlug)) {
      setSelectedSlug(list[0].slug);
    }
  };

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

      {/* Calm, jargon-free heading (clean BiDi wrap on mobile 390px) */}
      <header className="mt-4">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-[11px] font-extrabold text-emerald-900 ring-1 ring-emerald-200/80">
          <Zap size={12} aria-hidden />
          <bdi dir="ltr">EV · PHEV · HEV</bdi>
        </span>
        <h1 className="mt-2.5 text-2xl font-black tracking-tight text-slate-950 sm:text-3xl">
          {en ? 'Electric, PHEV & Hybrid Helper' : 'دليل سيارات الكهرباء والهايبرد في مصر'}
        </h1>
        <p className="mt-1.5 text-sm leading-6 text-slate-600">
          {en
            ? 'Pick your car below to see in plain language which adapters, batteries (HV & 12V), filters, and service fluids fit in Egypt.'
            : 'اختار عربيتك وهنقولك ببساطة نوع الفيشة والتحويلات المناسبة في مصر، البطارية الرئيسية وبطارية الـ 12V، الفلاتر، وصيانة محرك البنزين للهايبرد.'}
        </p>
      </header>

      {/* Step 1: Calm selector (Powertrain filter + 6 popular Egypt picks + clean dropdown) */}
      <section className="mt-6 rounded-3xl border border-slate-200/90 bg-white p-5 shadow-xs">
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label={en ? 'Filter by type' : 'تصفية حسب النوع'}>
          {(
            [
              ['ALL', en ? `All (${catalog.models.length})` : `الكل (${catalog.models.length})`],
              ['BEV', en ? 'Full EV' : 'كهرباء EV'],
              ['PHEV', en ? 'Plug-in Hybrid (PHEV)' : 'هايبرد بشحن PHEV'],
              ['HEV', en ? 'Hybrid (HEV)' : 'هايبرد عادي HEV'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              aria-pressed={ptFilter === key}
              onClick={() => selectFilter(key)}
              className={`cb-pill rounded-full border px-3 py-1 text-xs font-extrabold transition ${
                ptFilter === key
                  ? 'border-[#103f39] bg-[#103f39] text-white'
                  : 'border-slate-200 bg-white text-slate-600 hover:border-teal-500 hover:text-slate-900'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <p className="mt-4 text-xs font-extrabold text-slate-500">
          {en ? 'Popular in Egypt' : 'الأكثر انتشاراً في مصر'}
        </p>
        <div className="mt-2 flex flex-wrap gap-2">
          {popularModels.map(m => {
            const active = activeModel?.slug === m.slug;
            return (
              <button
                key={m.slug}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  setPtFilter('ALL');
                  setSelectedSlug(m.slug);
                  setShowMechanic(false);
                }}
                className={`cb-pill rounded-full border px-3.5 py-2 text-xs font-extrabold transition ${
                  active
                    ? 'border-[#103f39] bg-[#103f39] text-white'
                    : 'border-slate-200 bg-slate-50/80 text-slate-800 hover:border-teal-500 hover:bg-white'
                }`}
              >
                <bdi dir="ltr">{formatEvModelEn(m.make === 'Volkswagen' ? 'VW' : m.make, simpleTitle(m.model))}</bdi>
              </button>
            );
          })}
        </div>

        <label className="mt-4 block">
          <span className="text-xs font-bold text-slate-500">
            {en
              ? `Choose any EV / PHEV / Hybrid model (${filteredModels.length} shown):`
              : `أو اختار أي موديل من القائمة (${filteredModels.length} موديل):`}
          </span>
          <select
            value={activeModel?.slug ?? ''}
            onChange={e => {
              setSelectedSlug(e.target.value);
              setShowMechanic(false);
            }}
            className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3 text-sm font-bold text-slate-900 outline-none focus:border-teal-700 focus:bg-white"
          >
            {filteredModels.map(m => (
              <option key={m.slug} value={m.slug}>
                {en
                  ? `${formatEvModelEn(m.make, m.model)} (${m.powertrain === 'BEV_PHEV' ? 'EV / PHEV' : m.powertrain})`
                  : `${m.nameAr} — ${formatEvModelEn(m.make, m.model)}`}
              </option>
            ))}
          </select>
        </label>
      </section>

      {/* Step 2: Plain-Language Answer Organized into Clean Sections */}
      {activeModel && portInfo && (
        <section className="cb-fade-up mt-6 space-y-4">
          <div className="rounded-3xl border border-slate-200/90 bg-white p-5 shadow-xs sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <span className="inline-block rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-extrabold text-slate-700">
                  {powertrainBadge(activeModel.powertrain, en)}
                </span>
                <h2 className="mt-1.5 text-xl font-black text-slate-950 sm:text-2xl">
                  {en ? formatEvModelEn(activeModel.make, activeModel.model) : activeModel.nameAr}
                </h2>
                {!en && (
                  <p className="text-xs font-semibold text-slate-500" dir="ltr">
                    {formatEvModelEn(activeModel.make, activeModel.model)} · {activeModel.years}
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

            {/* 1. Charging Cables, Adapters & V2L */}
            {chargingItems.length > 0 && (
              <div className="mt-5 border-t border-slate-100 pt-4">
                <h3 className="flex items-center gap-2 text-sm font-black text-slate-950">
                  <PlugZap size={16} className="text-teal-800" aria-hidden />
                  {en ? 'Charging adapters, cables & V2L' : 'الشحن، التحويلات، الكابلات و V2L'}
                </h3>
                <div className="mt-3 space-y-2.5">
                  {chargingItems.map(item => (
                    <EvItemCard key={item.id} item={item} en={en} showMechanic={showMechanic} />
                  ))}
                </div>
              </div>
            )}

            {/* 2. Batteries (HV Pack Care + 12V / 16V Auxiliary Battery) */}
            {batteryItems.length > 0 && (
              <div className="mt-5 border-t border-slate-100 pt-4">
                <h3 className="flex items-center gap-2 text-sm font-black text-slate-950">
                  <BatteryCharging size={16} className="text-teal-800" aria-hidden />
                  {en ? 'Batteries (High-Voltage Pack & 12V/16V Aux)' : 'البطاريات (البطارية الرئيسية + بطارية الـ 12V المساعدة)'}
                </h3>
                <div className="mt-3 space-y-2.5">
                  {batteryItems.map(item => (
                    <EvItemCard key={item.id} item={item} en={en} showMechanic={showMechanic} />
                  ))}
                </div>
              </div>
            )}

            {/* 3. Cabin & HV Battery Cooling Filters */}
            {filterItems.length > 0 && (
              <div className="mt-5 border-t border-slate-100 pt-4">
                <h3 className="flex items-center gap-2 text-sm font-black text-slate-950">
                  <Wind size={16} className="text-teal-800" aria-hidden />
                  {en ? 'Cabin & HV battery cooling filters' : 'فلاتر التكييف وتبريد البطارية'}
                </h3>
                <div className="mt-3 space-y-3">
                  {filterItems.map(item => {
                    const sharedCars = item.compatibleModels
                      .filter(slug => slug !== activeModel.slug)
                      .map(slug => modelBySlug.get(slug))
                      .filter((m): m is NonNullable<typeof m> => Boolean(m))
                      .map(m => ({ brand: m.make, model: simpleTitle(m.model), year: m.years }));
                    return (
                      <EvItemCard
                        key={item.id}
                        item={item}
                        en={en}
                        showMechanic={showMechanic}
                        sharedCars={sharedCars}
                      />
                    );
                  })}
                </div>
              </div>
            )}

            {/* 4. Hybrid / PHEV Petrol Engine Service (Oil & Air Filters) */}
            {phevEngineItems.length > 0 && (
              <div className="mt-5 border-t border-slate-100 pt-4">
                <h3 className="flex items-center gap-2 text-sm font-black text-slate-950">
                  <Flame size={16} className="text-teal-800" aria-hidden />
                  {en ? 'Hybrid petrol engine service (oil & air filters)' : 'صيانة محرك البنزين في الهايبرد (فلاتر وزيت)'}
                </h3>
                <div className="mt-3 space-y-2.5">
                  {phevEngineItems.map(item => (
                    <EvItemCard key={item.id} item={item} en={en} showMechanic={showMechanic} />
                  ))}
                </div>
              </div>
            )}

            {/* 5. EV Dielectric Coolants, Reduction Gearbox Oil & Brake Care */}
            {fluidBrakeItems.length > 0 && (
              <div className="mt-5 border-t border-slate-100 pt-4">
                <h3 className="flex items-center gap-2 text-sm font-black text-slate-950">
                  <Droplets size={16} className="text-teal-800" aria-hidden />
                  {en ? 'Cooling fluids, reduction gear oil & brakes' : 'مياه التبريد وزيت الجيربوكس والفرامل'}
                </h3>
                <div className="mt-3 space-y-2.5">
                  {fluidBrakeItems.map(item => (
                    <EvItemCard key={item.id} item={item} en={en} showMechanic={showMechanic} />
                  ))}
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
                  ? en ? 'Hide technical specs & OEM part numbers' : 'إخفاء الأرقام والتفاصيل الفنية'
                  : en ? 'Show battery specs & OEM part numbers (for mechanics)' : 'عرض الأرقام والمواصفات الفنية (للفنيين)'}
                {showMechanic ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
              </button>

              {showMechanic && (
                <div className="cb-fade-up mt-3 rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4 text-xs">
                  <dl className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                    {activeModel.batteryKwh && (
                      <div className="rounded-xl bg-white p-2.5">
                        <dt className="text-[11px] font-bold text-slate-500">{en ? 'HV Battery' : 'البطارية الرئيسية'}</dt>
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
