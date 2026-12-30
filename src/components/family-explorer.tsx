"use client";
import { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  BatteryCharging,
  ChevronDown,
  ChevronUp,
  CloudRain,
  Cog,
  Disc,
  Droplets,
  Flame,
  Gauge,
  Layers,
  Link2,
  Search,
  ShieldCheck,
  Sparkles,
  Thermometer,
  Users,
  Wind,
  Wrench,
  X,
} from 'lucide-react';
import { useEnglish } from './language';
import { FamilyPartCard } from './family-part-card';
import { OwnerReportCard } from './owner-report-card';
import { CarSilhouette } from './car-silhouette';
import { cdnImageUrl } from '@/lib/media-cdn';
import { arModels, arParts } from '@/lib/arabic-plural';
import type { FamilyConnection, FamilyDatabase, OwnerReport } from '@/lib/search/families/types';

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

const PAGE_SIZE = 10;
const INITIAL_MODELS_VISIBLE = 8;

export function FamilyExplorer({
  data,
  ownerReports = [],
  familyBrands = [],
  connectedFamilies = [],
  initialTab = 'verified',
  initialModel = 'all',
  initialSystem = 'all',
  initialQuery = '',
}: {
  data: FamilyDatabase;
  ownerReports?: OwnerReport[];
  familyBrands?: string[];
  connectedFamilies?: FamilyConnection[];
  initialTab?: 'verified' | 'owners';
  initialModel?: string;
  initialSystem?: string;
  initialQuery?: string;
}) {
  const en = useEnglish();
  const [activeTab, setActiveTab] = useState<'verified' | 'owners'>(initialTab);
  const [selectedBrand, setSelectedBrand] = useState<string>('all');
  const [selectedModel, setSelectedModel] = useState<string>(initialModel);
  const [selectedSystem, setSelectedSystem] = useState<string>(initialSystem);
  const [showAllModels, setShowAllModels] = useState(false);
  const [query, setQuery] = useState(initialQuery);
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  // Build slug -> clean display label map for FamilyPartCard
  const modelLabels = useMemo(() => {
    const map: Record<string, string> = {};
    for (const m of data.models) {
      map[m.slug] = m.name.replace(/^Sinotruk\s+/i, '');
    }
    return map;
  }, [data.models]);

  // Distinct sister brands inside this family (only show brand switcher when >1 brand has models)
  const availableBrands = useMemo(() => {
    const present = new Set<string>();
    for (const m of data.models) {
      if (m.status === 'unreleased') continue;
      for (const b of familyBrands) {
        if (
          m.brand?.toLowerCase() === b.toLowerCase() ||
          m.name.toLowerCase().startsWith(b.toLowerCase() + ' ') ||
          m.bodyType.toLowerCase() === b.toLowerCase()
        ) {
          present.add(b);
        }
      }
    }
    return familyBrands.filter(b => present.has(b));
  }, [data.models, familyBrands]);

  // Photographed active models first; obscure / unphotographed models cleanly tucked behind "+ More models"
  const activeModels = useMemo(() => {
    return data.models
      .filter(m => m.status !== 'unreleased')
      .filter(m => {
        if (selectedBrand === 'all') return true;
        return (
          m.brand?.toLowerCase() === selectedBrand.toLowerCase() ||
          m.name.toLowerCase().startsWith(selectedBrand.toLowerCase() + ' ') ||
          m.bodyType.toLowerCase() === selectedBrand.toLowerCase()
        );
      })
      .sort((a, b) => {
        const photoDiff = (b.photo ? 1 : 0) - (a.photo ? 1 : 0);
        if (photoDiff !== 0) return photoDiff;
        return b.stats.parts - a.stats.parts;
      });
  }, [data.models, selectedBrand]);

  const photographedModels = useMemo(() => activeModels.filter(m => m.photo), [activeModels]);
  const primaryModels = useMemo(() => {
    if (showAllModels) return activeModels;
    if (photographedModels.length >= 4 && photographedModels.length < activeModels.length) {
      return photographedModels.slice(0, INITIAL_MODELS_VISIBLE);
    }
    return activeModels.slice(0, INITIAL_MODELS_VISIBLE);
  }, [activeModels, photographedModels, showAllModels]);

  const hiddenModelCount = Math.max(0, activeModels.length - primaryModels.length);

  const activeModelObj = useMemo(
    () => data.models.find(m => m.slug === selectedModel) ?? null,
    [data.models, selectedModel]
  );

  // Scope parts to selected brand or selected model, and sort donor-rich cross-brand parts first
  const modelScopedParts = useMemo(() => {
    let scoped = data.parts;
    if (selectedModel !== 'all') {
      scoped = scoped.filter(p => p.vgvModels.includes(selectedModel));
    } else if (selectedBrand !== 'all') {
      const slugs = new Set(activeModels.map(m => m.slug));
      scoped = scoped.filter(p => p.vgvModels.some(s => slugs.has(s)));
    }
    return [...scoped].sort(
      (a, b) =>
        (b.id.startsWith('p4:') ? 1 : 0) - (a.id.startsWith('p4:') ? 1 : 0) ||
        b.donors.length - a.donors.length ||
        b.replacements.length - a.replacements.length,
    );
  }, [data.parts, selectedModel, selectedBrand, activeModels]);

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
  }, [modelScopedParts, selectedSystem, query]);

  const displayedParts = filteredParts.slice(0, visibleCount);

  const filteredOwnerReports = useMemo(() => {
    const q = query.trim().toLowerCase();
    return ownerReports.filter(r => {
      if (selectedModel !== 'all' && !r.models.includes(selectedModel)) return false;
      if (q) {
        const hay = [
          r.nameAr,
          r.nameEn,
          r.category,
          r.summaryAr,
          r.summaryEn,
          ...r.partRefs,
          ...r.alternatives.map(a => `${a.brand} ${a.model} ${a.statusAr} ${a.noteAr}`),
        ]
          .join(' ')
          .toLowerCase();
        if (!q.split(/\s+/).every(tok => hay.includes(tok))) return false;
      }
      return true;
    });
  }, [ownerReports, selectedModel, query]);

  // If user searches on Verified tab and owner reports match (e.g. "مساعدين" or "تربو"), surface them automatically!
  const inlineOwnerMatches =
    activeTab === 'verified' && query.trim().length >= 2 && filteredOwnerReports.length > 0
      ? filteredOwnerReports
      : [];

  const activeExcludeBrand = activeModelObj ? activeModelObj.brand ?? activeModelObj.bodyType : null;
  const activeExcludeModel = activeModelObj
    ? activeModelObj.name.replace(new RegExp(`^(?:Sinotruk\\s+)?(?:${activeExcludeBrand ?? ''}|VW)\\s+`, 'i'), '')
    : null;
  const combinedFamilyBrand = (data.family.brands?.length ? data.family.brands : familyBrands.length ? familyBrands : [data.family.brand]).join(' / ');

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

      {/* Clean, Focused Hero */}
      <header className="cb-fade-up rounded-3xl bg-gradient-to-br from-[#0f3c37] via-[#15534c] to-[#1f756a] p-6 text-white shadow-md sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="max-w-2xl">
            <h1 className="text-2xl font-black tracking-tight sm:text-3xl">
              {en ? data.family.nameEn : data.family.nameAr}
            </h1>
            <p className="mt-1.5 text-sm leading-6 text-teal-50/90">
              {en ? data.family.descriptionEn : data.family.descriptionAr}
            </p>
          </div>
          <Link
            href="/families"
            className="cb-pill rounded-2xl bg-white/15 px-4 py-2 text-xs font-extrabold text-white ring-1 ring-white/25 hover:bg-white/25 sm:text-sm"
          >
            {en ? 'All Car Families' : 'كل عائلات السيارات'}
          </Link>
        </div>

        {/* Clean, clickable Cross-Family Connections strip */}
        {connectedFamilies.length > 0 && (
          <div className="mt-5 border-t border-white/15 pt-4">
            <p className="mb-2 flex items-center gap-1.5 text-xs font-extrabold text-teal-100">
              <Link2 size={13} aria-hidden />
              {en ? 'Connected families sharing verified parts:' : 'عائلات تانية بتشارك نفس القطع:'}
            </p>
            <div className="flex flex-wrap gap-2">
              {connectedFamilies.map(conn => (
                <Link
                  key={conn.slug}
                  href={`/families/${conn.slug}`}
                  className="cb-pill inline-flex items-center gap-1.5 rounded-full bg-white/12 px-3 py-1 text-xs font-bold text-white ring-1 ring-white/20 transition hover:bg-white/25"
                  title={conn.examples.join(' · ')}
                >
                  <span>{en ? conn.nameEn : conn.nameAr}</span>
                  <span className="rounded-full bg-white/20 px-1.5 py-0.5 text-[10px] font-black">
                    {conn.sharedCount}
                  </span>
                </Link>
              ))}
            </div>
          </div>
        )}
      </header>

      {/* Step 1: Clean Visual Model Picker (with sister-brand filter pills for multi-brand families) */}
      {data.models.length > 0 && (
        <section className="mt-6" aria-label={en ? 'Choose a model' : 'اختار الموديل'}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-black text-slate-950 sm:text-lg">
              {en ? '1. Pick your car model' : '١. اختار موديل عربيتك'}
            </h2>
            {(selectedModel !== 'all' || selectedBrand !== 'all') && (
              <button
                type="button"
                onClick={() => {
                  setSelectedBrand('all');
                  setSelectedModel('all');
                  setVisibleCount(PAGE_SIZE);
                }}
                className="cb-pill inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-bold text-slate-700 hover:bg-slate-50"
              >
                <X size={13} />
                {en ? 'Show all models' : 'عرض كل الموديلات'}
              </button>
            )}
          </div>

          {availableBrands.length > 1 && (
            <div className="mt-3 flex flex-wrap gap-1.5" role="group" aria-label={en ? 'Sister brands' : 'الماركات الشقيقة'}>
              <button
                type="button"
                aria-pressed={selectedBrand === 'all'}
                onClick={() => {
                  setSelectedBrand('all');
                  setSelectedModel('all');
                  setVisibleCount(PAGE_SIZE);
                }}
                className={`cb-pill rounded-full border px-3 py-1.5 text-xs font-extrabold ${
                  selectedBrand === 'all'
                    ? 'border-[#103f39] bg-[#103f39] text-white'
                    : 'border-slate-200 bg-white text-slate-700 hover:border-teal-500'
                }`}
              >
                {en ? 'All brands' : 'كل الماركات'}
              </button>
              {availableBrands.map(b => (
                <button
                  key={b}
                  type="button"
                  aria-pressed={selectedBrand === b}
                  onClick={() => {
                    setSelectedBrand(b);
                    setSelectedModel('all');
                    setVisibleCount(PAGE_SIZE);
                  }}
                  className={`cb-pill rounded-full border px-3 py-1.5 text-xs font-extrabold ${
                    selectedBrand === b
                      ? 'border-[#103f39] bg-[#103f39] text-white'
                      : 'border-slate-200 bg-white text-slate-700 hover:border-teal-500'
                  }`}
                >
                  <bdi dir="ltr">{b}</bdi>
                </button>
              ))}
            </div>
          )}

          <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {primaryModels.map(m => {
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
                        src={cdnImageUrl(m.photo.src)}
                        alt={en ? m.name : m.nameAr}
                        loading="lazy"
                        className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                      />
                    ) : (
                      <CarSilhouette compact label={m.name.replace(/^Sinotruk\s+/i, '')} />
                    )}
                  </div>

                  <div className="p-3">
                    <h3 className="truncate text-sm font-extrabold text-slate-950" dir="ltr">
                      {m.name.replace(/^Sinotruk\s+/i, '')}
                    </h3>
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      {en ? `${m.stats.parts} parts` : arParts(m.stats.parts)}
                      {m.years && m.years !== '—' ? <> · <bdi dir="ltr">{m.years}</bdi></> : ''}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>

          {hiddenModelCount > 0 && (
            <div className="mt-3 text-center">
              <button
                type="button"
                onClick={() => setShowAllModels(!showAllModels)}
                className="cb-pill inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-4 py-1.5 text-xs font-bold text-slate-700 hover:border-teal-600 hover:text-teal-950"
              >
                {showAllModels ? (
                  <>
                    <ChevronUp size={14} />
                    {en ? 'Show fewer models' : 'عرض الموديلات الرئيسية فقط'}
                  </>
                ) : (
                  <>
                    <ChevronDown size={14} />
                    {en ? `Show ${hiddenModelCount} more models` : `عرض ${arModels(hiddenModelCount)} إضافي`}
                  </>
                )}
              </button>
            </div>
          )}
        </section>
      )}

      {/* Selected Vehicle Banner (Clean Car Photo + Model Name) */}
      {activeModelObj && (
        <div className="cb-fade-up mt-5 flex flex-col items-center gap-4 rounded-3xl border border-teal-200 bg-white p-4 shadow-xs sm:flex-row">
          {activeModelObj.photo && (
            <div className="h-28 w-full overflow-hidden rounded-2xl border border-slate-200 bg-slate-100 sm:h-24 sm:w-44 sm:shrink-0">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={cdnImageUrl(activeModelObj.photo.src)}
                alt={en ? activeModelObj.name : activeModelObj.nameAr}
                className="h-full w-full object-cover"
              />
            </div>
          )}
          <div className="min-w-0 flex-1 text-center sm:text-start">
            <p className="text-xs font-bold text-teal-800">{en ? 'Selected Vehicle' : 'العربية المختارة'}</p>
            <p className="text-lg font-black text-slate-950">
              <bdi dir="ltr">{activeModelObj.name.replace(/^Sinotruk\s+/i, '')}</bdi>
            </p>
            <p className="mt-0.5 text-xs text-slate-600">
              {en ? activeModelObj.bodyType : activeModelObj.bodyTypeAr}
              {activeModelObj.years && activeModelObj.years !== '—' ? ` · ${activeModelObj.years}` : ''}
            </p>
          </div>
          <Link
            href={`/search?q=${encodeURIComponent(activeModelObj.name.replace(/^Sinotruk\s+/i, ''))}`}
            className="cb-pill inline-flex items-center gap-1.5 rounded-2xl bg-[#103f39] px-4 py-2.5 text-xs font-extrabold text-white hover:bg-teal-800"
          >
            <Search size={14} aria-hidden />
            {en ? 'Full Search' : 'بحث شامل'}
          </Link>
        </div>
      )}

      {/* Step 2: Clean Part Search & Category Chips */}
      <section className="mt-7 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-black text-slate-950 sm:text-lg">
            {en ? '2. Browse parts & replacements' : '٢. اختار القطعة وشوف البدائل'}
          </h2>

          {ownerReports.length > 0 && (
            <div className="flex flex-wrap gap-2" role="tablist" aria-label={en ? 'Data source layer' : 'مصدر البيانات'}>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'verified'}
                onClick={() => {
                  setActiveTab('verified');
                  setVisibleCount(PAGE_SIZE);
                }}
                className={`cb-pill inline-flex items-center gap-1.5 rounded-2xl border px-3.5 py-2 text-xs font-extrabold ${
                  activeTab === 'verified'
                    ? 'border-[#103f39] bg-[#103f39] text-white shadow-xs'
                    : 'border-slate-200 bg-white text-slate-700 hover:border-teal-400'
                }`}
              >
                <ShieldCheck size={14} aria-hidden />
                {en ? `Verified Catalog (${filteredParts.length})` : `الكتالوج الموثّق (${filteredParts.length})`}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'owners'}
                onClick={() => setActiveTab('owners')}
                className={`cb-pill inline-flex items-center gap-1.5 rounded-2xl border px-3.5 py-2 text-xs font-extrabold ${
                  activeTab === 'owners'
                    ? 'border-amber-600 bg-amber-600 text-white shadow-xs'
                    : 'border-amber-200 bg-amber-50/70 text-amber-950 hover:border-amber-400'
                }`}
              >
                <Users size={14} aria-hidden />
                {en ? `Egypt Owners Notes (${filteredOwnerReports.length})` : `تجارب جروب مصر (${filteredOwnerReports.length})`}
              </button>
            </div>
          )}
        </div>

        {/* Single Clean Search Input */}
        <div className="relative flex items-center rounded-2xl border border-slate-200 bg-white p-2 shadow-xs">
          <Search size={18} className="pointer-events-none absolute start-5 text-teal-700" aria-hidden />
          <input
            type="text"
            value={query}
            onChange={e => {
              setQuery(e.target.value);
              setVisibleCount(PAGE_SIZE);
            }}
            placeholder={
              en
                ? 'Filter by part name (oil filter, brake pads, shocks...) or compatible car...'
                : 'ابحث باسم القطعة (فلتر زيت، تيل فرامل، مساعدين، تربو...) أو اسم عربية بديلة...'
            }
            aria-label={en ? 'Filter parts and replacements' : 'فلترة القطع والبدائل'}
            className="h-11 w-full rounded-xl bg-transparent pe-9 ps-10 text-sm text-slate-950 outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label={en ? 'Clear search' : 'مسح'}
              className="absolute end-3.5 rounded-full p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            >
              <X size={15} />
            </button>
          )}
        </div>

        {activeTab === 'owners' ? (
          <div className="space-y-4">
            <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4 text-xs leading-6 text-amber-950">
              <strong>{en ? 'Transparent Community Layer:' : 'طبقة تجارب الملاك (منفصلة عن الكتالوج الرسمي):'}</strong>{' '}
              {en
                ? `These ${ownerReports.length} entries summarize real-world replacements, workshop notes, and mismatch warnings shared by VGV owners in Egypt. They are NOT factory approvals — always compare dimensions physically before installing.`
                : `تجمع هذه الطبقة ${ownerReports.length} قطعة شائعة من تجارب ملاك جروب VGV مصر (مثل المساعدين والتربو والطنابير والمقصات والكبالن والموبينة والبطارية والمساحات وتحذيرات عدم التطابق). هذه تجارب ملاك وليست اعتماداً رسمياً — طابق المقاس دائماً قبل التركيب.`}
            </div>
            {filteredOwnerReports.length === 0 ? (
              <div className="rounded-3xl border border-slate-200 bg-white p-10 text-center">
                <p className="text-base font-bold text-slate-900">
                  {en ? 'No owner reports match this filter.' : 'مفيش تقارير ملاك مطابقة للبحث ده.'}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedModel('all');
                    setQuery('');
                  }}
                  className="cb-pill mt-3 rounded-2xl bg-amber-600 px-5 py-2.5 text-sm font-bold text-white"
                >
                  {en ? 'Show all owner reports' : 'عرض كل تجارب الملاك'}
                </button>
              </div>
            ) : (
              filteredOwnerReports.map(report => <OwnerReportCard key={report.id} report={report} />)
            )}
          </div>
        ) : (
          <>
            {/* Clean Category Chips */}
            {data.systems.length > 1 && (
              <div className="flex flex-wrap gap-2" role="group" aria-label={en ? 'Choose part system' : 'اختار النظام'}>
                <button
                  type="button"
                  aria-pressed={selectedSystem === 'all'}
                  onClick={() => {
                    setSelectedSystem('all');
                    setVisibleCount(PAGE_SIZE);
                  }}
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
                      onClick={() => {
                        setSelectedSystem(active ? 'all' : sys.id);
                        setVisibleCount(PAGE_SIZE);
                      }}
                      className={`cb-pill inline-flex items-center gap-1.5 rounded-2xl border px-3.5 py-2 text-xs font-extrabold ${
                        active
                          ? 'border-[#103f39] bg-[#103f39] text-white'
                          : 'border-slate-200 bg-white text-slate-700 hover:border-teal-400'
                      }`}
                    >
                      <Icon size={14} aria-hidden />
                      {en ? sys.nameEn : sys.nameAr} ({count})
                    </button>
                  );
                })}
              </div>
            )}

            {/* Inline Egypt Owner Matches (prevents false "0 results" when searching shocks/turbo/coils inside Verified tab!) */}
            {inlineOwnerMatches.length > 0 && (
              <div className="space-y-3">
                <p className="flex items-center gap-1.5 text-xs font-extrabold text-amber-900">
                  <Users size={14} aria-hidden />
                  {en
                    ? `Matching Egypt Owners Group Reports (${inlineOwnerMatches.length})`
                    : `نتائج مطابقة من تجارب ملاك جروب مصر (${inlineOwnerMatches.length})`}
                </p>
                {inlineOwnerMatches.map(report => (
                  <OwnerReportCard key={report.id} report={report} />
                ))}
              </div>
            )}

            {/* Transparent browse-batch notice when family exceeds initial 240-part browse window */}
            {data.family.stats.partGroups > data.parts.length && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-teal-200/80 bg-teal-50/60 px-4 py-2.5 text-xs font-bold text-teal-950">
                <span>
                  {en
                    ? `Showing top ${data.parts.length} prioritized parts out of ${data.family.stats.partGroups} verified parts in this family. Use main search for any specific model, year, or OEM code.`
                    : `عرض أبرز ${data.parts.length} قطعة من إجمالي ${data.family.stats.partGroups} قطعة موثّقة في العائلة — استخدم البحث الرئيسي للوصول لأي موديل أو سنة أو رقم قطعة محدد.`}
                </span>
                <Link href="/search" className="shrink-0 underline underline-offset-4 hover:text-teal-700">
                  {en ? 'Open full search →' : 'البحث الكامل ←'}
                </Link>
              </div>
            )}

            {/* Verified Part Cards */}
            {displayedParts.length === 0 && inlineOwnerMatches.length === 0 ? (
              <div className="rounded-3xl border border-slate-200 bg-white p-10 text-center">
                <p className="text-base font-bold text-slate-900">
                  {en ? 'No parts match this filter.' : 'مفيش قطع مطابقة للفلتر ده.'}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedBrand('all');
                    setSelectedModel('all');
                    setSelectedSystem('all');
                    setQuery('');
                  }}
                  className="cb-pill mt-3 rounded-2xl bg-[#103f39] px-5 py-2.5 text-sm font-bold text-white"
                >
                  {en ? 'Show all parts' : 'عرض كل القطع'}
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                {displayedParts.map(part => (
                  <FamilyPartCard
                    key={part.id}
                    part={part}
                    familyBrand={combinedFamilyBrand}
                    modelLabels={modelLabels}
                    excludeBrand={activeExcludeBrand}
                    excludeModel={activeExcludeModel}
                  />
                ))}
              </div>
            )}

            {filteredParts.length > visibleCount && (
              <div className="pt-2 text-center">
                <button
                  type="button"
                  onClick={() => setVisibleCount(c => c + PAGE_SIZE)}
                  className="cb-pill rounded-2xl border border-slate-200 bg-white px-6 py-3 text-sm font-extrabold text-slate-800 shadow-xs hover:border-teal-600 hover:text-teal-900"
                >
                  {en
                    ? `Show more parts (${filteredParts.length - visibleCount} remaining)`
                    : `عرض قطع أكتر (${filteredParts.length - visibleCount} متبقية)`}
                </button>
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
}
