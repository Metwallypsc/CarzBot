'use client';
import { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  BatteryCharging,
  Cable,
  CheckCircle2,
  PlugZap,
  Search,
  ShieldCheck,
  Sparkles,
  Wind,
  X,
  Zap,
} from 'lucide-react';
import { useEnglish } from './language';
import { AlternativesTable } from './alternatives-table';
import { portBadge, type EvCatalogData, type EvPortMode } from '@/lib/search/ev';

type FilterKind = 'all' | 'gbt' | 'ccs2' | 'hybrid';

function matchesFilter(mode: EvPortMode, powertrain: string, filter: FilterKind): boolean {
  if (filter === 'all') return true;
  if (filter === 'gbt') return mode === 'gbt_only' || mode === 'gbt_or_ccs2' || mode === 'type2_or_gbt';
  if (filter === 'ccs2') return mode === 'ccs2' || mode === 'gbt_or_ccs2' || mode === 'ccs2_or_nacs';
  return powertrain === 'HEV' || powertrain === 'PHEV' || powertrain === 'BEV_PHEV';
}

export function EvHub({ catalog }: { catalog: EvCatalogData }) {
  const en = useEnglish();
  const [filter, setFilter] = useState<FilterKind>('all');
  const [query, setQuery] = useState('');
  const [selectedSlug, setSelectedSlug] = useState<string>('vw-id4');

  const modelBySlug = useMemo(
    () => new Map(catalog.models.map(m => [m.slug, m])),
    [catalog.models],
  );

  const filteredModels = useMemo(() => {
    const q = query.trim().toLowerCase();
    return catalog.models.filter(m => {
      if (!matchesFilter(m.egyptPortMode, m.powertrain, filter)) return false;
      if (q) {
        const hay = `${m.make} ${m.model} ${m.nameAr} ${m.powertrain} ${m.egyptNoteAr}`.toLowerCase();
        return q.split(/\s+/).every(tok => hay.includes(tok));
      }
      return true;
    });
  }, [catalog.models, filter, query]);

  const activeModel = useMemo(
    () => catalog.models.find(m => m.slug === selectedSlug) ?? filteredModels[0] ?? catalog.models[0],
    [catalog.models, filteredModels, selectedSlug],
  );

  const matchingItems = useMemo(() => {
    if (!activeModel) return [];
    return catalog.items.filter(item => item.compatibleModels.includes(activeModel.slug));
  }, [catalog.items, activeModel]);

  const chargingItems = matchingItems.filter(i => i.system.startsWith('charging_'));
  const filterItems = matchingItems.filter(i => i.system === 'ev_filters');
  const activePort = activeModel ? portBadge(activeModel.egyptPortMode) : null;

  return (
    <div className="mx-auto w-full min-w-0 max-w-6xl px-4 py-7 sm:px-8 sm:py-10">
      {/* Friendly Hero designed for everyday Egyptian EV & Hybrid drivers */}
      <header className="cb-fade-up rounded-3xl bg-gradient-to-br from-[#0b3b36] via-[#115850] to-[#1a7d70] p-6 text-white shadow-md sm:p-9">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-extrabold text-teal-100">
              <Zap size={14} aria-hidden />
              {en
                ? `Egypt EV & Hybrid Guide · ${catalog.models.length} Models · OpenEV Data`
                : `دليل السيارات الكهربائية والهايبرد في مصر · ${catalog.models.length} موديل`}
            </span>
            <h1 className="mt-3 text-2xl font-black tracking-tight sm:text-4xl">
              {en
                ? 'Cables, AC/DC Adapters & Filters for EVs in Egypt'
                : 'الكابلات وأدابتورات الشحن والفلاتر للكهرباء والهايبرد في مصر'}
            </h1>
            <p className="mt-2 text-sm leading-6 text-teal-50/95 sm:text-base">
              {en
                ? 'No technical jargon needed — pick your electric or hybrid car and instantly see whether it uses GB/T or CCS2, which home charger or DC adapter works in Egypt, and which cabin or HV battery filter fits.'
                : 'من غير مصطلحات معقدة — اختار عربيتك الكهرباء أو الهايبرد واعرف فوراً نوع الفيشة (GB/T صيني ولا CCS2 أوروبي)، إيه الكابل والأدابتور اللي تحتاجه لمحطات مصر (Infinity / Plug / Sha7en)، وإيه فلاتر الصيانة المطابقة.'}
            </p>
          </div>
          <Link
            href="/"
            className="cb-pill inline-flex items-center gap-2 rounded-2xl bg-white px-4 py-2.5 text-sm font-extrabold text-[#103f39] shadow-xs hover:bg-teal-50"
          >
            <Search size={16} aria-hidden />
            {en ? 'Main Search' : 'البحث الرئيسي'}
          </Link>
        </div>

        {/* 3 plain-language pillars explaining Egypt EV charging in 10 seconds */}
        <div className="mt-6 grid gap-3 border-t border-white/15 pt-5 sm:grid-cols-3">
          <div className="rounded-2xl bg-white/10 p-3.5">
            <p className="flex items-center gap-1.5 text-xs font-black text-teal-100">
              <PlugZap size={14} aria-hidden />
              {en ? '1. China Import (GB/T)' : '١. استيراد الصين (GB/T)'}
            </p>
            <p className="mt-1 text-xs leading-5 text-white/85">
              {en
                ? 'VW ID.4/ID.6 & China BYD have 2 GB/T ports → need Type 2→GB/T (AC) & CCS2→GB/T (DC) for Egypt stations.'
                : 'VW ID.4 / ID.6 و BYD الصيني لهم فتحتين GB/T → تحتاج تحويلة Type 2→GB/T للبطيء وأدابتور CCS2→GB/T للسريع.'}
            </p>
          </div>
          <div className="rounded-2xl bg-white/10 p-3.5">
            <p className="flex items-center gap-1.5 text-xs font-black text-teal-100">
              <Cable size={14} aria-hidden />
              {en ? '2. Europe / Agency (CCS2)' : '٢. أوروبي / توكيل (CCS2)'}
            </p>
            <p className="mt-1 text-xs leading-5 text-white/85">
              {en
                ? 'MG4, Mercedes EQ, BMW, Hyundai IONIQ & EU BYD plug directly into Egypt fast stations (no DC adapter needed!).'
                : 'MG4 ومرسيدس EQ وBMW وأيونيك وBYD تصدير يركبوا مباشرة على محطات الشحن السريع في مصر بدون أدابتور.'}
            </p>
          </div>
          <div className="rounded-2xl bg-white/10 p-3.5">
            <p className="flex items-center gap-1.5 text-xs font-black text-teal-100">
              <Wind size={14} aria-hidden />
              {en ? '3. Filters & Hybrids' : '٣. الفلاتر والهايبرد'}
            </p>
            <p className="mt-1 text-xs leading-5 text-white/85">
              {en
                ? 'EVs need annual cabin filters; self-charging Hybrids (Corolla/RAV4) also need HV battery intake filters.'
                : 'الكهرباء أهم فلتر فيها هو فلتر التكييف، والهايبرد (كورولا/راف 4) فيها فلتر تبريد لبطارية الهايبرد تحت الكنبة.'}
            </p>
          </div>
        </div>
      </header>

      {/* Step 1: Pick Your Electric or Hybrid Car */}
      <section className="mt-7">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-black text-slate-950">
            {en ? '1. Pick your electric or hybrid car' : '١. اختار عربيتك الكهرباء أو الهايبرد'}
          </h2>
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { id: 'all', ar: `الكل (${catalog.models.length})`, en: `All (${catalog.models.length})` },
                { id: 'gbt', ar: 'صيني GB/T', en: 'China GB/T' },
                { id: 'ccs2', ar: 'أوروبي CCS2', en: 'Europe CCS2' },
                { id: 'hybrid', ar: 'هايبرد HEV / PHEV', en: 'Hybrid / PHEV' },
              ] as const
            ).map(pill => (
              <button
                key={pill.id}
                type="button"
                aria-pressed={filter === pill.id}
                onClick={() => setFilter(pill.id)}
                className={`cb-pill rounded-full border px-3 py-1.5 text-xs font-extrabold ${
                  filter === pill.id
                    ? 'border-[#103f39] bg-[#103f39] text-white'
                    : 'border-slate-200 bg-white text-slate-700 hover:border-teal-500'
                }`}
              >
                {en ? pill.en : pill.ar}
              </button>
            ))}
          </div>
        </div>

        {/* Clean quick search */}
        <div className="relative mt-3 flex items-center rounded-2xl border border-slate-200 bg-white p-1.5 shadow-xs">
          <Search size={17} className="pointer-events-none absolute start-4 text-teal-700" aria-hidden />
          <input
            type="text"
            value={query}
            onChange={e => setQuery(e.target.value)}
            placeholder={
              en
                ? 'Type a car name (ID.4, BYD Dolphin, Atto 3, MG4, Tesla, Corolla Hybrid)...'
                : 'اكتب اسم العربية (ID.4، دولفين، أتو 3، MG4، تسلا، كورولا هايبرد)...'
            }
            aria-label={en ? 'Filter EV models' : 'ابحث عن عربية كهرباء أو هايبرد'}
            className="h-10 w-full rounded-xl bg-transparent pe-9 ps-10 text-sm text-slate-950 outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label={en ? 'Clear' : 'مسح'}
              className="absolute end-3 rounded-full p-1 text-slate-400 hover:bg-slate-100"
            >
              <X size={15} />
            </button>
          )}
        </div>

        {/* Compact selectable car chips */}
        <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4">
          {filteredModels.map(m => {
            const active = activeModel?.slug === m.slug;
            return (
              <button
                key={m.slug}
                type="button"
                aria-pressed={active}
                onClick={() => setSelectedSlug(m.slug)}
                className={`cb-card flex flex-col justify-between rounded-2xl border p-3 text-start transition ${
                  active
                    ? 'border-[#103f39] bg-teal-50/80 ring-2 ring-[#103f39]'
                    : 'border-slate-200 bg-white hover:border-teal-400'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-[10px] font-extrabold uppercase tracking-wide text-teal-800" dir="ltr">
                      {m.make}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
                        m.powertrain === 'HEV' || m.powertrain === 'PHEV' || m.powertrain === 'BEV_PHEV'
                          ? 'bg-amber-100 text-amber-900'
                          : 'bg-emerald-100 text-emerald-900'
                      }`}
                    >
                      {m.powertrain}
                    </span>
                  </div>
                  <p className="mt-1 truncate text-sm font-black text-slate-950" dir="ltr">
                    {m.model}
                  </p>
                  <p className="truncate text-[11px] text-slate-600">{m.nameAr}</p>
                </div>
                <p className="mt-2 text-[10px] font-bold text-slate-500" dir="ltr">
                  {m.batteryKwh ? `${m.batteryKwh} kWh` : m.years}
                  {m.rangeKm ? ` · ${m.rangeKm} km` : ''}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Step 2: Crystal-Clear Result Sheet for Selected EV/Hybrid */}
      {activeModel && activePort && (
        <section className="cb-fade-up mt-7 space-y-5">
          <div className="rounded-3xl border border-teal-200 bg-white p-5 shadow-sm sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-xs font-extrabold text-teal-800">
                  {en ? 'Selected EV / Hybrid Profile' : 'ملف العربية المختارة في مصر'}
                </p>
                <h2 className="mt-1 text-2xl font-black text-slate-950">
                  <bdi dir="ltr">
                    {activeModel.make} {activeModel.model}
                  </bdi>
                </h2>
                <p className="mt-0.5 text-sm font-semibold text-slate-600">{activeModel.nameAr}</p>
              </div>

              <span className="inline-flex items-center gap-1.5 rounded-full bg-teal-50 px-3.5 py-1.5 text-xs font-extrabold text-teal-950 ring-1 ring-teal-200">
                <PlugZap size={14} aria-hidden />
                {en ? activePort.en : activePort.ar}
              </span>
            </div>

            <p className="mt-4 rounded-2xl bg-slate-50 p-4 text-sm leading-6 text-slate-800">
              {en ? activeModel.egyptNoteEn : activeModel.egyptNoteAr}
            </p>

            {/* Real verified specs from OpenEV Data */}
            <dl className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[
                { label: en ? 'Battery' : 'البطارية', value: activeModel.batteryKwh ? `${activeModel.batteryKwh} kWh${activeModel.chemistry ? ` (${activeModel.chemistry})` : ''}` : null },
                { label: en ? 'Range' : 'المدى', value: activeModel.rangeKm ? `${activeModel.rangeKm} km (${activeModel.rangeCycle ?? 'WLTP'})` : null },
                { label: en ? 'Max AC Charge' : 'أقصى شحن AC', value: activeModel.acMaxKw ? `${activeModel.acMaxKw} kW` : null },
                { label: en ? 'Max DC Fast' : 'أقصى شحن سريع DC', value: activeModel.dcMaxKw ? `${activeModel.dcMaxKw} kW` : null },
                { label: en ? 'Years' : 'سنوات الموديل', value: activeModel.years },
                { label: en ? 'Architecture' : 'المعمارية', value: activeModel.voltageClass },
              ]
                .filter(x => x.value)
                .map(x => (
                  <div key={x.label} className="rounded-2xl border border-slate-100 bg-slate-50/70 p-3">
                    <dt className="text-[11px] font-bold text-slate-500">{x.label}</dt>
                    <dd className="mt-0.5 text-sm font-black text-slate-900" dir="ltr">
                      {x.value}
                    </dd>
                  </div>
                ))}
            </dl>
            <p className="mt-3 text-[11px] text-slate-500">
              {en ? 'Data source: ' : 'مصدر البيانات: '}
              {activeModel.source}
            </p>
          </div>

          {/* Charging Cables, Home Chargers & DC/AC Adapters */}
          {chargingItems.length > 0 && (
            <div className="space-y-3">
              <h3 className="flex items-center gap-2 text-lg font-black text-slate-950">
                <BatteryCharging size={20} className="text-teal-800" aria-hidden />
                {en
                  ? `Recommended Cables & AC/DC Adapters in Egypt (${chargingItems.length})`
                  : `الكابلات وأدابتورات الشحن المناسبة في مصر (${chargingItems.length})`}
              </h3>
              {chargingItems.map(item => (
                <article key={item.id} className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <h4 className="text-lg font-black text-slate-950">{en ? item.nameEn : item.nameAr}</h4>
                    <span dir="ltr" className="rounded-full bg-teal-50 px-3 py-1 font-mono text-xs font-bold text-teal-900">
                      {item.standard}
                    </span>
                  </div>
                  <p className="mt-2 text-sm leading-6 text-slate-700">
                    {en ? item.plainExplanationEn : item.plainExplanationAr}
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2 text-xs">
                    <span className="rounded-xl bg-slate-100 px-3 py-1.5 font-bold text-slate-800" dir="ltr">
                      {item.powerRating}
                    </span>
                    {item.brands.map(b => (
                      <span key={b} dir="ltr" className="rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 font-bold text-slate-700">
                        {b}
                      </span>
                    ))}
                  </div>
                  <p className="mt-3 flex items-start gap-2 rounded-2xl bg-amber-50/80 p-3 text-xs leading-5 text-amber-950">
                    <AlertTriangle size={14} className="mt-0.5 shrink-0 text-amber-700" aria-hidden />
                    <span>{en ? item.safetyNoteEn : item.safetyNoteAr}</span>
                  </p>
                </article>
              ))}
            </div>
          )}

          {/* Verified Cabin & HV Battery Filters */}
          {filterItems.length > 0 && (
            <div className="space-y-3">
              <h3 className="flex items-center gap-2 text-lg font-black text-slate-950">
                <ShieldCheck size={20} className="text-teal-800" aria-hidden />
                {en
                  ? `Verified Cabin & HV Battery Filters (${filterItems.length})`
                  : `فلاتر التكييف وبطارية الهايبرد المعتمدة (${filterItems.length})`}
              </h3>
              {filterItems.map(item => {
                const sisterCars = item.compatibleModels
                  .filter(s => s !== activeModel.slug)
                  .map(s => modelBySlug.get(s))
                  .filter((m): m is NonNullable<typeof m> => Boolean(m))
                  .map(m => ({ brand: m.make, model: m.model, year: m.years }));

                return (
                  <article key={item.id} className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <h4 className="text-lg font-black text-slate-950">{en ? item.nameEn : item.nameAr}</h4>
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-1 text-xs font-extrabold text-emerald-900">
                        <CheckCircle2 size={13} aria-hidden />
                        {en ? 'Catalog Verified' : 'موثّق من الكتالوج'}
                      </span>
                    </div>
                    <p className="mt-2 text-sm leading-6 text-slate-700">
                      {en ? item.plainExplanationEn : item.plainExplanationAr}
                    </p>
                    <div className="mt-3 flex flex-wrap gap-2 text-xs">
                      {item.brands.map(b => (
                        <span key={b} dir="ltr" className="rounded-xl bg-teal-50 px-3 py-1.5 font-mono font-extrabold text-teal-950">
                          {b}
                        </span>
                      ))}
                    </div>
                    {sisterCars.length > 0 && (
                      <div className="mt-3">
                        <AlternativesTable rows={sisterCars} initialLimit={6} />
                      </div>
                    )}
                    <p className="mt-3 text-xs text-slate-600">
                      <Sparkles size={13} className="me-1 inline text-teal-700" aria-hidden />
                      {en ? item.safetyNoteEn : item.safetyNoteAr}
                    </p>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Open-Source Database Attribution Footer */}
      <footer className="mt-10 rounded-2xl border border-slate-200 bg-slate-50/70 p-4 text-xs leading-6 text-slate-600">
        <strong>{en ? 'Open EV Data Attribution:' : 'مصدر قاعدة بيانات السيارات الكهربائية:'}</strong>{' '}
        {en
          ? `Powered by OpenEV Data (${catalog.metadata.totalOpenEvRecords} EV records under ${catalog.metadata.license}) paired with verified MANN-FILTER & OEM cabin/HV filter catalogs.`
          : `تعتمد المواصفات الكهربائية ومنافذ الشحن على قاعدة البيانات المفتوحة OpenEV Data (${catalog.metadata.totalOpenEvRecords} سيارة برخصة ${catalog.metadata.license}) مع كتالوجات الفلاتر المعتمدة من MANN-FILTER والشركات المصنّعة.`}
      </footer>
    </div>
  );
}
