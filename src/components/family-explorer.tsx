"use client";
import { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  BatteryCharging,
  Car,
  CloudRain,
  Cog,
  Disc,
  Droplets,
  Flame,
  Gauge,
  Layers,
  Search,
  Sparkles,
  Thermometer,
  Wind,
  Wrench,
  X,
} from 'lucide-react';
import { useEnglish } from './language';
import { FamilyPartCard, REGION_META } from './family-part-card';
import type { DonorRegion, FamilyDatabase } from '@/lib/search/families/types';

const SYSTEM_ICONS: Record<string, typeof Wrench> = {
  filters: Droplets,
  ignition: Flame,
  brakes: Disc,
  engine: Cog,
  cooling_ac: Thermometer,
  fuel_exhaust: Wind,
  suspension_steering: Gauge,
  drivetrain: Layers,
  electrical: BatteryCharging,
  wipers_lighting: CloudRain,
  body_wheels_fluids: Sparkles,
};

const PAGE_SIZE = 12;

export function FamilyExplorer({
  data,
  initialModel = 'all',
  initialSystem = 'all',
  initialQuery = '',
}: {
  data: FamilyDatabase;
  initialModel?: string;
  initialSystem?: string;
  initialQuery?: string;
}) {
  const en = useEnglish();
  const [selectedModel, setSelectedModel] = useState<string>(initialModel);
  const [selectedSystem, setSelectedSystem] = useState<string>(initialSystem);
  const [regionFilter, setRegionFilter] = useState<DonorRegion | 'ALL'>('ALL');
  const [query, setQuery] = useState(initialQuery);
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  const activeModelObj = useMemo(
    () => data.models.find(m => m.slug === selectedModel) ?? null,
    [data.models, selectedModel]
  );

  const modelScopedParts = useMemo(() => {
    if (selectedModel === 'all') return data.parts;
    return data.parts.filter(p => p.vgvModels.includes(selectedModel));
  }, [data.parts, selectedModel]);

  const systemCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const p of modelScopedParts) {
      map.set(p.system, (map.get(p.system) ?? 0) + 1);
    }
    return map;
  }, [modelScopedParts]);

  const filteredParts = useMemo(() => {
    const q = query.trim().toLowerCase();
    return modelScopedParts.filter(p => {
      if (selectedSystem !== 'all' && p.system !== selectedSystem) return false;
      if (regionFilter !== 'ALL' && !p.donors.some(d => d.region === regionFilter)) return false;
      if (q) {
        const hay = [
          p.nameEn,
          p.nameAr,
          p.category,
          p.specs,
          ...p.oemNumbers,
          ...p.engineCodes,
          ...p.replacements.map(r => `${r.brand} ${r.mpn}`),
          ...p.donors.map(d => `${d.brand} ${d.model} ${d.sharedNumber}`),
        ]
          .join(' ')
          .toLowerCase();
        if (!q.split(/\s+/).every(tok => hay.includes(tok))) return false;
      }
      return true;
    });
  }, [modelScopedParts, selectedSystem, regionFilter, query]);

  const displayedParts = filteredParts.slice(0, visibleCount);

  return (
    <div className="mx-auto w-full min-w-0 max-w-6xl px-4 py-6 sm:px-8 sm:py-8">
      {/* Breadcrumb */}
      <nav aria-label={en ? 'Breadcrumb' : 'مسار التنقل'} className="mb-4 flex items-center gap-2 text-xs font-bold text-slate-500">
        <Link href="/families" className="text-teal-800 hover:underline">
          {en ? 'Car Families' : 'عائلات السيارات'}
        </Link>
        <span>/</span>
        <span className="text-slate-900">{en ? data.family.nameEn : data.family.nameAr}</span>
      </nav>

      {/* Clean, Inviting Hero */}
      <header className="cb-fade-up rounded-3xl bg-gradient-to-br from-[#0f3c37] via-[#15534c] to-[#1f756a] p-6 text-white shadow-md sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="max-w-2xl">
            <h1 className="text-2xl font-black tracking-tight sm:text-3xl">
              {en ? data.family.nameEn : data.family.nameAr}
            </h1>
            <p className="mt-1.5 text-sm leading-6 text-teal-50/90">
              {en
                ? 'Pick your model below, choose what you need, and get clean replacement names right away.'
                : 'اختار موديل عربيتك، حدد القطعة المطلوبة، وشوف أشهر البدائل والعربيات المشتركة ببساطة.'}
            </p>
          </div>
          <Link
            href="/families"
            className="cb-pill rounded-2xl bg-white/15 px-4 py-2 text-xs font-extrabold text-white ring-1 ring-white/25 hover:bg-white/25 sm:text-sm"
          >
            {en ? 'All Car Families' : 'كل عائلات السيارات'}
          </Link>
        </div>
      </header>

      {/* Step 1: Compact, Clean Visual Model Picker */}
      <section className="mt-6" aria-label={en ? 'Choose a model' : 'اختار الموديل'}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-black text-slate-950 sm:text-lg">
            {en ? '1. Pick your model' : '١. اختار الموديل'}
          </h2>
          {selectedModel !== 'all' && (
            <button
              type="button"
              onClick={() => { setSelectedModel('all'); setVisibleCount(PAGE_SIZE); }}
              className="cb-pill inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-bold text-slate-700 hover:bg-slate-50"
            >
              <X size={13} />
              {en ? 'All models' : 'كل الموديلات'}
            </button>
          )}
        </div>

        <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {data.models.filter(m => m.status !== 'unreleased').map(m => {
            const active = selectedModel === m.slug;
            return (
              <button
                key={m.slug}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  setSelectedModel(active ? 'all' : m.slug);
                  setVisibleCount(PAGE_SIZE);
                }}
                className={`cb-card group flex flex-col overflow-hidden rounded-2xl border text-start ${
                  active
                    ? 'border-[#103f39] bg-teal-50/70 ring-2 ring-[#103f39]'
                    : 'border-slate-200 bg-white hover:border-teal-400'
                }`}
              >
                <div className="relative h-28 w-full overflow-hidden bg-slate-100">
                  {m.photo ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={m.photo.src}
                      alt={en ? m.name : m.nameAr}
                      loading="lazy"
                      className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                    />
                  ) : (
                    <div className="flex h-full flex-col items-center justify-center gap-1.5 bg-gradient-to-br from-[#0e3834] via-[#134a43] to-[#1a5f56] p-3 text-center text-white">
                      <Car size={24} className="text-teal-200" aria-hidden />
                      <span className="line-clamp-1 text-[11px] font-extrabold text-white" dir="ltr">
                        {m.name.replace(/^Sinotruk\s+/i, '')}
                      </span>
                      <span className="rounded-full bg-white/15 px-2 py-0.5 text-[10px] font-bold text-teal-100" dir="ltr">
                        {m.years}
                      </span>
                    </div>
                  )}
                </div>

                <div className="p-3">
                  <h3 className="truncate text-sm font-extrabold text-slate-950" dir="ltr">
                    {m.name}
                  </h3>
                  <p className="mt-0.5 text-[11px] text-slate-500">
                    {m.stats.parts} {en ? 'parts ready' : 'قطعة متوفرة'}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Selected Vehicle Hero Strip (Car Photo + Clean Model Name) */}
      {activeModelObj && (
        <div className="cb-fade-up mt-4 flex flex-col items-center gap-4 rounded-3xl border border-teal-200 bg-white p-4 shadow-xs sm:flex-row">
          {activeModelObj.photo && (
            <div className="h-28 w-full overflow-hidden rounded-2xl border border-slate-200 bg-slate-100 sm:h-24 sm:w-44 sm:shrink-0">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={activeModelObj.photo.src}
                alt={en ? activeModelObj.name : activeModelObj.nameAr}
                className="h-full w-full object-cover"
              />
            </div>
          )}
          <div className="min-w-0 flex-1 text-center sm:text-start">
            <p className="text-xs font-bold text-teal-800">{en ? 'Selected Vehicle' : 'العربية المختارة'}</p>
            <p className="text-lg font-black text-slate-950"><bdi dir="ltr">{activeModelObj.name}</bdi></p>
            <p className="mt-0.5 text-xs text-slate-600">{en ? activeModelObj.bodyType : activeModelObj.bodyTypeAr} · {activeModelObj.years}</p>
          </div>
        </div>
      )}

      {/* Step 2: Clean Search + Friendly Category Chips */}
      <section className="mt-7 space-y-4">
        <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs sm:flex-row sm:items-center">
          <div className="relative flex flex-1 items-center">
            <Search size={18} className="pointer-events-none absolute start-3.5 text-teal-700" aria-hidden />
            <input
              type="search"
              value={query}
              onChange={e => { setQuery(e.target.value); setVisibleCount(PAGE_SIZE); }}
              placeholder={
                en
                  ? 'Type a part (oil filter, brake pad), brand (Bosch, MANN), or car (Audi, Hyundai)...'
                  : 'اكتب اسم القطعة (فلتر زيت، تيل فرامل) أو الماركة (Bosch, MANN) أو عربية (Audi, Hyundai)...'
              }
              aria-label={en ? 'Filter parts and replacements' : 'فلترة القطع والبدائل'}
              className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 pe-9 ps-10 text-sm text-slate-950 outline-none focus:border-teal-600 focus:bg-white"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label={en ? 'Clear search' : 'مسح'}
                className="absolute end-2.5 rounded-full p-1 text-slate-400 hover:bg-slate-200 hover:text-slate-700"
              >
                <X size={15} />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              aria-pressed={regionFilter === 'ALL'}
              onClick={() => { setRegionFilter('ALL'); setVisibleCount(PAGE_SIZE); }}
              className={`cb-pill rounded-full border px-2.5 py-1 text-xs font-bold ${
                regionFilter === 'ALL'
                  ? 'border-slate-900 bg-slate-900 text-white'
                  : 'border-slate-200 bg-white text-slate-600'
              }`}
            >
              {en ? 'All origins' : 'كل المنشأ'}
            </button>
            {(['European', 'Chinese', 'Japanese_Korean', 'American'] as DonorRegion[]).map(r => (
              <button
                key={r}
                type="button"
                aria-pressed={regionFilter === r}
                onClick={() => { setRegionFilter(regionFilter === r ? 'ALL' : r); setVisibleCount(PAGE_SIZE); }}
                className={`cb-pill rounded-full border px-2.5 py-1 text-xs font-bold ${
                  regionFilter === r ? REGION_META[r].active : REGION_META[r].pill
                }`}
              >
                {en ? REGION_META[r].en : REGION_META[r].ar}
              </button>
            ))}
          </div>
        </div>

        {/* Friendly Icon Category Chips */}
        <div className="flex flex-wrap gap-2" role="group" aria-label={en ? 'Choose part system' : 'اختار النظام'}>
          <button
            type="button"
            aria-pressed={selectedSystem === 'all'}
            onClick={() => { setSelectedSystem('all'); setVisibleCount(PAGE_SIZE); }}
            className={`cb-pill inline-flex items-center gap-1.5 rounded-2xl border px-3.5 py-2 text-xs font-extrabold ${
              selectedSystem === 'all'
                ? 'border-[#103f39] bg-[#103f39] text-white'
                : 'border-slate-200 bg-white text-slate-700 hover:border-teal-400'
            }`}
          >
            <Wrench size={14} aria-hidden />
            {en ? 'All Parts' : 'كل القطع'} ({modelScopedParts.length})
          </button>
          {data.systems.map(sys => {
            const count = systemCounts.get(sys.id) ?? 0;
            if (!count) return null;
            const active = selectedSystem === sys.id;
            const Icon = SYSTEM_ICONS[sys.id] ?? Wrench;
            return (
              <button
                key={sys.id}
                type="button"
                aria-pressed={active}
                onClick={() => { setSelectedSystem(active ? 'all' : sys.id); setVisibleCount(PAGE_SIZE); }}
                className={`cb-pill inline-flex items-center gap-1.5 rounded-2xl border px-3.5 py-2 text-xs font-bold ${
                  active
                    ? 'border-[#103f39] bg-[#103f39] text-white'
                    : 'border-slate-200 bg-white text-slate-700 hover:border-teal-400'
                }`}
              >
                <Icon size={14} aria-hidden className={active ? 'text-teal-200' : 'text-teal-700'} />
                {en ? sys.nameEn : sys.nameAr}
              </button>
            );
          })}
        </div>

        {/* Clean Parts List */}
        {displayedParts.length === 0 ? (
          <div className="rounded-3xl border border-slate-200 bg-white p-10 text-center">
            <p className="text-base font-bold text-slate-900">
              {en ? 'No parts match your filter.' : 'مفيش قطع مطابقة للفلتر ده.'}
            </p>
            <button
              type="button"
              onClick={() => { setSelectedSystem('all'); setRegionFilter('ALL'); setQuery(''); }}
              className="cb-pill mt-3 rounded-2xl bg-[#103f39] px-5 py-2.5 text-sm font-bold text-white"
            >
              {en ? 'Reset filters' : 'إعادة ضبط الفلاتر'}
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            {displayedParts.map(part => (
              <FamilyPartCard key={part.id} part={part} defaultRegion={regionFilter} />
            ))}
            {filteredParts.length > visibleCount && (
              <div className="pt-2 text-center">
                <button
                  type="button"
                  onClick={() => setVisibleCount(c => c + PAGE_SIZE)}
                  className="cb-pill rounded-2xl border border-teal-800/20 bg-white px-6 py-3 text-sm font-extrabold text-teal-950 shadow-xs hover:bg-teal-50"
                >
                  {en
                    ? `Show more parts (${filteredParts.length - visibleCount} remaining)`
                    : `عرض المزيد من القطع (متبقي ${filteredParts.length - visibleCount})`}
                </button>
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
