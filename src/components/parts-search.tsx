"use client";
import {ReferenceList} from './oe-reference-list';
import {TechnicalComparison} from './technical-comparison';
import {RegionalParts,ServiceSpecs} from './regional-parts';
import {CommunityConnections,NumberConnections} from './part-connections';
import {YearPicker,changeQueryYear,removeQueryYear} from './vehicle-year';
import {vehicleLabel} from './related-vehicles';
import {useEnglish,useText} from "@/components/language";
import { LocalOffers } from './local-offers';
import {FilterGuide,FilterIllustration} from './filter-guide';
import { PartPhoto } from './part-photo';
import { PartVisual } from './part-visual';
import { FamilyPartCard } from './family-part-card';
import { OwnerReportCard } from './owner-report-card';
import { QuickCarFinder } from './quick-car-finder';
import { PartVehiclePicker } from './part-vehicle-picker';
import { AlternativesTable, type AlternativeCarRow } from './alternatives-table';
import { ModelPhoto, VehicleContext, VehicleChoices } from './vehicle-context';
import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import {AlertTriangle, ArrowUpLeft, ChevronDown, ChevronUp, PlugZap, Sparkles, Stethoscope, Wrench, Zap} from 'lucide-react';
import { CATEGORY, applicationPower, parseSearch, type Intent } from '@/lib/search/intent';
import type { DiagnosticAdvice } from '@/lib/search/diagnostics';
import { clientVehicleNames } from '@/lib/search/families/client-vehicles';
import type { SearchHit } from '@/lib/search/research-preview';
import type { ExternalEvidence } from '@/lib/search/external-parts';
import type { CommunityGroup } from '@/lib/search/community';
import type { FamilyPart, OwnerReport } from '@/lib/search/families/types';
import type { EvSearchMatch } from '@/lib/search/ev';
import { ResultFeedback, type Vote } from '@/components/result-feedback';

export type ModelOption = { id: number; label: string };

import { SearchEntry } from './search-entry';
import { measure } from './measurement';

type CachedSearch = { votes?: Record<string, Vote>; query: string; hits: SearchHit[]; familyParts?: FamilyPart[]; ownerReports?: OwnerReport[]; evMatches?: EvSearchMatch[]; intent: Intent | null; remaining: number | null; externalEvidence: ExternalEvidence[]; community: CommunityGroup[]; eventId: string | null };

const EV_GUIDE_CATEGORIES = new Set(['ev_dc_adapter', 'ev_ac_cable', 'ev_home_charger', 'hv_battery_filter']);

function DiagnosticCard({
  advice,
  vehicleLabelText,
  onPickCause,
}: {
  advice: DiagnosticAdvice;
  vehicleLabelText: string | null;
  onPickCause: (searchLabel: string, category: string) => void;
}) {
  const en = useEnglish();
  return (
    <section
      aria-label={en ? 'Diagnostic guidance' : 'مساعد تشخيص الأعطال'}
      className="cb-fade-up rounded-3xl border border-teal-200/90 bg-gradient-to-b from-teal-50/70 to-white p-5 shadow-xs sm:p-6"
    >
      <div className="flex items-start gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-[#103f39] text-white">
          <Stethoscope size={20} aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-lg font-black text-slate-950 sm:text-xl">
            {en ? advice.symptomEn : advice.symptomAr}
          </h2>
          <p className="mt-0.5 text-xs font-semibold text-slate-600">
            {en ? advice.summaryEn : advice.summaryAr}
          </p>
        </div>
      </div>

      <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
        {advice.causes.map(cause => (
          <div
            key={cause.category + cause.titleEn}
            className="flex flex-col justify-between gap-2.5 rounded-2xl border border-slate-200/90 bg-white p-3.5 transition hover:border-teal-500/60"
          >
            <div>
              <p className="text-sm font-black text-slate-950">
                {en ? cause.titleEn : cause.titleAr}
              </p>
              <p className="mt-1 text-xs leading-5 text-slate-600">
                {en ? cause.whyEn : cause.whyAr}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onPickCause(en ? cause.searchEn : cause.searchAr, cause.category)}
              className="cb-pill inline-flex w-fit items-center gap-1.5 rounded-xl bg-teal-50 px-3 py-1.5 text-xs font-extrabold text-teal-950 hover:bg-[#103f39] hover:text-white"
            >
              <span>
                {vehicleLabelText
                  ? en
                    ? `Find ${cause.searchEn} for ${vehicleLabelText}`
                    : `شوف ${cause.searchAr} لـ ${vehicleLabelText}`
                  : en
                    ? `Find ${cause.searchEn}`
                    : `شوف بديل ${cause.searchAr}`}
              </span>
              <ArrowUpLeft size={13} aria-hidden />
            </button>
          </div>
        ))}
      </div>

      <p className="mt-3.5 rounded-xl bg-amber-50/80 px-3.5 py-2 text-xs font-medium text-amber-950">
        {en ? advice.tipEn : advice.tipAr}
      </p>
    </section>
  );
}

function EvMatchCard({ item, exactMode = false }: { item: EvSearchMatch; exactMode?: boolean }) {
  const en = useEnglish();
  const [showMechanic, setShowMechanic] = useState(exactMode);
  const hasTechDetails = item.specs.length > 0 || item.brands.length > 0 || Boolean(item.safetyNoteAr) || Boolean(item.subtitleAr);

  return (
    <article className="cb-card cb-fade-up min-w-0 rounded-3xl border border-slate-200/90 bg-white p-5 shadow-xs sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-lg font-black text-slate-950 sm:text-xl">
          <Zap size={16} className="shrink-0 text-emerald-700" aria-hidden />
          <span>{en ? item.titleEn : item.titleAr}</span>
        </h3>
        {item.portBadgeAr && (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-teal-50 px-3 py-1 text-xs font-extrabold text-teal-950">
            <PlugZap size={13} aria-hidden />
            {en ? item.portBadgeEn : item.portBadgeAr}
          </span>
        )}
      </div>

      {item.compatibleCars.length > 0 ? (
        <div className="mt-3">
          <AlternativesTable rows={item.compatibleCars} initialLimit={5} />
        </div>
      ) : (
        <p className="mt-2 text-sm leading-6 text-slate-700">{en ? item.subtitleEn : item.subtitleAr}</p>
      )}

      {hasTechDetails && (
        <div className="mt-3.5 border-t border-slate-100 pt-3">
          <button
            type="button"
            aria-expanded={showMechanic}
            onClick={() => setShowMechanic(!showMechanic)}
            className="cb-pill inline-flex items-center gap-1.5 rounded-xl bg-slate-100/90 px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-teal-50 hover:text-teal-950"
          >
            <Wrench size={13} aria-hidden />
            {showMechanic
              ? en ? 'Hide details' : 'إخفاء التفاصيل'
              : en ? 'More info & technical details' : 'معلومات أكتر وتفاصيل فنية'}
            {showMechanic ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
          </button>
        </div>
      )}

      {showMechanic && (
        <div className="cb-fade-up mt-3 space-y-3 rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4 text-xs">
          {item.compatibleCars.length > 0 && (
            <p className="leading-5 text-slate-700">{en ? item.subtitleEn : item.subtitleAr}</p>
          )}
          {item.specs.length > 0 && (
            <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {item.specs.map(s => (
                <div key={s.labelEn} className="rounded-xl bg-white p-2.5">
                  <dt className="text-[11px] font-bold text-slate-500">{en ? s.labelEn : s.labelAr}</dt>
                  <dd className="mt-0.5 font-black text-slate-900" dir="ltr">{s.value}</dd>
                </div>
              ))}
            </dl>
          )}
          {item.brands.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {item.brands.map(b => (
                <span key={b} dir="ltr" className="rounded-lg bg-white px-2.5 py-1 font-mono font-bold text-teal-950 ring-1 ring-slate-200">
                  {b}
                </span>
              ))}
            </div>
          )}
          {item.safetyNoteAr && (
            <p className="flex items-start gap-2 rounded-xl bg-amber-50/80 px-3 py-2 text-amber-950">
              <AlertTriangle size={14} className="mt-0.5 shrink-0 text-amber-700" aria-hidden />
              <span>{en ? item.safetyNoteEn : item.safetyNoteAr}</span>
            </p>
          )}
          <Link href="/ev" className="inline-block font-bold text-teal-800 underline-offset-4 hover:underline">
            {en ? 'Open full EV guide ↗' : 'فتح دليل الكهرباء الكامل ↗'}
          </Link>
        </div>
      )}
    </article>
  );
}

function VinResultCard({
  vin,
  onSearchCar,
}: {
  vin: NonNullable<Intent['vinDecoded']>;
  onSearchCar: (q: string) => void;
}) {
  const en = useEnglish();
  const [showTech, setShowTech] = useState(false);
  const title = [vin.make, vin.model, vin.year].filter(Boolean).join(' ') || vin.vin;

  return (
    <article className="cb-fade-up rounded-3xl border border-teal-200 bg-white p-5 shadow-xs sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-teal-50 px-3 py-1 text-[11px] font-extrabold text-teal-900">
            <Sparkles size={12} aria-hidden />
            {en ? 'Vehicle decoded from VIN' : 'تم التعرف على العربية من رقم الشاسيه'}
          </span>
          <h3 className="mt-2 text-xl font-black text-slate-950 sm:text-2xl" dir="ltr">{title}</h3>
          {vin.originCountry && (
            <p className="mt-0.5 text-xs text-slate-500">
              {en ? `Origin: ${vin.originCountry}` : `بلد التصنيع: ${vin.originCountry}`}
            </p>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          {vin.carzbotSearchQuery && (
            <button
              type="button"
              onClick={() => onSearchCar(vin.carzbotSearchQuery!)}
              className="cb-pill rounded-xl bg-[#103f39] px-4 py-2 text-xs font-extrabold text-white hover:bg-teal-800"
            >
              {en ? `Search ${vin.make ?? 'car'} parts` : `ابحث عن قطع العربية`}
            </button>
          )}
          {vin.carzbotFamilySlug && (
            <Link
              href={`/families/${vin.carzbotFamilySlug}`}
              className="cb-pill rounded-xl border border-teal-200 bg-teal-50 px-3.5 py-2 text-xs font-extrabold text-teal-950 hover:bg-teal-100"
            >
              {en ? 'Open Car Family ↗' : 'عائلة العربية ↗'}
            </Link>
          )}
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
        <button
          type="button"
          aria-expanded={showTech}
          onClick={() => setShowTech(!showTech)}
          className="cb-pill inline-flex items-center gap-1.5 rounded-xl bg-slate-100/90 px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-teal-50 hover:text-teal-950"
        >
          <Wrench size={13} aria-hidden />
          {showTech
            ? en ? 'Hide VIN technical specs' : 'إخفاء تفاصيل الشاسيه'
            : en ? 'Show VIN technical details (for mechanics)' : 'عرض تفاصيل الشاسيه (للفنيين)'}
          {showTech ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
        </button>
        <Link href={`/vin?vin=${encodeURIComponent(vin.vin)}`} className="text-xs font-bold text-teal-800 hover:underline">
          {en ? 'Full VIN & OEM tool ↗' : 'أداة الشاسيه الكاملة ↗'}
        </Link>
      </div>

      {showTech && (
        <dl className="cb-fade-up mt-3 grid grid-cols-2 gap-2 rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4 text-xs sm:grid-cols-4">
          <div className="rounded-xl bg-white p-2.5">
            <dt className="text-[11px] font-bold text-slate-500">VIN</dt>
            <dd className="mt-0.5 break-all font-mono font-bold text-slate-900" dir="ltr">{vin.vin}</dd>
          </div>
          {vin.engine && (
            <div className="rounded-xl bg-white p-2.5">
              <dt className="text-[11px] font-bold text-slate-500">{en ? 'Engine' : 'الموتور'}</dt>
              <dd className="mt-0.5 font-bold text-slate-900" dir="ltr">{vin.engine}</dd>
            </div>
          )}
          {vin.fuelType && (
            <div className="rounded-xl bg-white p-2.5">
              <dt className="text-[11px] font-bold text-slate-500">{en ? 'Fuel' : 'الوقود'}</dt>
              <dd className="mt-0.5 font-bold text-slate-900" dir="ltr">{vin.fuelType}</dd>
            </div>
          )}
          {vin.bodyStyle && (
            <div className="rounded-xl bg-white p-2.5">
              <dt className="text-[11px] font-bold text-slate-500">{en ? 'Body' : 'الهيكل'}</dt>
              <dd className="mt-0.5 font-bold text-slate-900" dir="ltr">{vin.bodyStyle}</dd>
            </div>
          )}
        </dl>
      )}
    </article>
  );
}

const CLIENT_VEHICLES = clientVehicleNames();

function ResultSkeleton() {
  const t=useText();

  return (
    <div role="status" aria-live="polite" className="mt-8 space-y-3">
      <p className="text-center text-sm text-slate-500">{t("بنراجع القطع وتطبيقاتها…")}</p>
      {[0, 1].map(i => <div key={i} className="h-28 animate-pulse rounded-2xl border border-slate-100 bg-slate-50" />)}
    </div>
  );
}

function formatRelYear(r: { year?: number | null; from?: string | null; to?: string | null }): string {
  if (r.year) return String(r.year);
  if (r.from) {
    const start = String(r.from).slice(0, 4);
    const end = r.to ? String(r.to).slice(0, 4) : '+';
    return end === '+' ? `${start}+` : `${start}–${end}`;
  }
  return '—';
}

function CatalogCard({
  hit,
  eventId,
  initialVote,
  comparison,
  exactMode = false,
  searchedBrand,
  searchedModel,
}: {
  comparison?: Intent['compareWith'];
  year?: number | null;
  exactMode?: boolean;
  searchedBrand?: string | null;
  searchedModel?: string | null;
  initialVote?: Vote;
  hit: SearchHit;
  eventId: string | null;
}) {
  const t = useText();
  const en = useEnglish();
  const [showMechanic, setShowMechanic] = useState(exactMode || !!comparison);

  const alternativeRows = useMemo<AlternativeCarRow[]>(() => {
    const out: AlternativeCarRow[] = [];
    const sb = (searchedBrand || '').trim().toLowerCase();
    const sm = (searchedModel || '').trim().toLowerCase();

    for (const r of hit.related ?? []) {
      const b = String(r.brand ?? '').trim();
      const m = String(r.model ?? '').trim();
      if (!b || !m) continue;
      if (sb && sm && b.toLowerCase() === sb && m.toLowerCase().includes(sm)) continue;
      out.push({ brand: b, model: m, year: formatRelYear(r) });
    }
    if (!out.length) {
      for (const a of hit.applications ?? []) {
        const b = String(a.brand ?? '').trim();
        const m = String(a.model ?? '').trim();
        if (!b || !m) continue;
        if (sb && sm && b.toLowerCase() === sb && m.toLowerCase().includes(sm)) continue;
        out.push({
          brand: b,
          model: m,
          year: formatRelYear({
            year: typeof a.model_year === 'number' ? a.model_year : null,
            from: a.production_from ? String(a.production_from) : null,
            to: a.production_to ? String(a.production_to) : null,
          }),
        });
      }
    }
    return out;
  }, [hit.related, hit.applications, searchedBrand, searchedModel]);

  if (hit.numberComparison) {
    return (
      <article className="rounded-3xl border border-slate-200 bg-white p-5 sm:p-6">
        <h3 className="text-lg font-bold">{t(hit.name)} · <bdi>{hit.mpn}</bdi></h3>
        <NumberConnections links={hit.numberComparison} comparison />
        {eventId && <ResultFeedback initialVote={initialVote} key={eventId + hit.id} eventId={eventId} resultId={hit.id} />}
      </article>
    );
  }

  if (hit.scopeEvidence === 'community_oil') {
    const evidence = Array.from(new Set(hit.applications.map(a => [a.brand, a.model, '·', a.qualifier].join(' '))));
    return (
      <article className="rounded-3xl border border-sky-200 bg-white p-5 shadow-xs sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-bold">{t(hit.name)}</h3>
          <span className="rounded-full bg-sky-50 px-3 py-1 text-xs text-sky-900">{t("بيانات مجتمع غير مؤكدة")}</span>
        </div>
        <ul className="mt-3 space-y-1 text-sm text-slate-700">{evidence.map(e => <li dir="ltr" className="rounded-lg bg-slate-50 px-3 py-2 text-start" key={e}>{e}</li>)}</ul>
        {eventId && <ResultFeedback initialVote={initialVote} key={eventId + hit.id} eventId={eventId} resultId={hit.id} />}
      </article>
    );
  }

  return (
    <article
      id={'result-' + hit.id}
      tabIndex={-1}
      className="cb-card cb-fade-up min-w-0 scroll-mt-6 rounded-3xl border border-slate-200/90 bg-white p-5 shadow-xs sm:p-6"
    >
      {/* 1. CLEAN PART PHOTO + PART NAME (ZERO CLUTTER UPFRONT) */}
      <div className="flex items-center gap-3.5 text-start">
        {hit.manufacturer === 'NGK' && hit.mpn === 'BKR6E' ? (
          <PartPhoto maker={hit.manufacturer} mpn={hit.mpn} />
        ) : (
          <PartVisual category={hit.category} label={t(hit.name)} hintText={`${hit.name} ${hit.manufacturer ?? ''} ${hit.mpn ?? ''}`} size="sm" />
        )}
        <div className="min-w-0 flex-1">
          <h3 className="text-lg font-black text-slate-950 sm:text-xl">
            <Link href={`/parts/${encodeURIComponent(hit.id)}`} className="transition hover:text-teal-800">
              {t(hit.name)}
            </Link>
          </h3>
          {comparison && (
            <p className="mt-0.5 text-xs font-bold text-teal-800">
              {en ? 'Shared part between both cars' : 'قطعة مشتركة بين العربيتين'}
            </p>
          )}
        </div>
      </div>

      {/* 2. DIRECT REPLACEMENT TABLE OR DIRECT PART NUMBER */}
      {alternativeRows.length > 0 ? (
        <AlternativesTable rows={alternativeRows} initialLimit={5} />
      ) : hit.manufacturer && hit.mpn ? (
        <div className="mt-3.5 flex flex-wrap items-center gap-2 rounded-2xl border border-slate-200 bg-slate-50/70 px-4 py-3 text-sm">
          <bdi dir="ltr" className="font-extrabold text-slate-900">{hit.manufacturer}</bdi>
          <bdi dir="ltr" className="rounded-lg bg-teal-900 px-2.5 py-0.5 font-mono text-xs font-bold text-white">{hit.mpn}</bdi>
        </div>
      ) : (
        <AlternativesTable rows={[]} initialLimit={5} />
      )}

      {/* 3. VIBRANT FEEDBACK BAR (ALWAYS VISIBLE) + CLEAN TECHNICAL DETAILS DROPDOWN */}
      {eventId && (
        <ResultFeedback
          initialVote={initialVote}
          key={`${eventId}:${hit.id}`}
          eventId={eventId}
          resultId={hit.id}
        />
      )}

      <div className="mt-3 border-t border-slate-100 pt-3">
        <button
          type="button"
          aria-expanded={showMechanic}
          onClick={() => setShowMechanic(!showMechanic)}
          className="cb-pill inline-flex items-center gap-1.5 rounded-xl bg-slate-100/90 px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-teal-50 hover:text-teal-950"
        >
          <Wrench size={13} aria-hidden />
          {showMechanic
            ? en ? 'Hide details' : 'إخفاء التفاصيل'
            : en ? 'More info & technical details' : 'معلومات أكتر وتفاصيل فنية'}
          {showMechanic ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
        </button>
      </div>

      {showMechanic && (
        <div className="cb-fade-up mt-3.5 space-y-3 rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4 text-xs">
          <div className="flex flex-wrap items-center gap-2 rounded-xl bg-white p-3">
            {hit.manufacturer && <span className="font-bold text-slate-600" dir="ltr">{hit.manufacturer}</span>}
            {hit.mpn && <span dir="ltr" className="rounded-lg bg-teal-900 px-2.5 py-1 font-mono font-bold text-white">{hit.mpn}</span>}
            {hit.measurement && (
              <span dir="ltr" className="font-mono font-semibold text-teal-800">
                {hit.measurement.mm.join(' × ')} mm{hit.measurement.thread ? ` · ${hit.measurement.thread}` : ''}
              </span>
            )}
            {hit.supplierSource && (
              <a href={hit.supplierSource} target="_blank" rel="noopener noreferrer" className="font-bold text-teal-800 underline">
                <bdi>{hit.supplier}</bdi> · {en ? 'Source' : 'المصدر'} ↗
              </a>
            )}
          </div>

          {hit.status === 'published' && <ReferenceList hit={hit} />}
          {hit.numberLinks && <NumberConnections links={hit.numberLinks} />}

          {hit.applications.some(a => a.engine_code || a.production_from || a.model_year) && (
            <div data-applications className="space-y-1 text-slate-700">
              {hit.applications.filter(a => a.engine_code || a.production_from || a.model_year).slice(0, 8).map((a, index) => (
                <p key={index} className="flex flex-wrap gap-x-3 gap-y-1 rounded-lg bg-white px-3 py-2">
                  <bdi className="font-bold text-slate-950">{vehicleLabel(String(a.brand), String(a.model))}</bdi>
                  {a.model_year && <span>{a.model_year}</span>}
                  {a.generation && <bdi dir="ltr">{a.generation}</bdi>}
                  {!!a.engine_code && <span dir="ltr" className="font-semibold">{String(a.engine_code)}</span>}
                  {!!a.production_from && <span dir="ltr">{String(a.production_from)}{a.production_to ? ` – ${a.production_to}` : '+'}</span>}
                </p>
              ))}
            </div>
          )}

          {hit.scopeWarning && <p className="rounded-xl bg-amber-50 p-3 leading-5 text-amber-900" role="note">{t(hit.scopeWarning)}</p>}
          {!!hit.offers?.length && <LocalOffers offers={hit.offers} />}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <Link href={`/parts/${encodeURIComponent(hit.id)}`} className="font-bold text-teal-800 underline-offset-4 hover:underline">
              {en ? 'Open full part page ↗' : 'فتح صفحة القطعة الكاملة ↗'}
            </Link>
          </div>
        </div>
      )}
    </article>
  );
}

function CommunityCard({ group, eventId, initialVote }: { initialVote?: Vote; group: CommunityGroup; eventId: string | null }) {
  const t=useText();

  return (
    <article className="min-w-0 rounded-3xl border border-sky-200 bg-sky-50/40 p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <h3 className="text-lg font-bold text-slate-950">{t(group.label)}</h3>
        <span className="rounded-full bg-sky-100 px-2.5 py-1 text-xs text-sky-900">{t("تقارير مجتمع — غير مؤكدة")}</span>
      </div>
      <p className="mt-2 text-sm text-slate-700">{group.reportCount} {group.reportCount === 1 ? t("تقرير") : t("تقارير")} {t("من مجموعة ملّاك.")} {t(group.vehicleScope)}.</p>
      {group.safetySensitive ? (
        <p className="mt-3 rounded-lg bg-red-50 p-3 text-xs leading-6 text-red-900" role="note">{t("قطعة مرتبطة بالأمان. تفاصيل القطع المقترحة من الأعضاء غير معروضة لأنها غير موثقة، ولا تعتمد عليها في التركيب. راجع الكتالوج المعتمد أو فني مختص.")}</p>
      ) : group.candidates.length > 0 && (
        <div className="mt-3">
          <p className="mb-1 text-xs text-slate-500">{t("قطع/عربيات ذكرها الأعضاء (كلام أعضاء، مش توافق مؤكد):")}</p>
          <ul className="space-y-1 text-sm text-slate-800">{group.candidates.map(c => <li key={`${c.brand}${c.model}`} dir="auto">{c.brand} {c.model} <span className="text-xs text-slate-500">— {c.types.map(t).join(' · ')}</span></li>)}</ul>
        </div>
      )}
      {group.hasConflict && <p className="mt-3 rounded-lg bg-amber-50 p-3 text-xs leading-6 text-amber-900" role="note">{t("فيه تقارير متعارضة أو مشاكل مُبلَّغ عنها. التقارير دي ليست توصية تركيب.")}</p>}
      {eventId && <ResultFeedback initialVote={initialVote} key={`${eventId}:${group.id}`} eventId={eventId} resultId={group.id} />}
    </article>
  );
}

export function PartsSearch({ home = false, initialModelId, initialQuery = '', restored = null }: { restored?: CachedSearch | null; home?: boolean; models?: ModelOption[]; initialModelId?: number; initialQuery?: string }) {
  const t=useText();

  const en=useEnglish();
  const cached = restored;
  const pending = useRef<{ text: string; requestId: string } | null>(null);
  const sessionReady = useRef(false);
  const inFlightRef = useRef(false);
  const [q, setQ] = useState(initialQuery);
  const [term, setTerm] = useState('');
  const [hits, setHits] = useState<SearchHit[]>([]);
  const [familyParts, setFamilyParts] = useState<FamilyPart[]>([]);
  const [ownerReports, setOwnerReports] = useState<OwnerReport[]>([]);
  const [evMatches, setEvMatches] = useState<EvSearchMatch[]>([]);
  const [familySystem, setFamilySystem] = useState('');
  const [community, setCommunity] = useState<CommunityGroup[]>([]);
  const [eventId, setEventId] = useState<string | null>(null);
  const [externalEvidence, setExternalEvidence] = useState<ExternalEvidence[]>([]);
  const [intent, setIntent] = useState<Intent | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [remaining, setRemaining] = useState<number | null>(null);
  const [locked, setLocked] = useState(false);
  const [clarification, setClarification] = useState('');
  const [selectedPart,setSelectedPart]=useState('');
  const [engineChoice, setEngineChoice] = useState('');
  const [cacheDismissed, setCacheDismissed] = useState(false);

  // Guided 2-Layer Flow:
  // Layer 1 (guidedFilter): "Which filter?" -> Oil / Air / Cabin / Fuel
  // Layer 2 (pendingPart): "Which car brand & model?" -> NEVER dumps all filters in the system!
  const [guidedFilter, setGuidedFilter] = useState(false);
  const [pendingPart, setPendingPart] = useState<{ label: string; category: string | null } | null>(null);

  // Clicking the CarzBot logo resets search state immediately back to the clean Home screen
  const autoRanRef = useRef<string | null>(null);
  useEffect(() => {
    const urlQ =
      home && !initialQuery.trim() && typeof window !== 'undefined'
        ? (new URLSearchParams(window.location.search).get('q') ?? '').trim().slice(0, 500)
        : '';
    const targetQuery = initialQuery.trim() || urlQ;
    if (!targetQuery || cached) return;
    if (autoRanRef.current === targetQuery) return;
    autoRanRef.current = targetQuery;
    void run(targetQuery, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [home, initialQuery, cached]);

  useEffect(() => {
    if (!home) return;
    const onReset = (ev: Event) => {
      const custom = ev as CustomEvent<{ handled?: boolean }>;
      if (custom.detail) custom.detail.handled = true;
      setQ('');
      setTerm('');
      setHits([]);
      setFamilyParts([]);
      setOwnerReports([]);
      setEvMatches([]);
      setFamilySystem('');
      setCommunity([]);
      setExternalEvidence([]);
      setIntent(null);
      setEventId(null);
      setError('');
      setClarification('');
      setSelectedPart('');
      setEngineChoice('');
      setGuidedFilter(false);
      setPendingPart(null);
      setCacheDismissed(true);
      if (typeof window !== 'undefined' && window.location.pathname !== '/') {
        window.history.replaceState(null, '', '/');
      }
    };
    window.addEventListener('carzbot:reset-home', onReset);
    return () => window.removeEventListener('carzbot:reset-home', onReset);
  }, [home]);

  const showCached = !!cached && !cacheDismissed && !term && cached.query === initialQuery && q === initialQuery;
  const allHits = showCached ? cached.hits : hits;
  const [chosenCode,chosenPower]=engineChoice.split(' ');
  const engineHits = engineChoice ? allHits.flatMap(hit => {
    const applications = hit.applications.filter(a => String(a.engine_code ?? '').split(/[;,/\s]+/).includes(chosenCode)&&(!chosenPower||applicationPower(a.qualifier)===Number(chosenPower)));
    return applications.length ? [{...hit, applications}] : [];
  }) : allHits;
  const displayIntent = showCached ? cached.intent : intent;
  const modelRefs=engineChoice?[]:displayIntent?.regional??[];
  const parts=[...new Set([...engineHits.map(hit=>hit.category),...modelRefs.map(r=>r.category)])];
  const displayHits=selectedPart?engineHits.filter(hit=>hit.category===selectedPart):engineHits;
  const displayEvidence = showCached ? cached.externalEvidence : externalEvidence;
  const displayFamilyParts = showCached ? (cached.familyParts ?? []) : familyParts;
  const displayOwnerReports = showCached ? (cached.ownerReports ?? []) : ownerReports;
  const displayEvMatches = showCached ? (cached.evMatches ?? []) : evMatches;
  const scopedFamilyParts = familySystem ? displayFamilyParts.filter(p => p.system === familySystem) : displayFamilyParts;
  const familySystems = [...new Set(displayFamilyParts.map(p => p.system))];
  const displayCommunity = showCached ? cached.community : community;
  const displayTerm = showCached ? cached.query : term;
  const displayEventId = showCached ? cached.eventId : eventId;
  const effectiveRemaining = remaining ?? (showCached ? cached.remaining : null);
  const isLocked = locked || effectiveRemaining === 0;

  // Determine whether Layer 2 (Brand & Model Picker) should be shown
  const serverNeedsVehicle = !!(displayIntent?.needsVehicle && displayIntent.category && !displayIntent.brand && !displayIntent.model);
  const activePendingPart =
    pendingPart ??
    (serverNeedsVehicle && displayIntent?.category
      ? { label: t(CATEGORY[displayIntent.category]?.label ?? displayIntent.category), category: displayIntent.category }
      : null);

  function openLayer2(partLabel: string, category: string | null) {
    setQ(partLabel);
    setGuidedFilter(false);
    setPendingPart({ label: partLabel, category });
    setCacheDismissed(true);
    setTerm('');
    setHits([]);
    setFamilyParts([]);
    setOwnerReports([]);
    setEvMatches([]);
    setError('');
  }

  async function run(queryOverride?: string, allowSessionHandoff = false) {
    const text = (queryOverride ?? q).trim();
    if (!text || inFlightRef.current || busy || locked || effectiveRemaining === 0) return;
    if (queryOverride !== undefined) setQ(queryOverride);

    if (allowSessionHandoff && typeof window !== 'undefined') {
      try {
        const raw = window.sessionStorage.getItem('carzbot:last-search:v2');
        if (raw) {
          const parsed = JSON.parse(raw) as { ts?: number; payload?: CachedSearch };
          if (parsed?.payload?.query === text && typeof parsed.ts === 'number' && Date.now() - parsed.ts < 20_000) {
            const p = parsed.payload;
            setHits(p.hits ?? []);
            setFamilyParts(p.familyParts ?? []);
            setOwnerReports(p.ownerReports ?? []);
            setEvMatches(p.evMatches ?? []);
            setExternalEvidence(p.externalEvidence ?? []);
            setCommunity(p.community ?? []);
            setIntent(p.intent ?? null);
            setEventId(p.eventId ?? null);
            setRemaining(p.remaining ?? null);
            setTerm(text);
            return;
          }
        }
      } catch {
        /* ignore sessionStorage access errors */
      }
    }

    // Instant client-side Layer 1 & Layer 2 guided clarification BEFORE calling /api/search
    // so typing "فلتر" or "فلتر بنزين" NEVER dumps all filters in the system!
    if (!initialModelId) {
      const local = parseSearch(text, CLIENT_VEHICLES);
      if (local.chooseFilter && !local.brand && !local.model) {
        setCacheDismissed(true);
        setGuidedFilter(true);
        setPendingPart(null);
        setTerm('');
        setHits([]);
        setFamilyParts([]);
        setOwnerReports([]);
        setEvMatches([]);
        setError('');
        return;
      }
      if (local.mode === 'part' && local.category && !EV_GUIDE_CATEGORIES.has(local.category) && !local.brand && !local.model && !local.exactNumber && !local.compareWith && !local.hasUnknownTerms) {
        openLayer2(t(CATEGORY[local.category]?.label ?? text), local.category);
        return;
      }
    }

    inFlightRef.current = true;
    setCacheDismissed(true); setGuidedFilter(false); setPendingPart(null);
    setBusy(true); setError(''); setTerm(''); setHits([]); setFamilyParts([]); setOwnerReports([]); setEvMatches([]); setFamilySystem(''); setCommunity([]); setEventId(null);
    setExternalEvidence([]); setIntent(null); setClarification(''); setEngineChoice(''); setSelectedPart('');
    try {
      if (pending.current?.text !== text) pending.current = { text, requestId: crypto.randomUUID() };
      const requestId = pending.current.requestId;
      if (!sessionReady.current) {
        const handshake = await fetch('/api/guest-session', { method: 'POST' });
        if (!handshake.ok) throw new Error('Guest session unavailable');
        sessionReady.current = true;
      }
      const response = await fetch('/api/search', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ q: text, requestId, ...(initialModelId ? { modelId: initialModelId } : {}) }) });
      if (response.status === 428) {
        sessionReady.current = false;
        setError(t('فعّل ملفات تعريف الارتباط وحاول مرة أخرى.'));
        return;
      }
      const data = await response.json();
      if (typeof data.remaining === 'number') setRemaining(data.remaining);
      if (response.status === 401) { setLocked(true); return; }
      if (!response.ok) { measure('failure', 'search'); setError(data.error ?? t("تعذّر البحث حاليًا.")); return; }
      const next: CachedSearch = {
        query: text,
        hits: data.hits ?? [],
        familyParts: data.familyParts ?? [],
        ownerReports: data.ownerReports ?? [],
        evMatches: data.evMatches ?? [],
        externalEvidence: data.externalEvidence ?? [],
        community: data.community ?? [],
        intent: data.intent ?? null,
        remaining: typeof data.remaining === 'number' ? data.remaining : null,
        eventId: typeof data.eventId === 'string' ? data.eventId : null,
      };
      setHits(next.hits); setFamilyParts(next.familyParts ?? []); setOwnerReports(next.ownerReports ?? []); setEvMatches(next.evMatches ?? []); setExternalEvidence(next.externalEvidence); setCommunity(next.community); setIntent(next.intent); setEventId(next.eventId); setTerm(text);
      pending.current = null;
      try {
        window.sessionStorage.setItem('carzbot:last-search:v2', JSON.stringify({ ts: Date.now(), payload: next }));
      } catch {
        /* ignore storage quota errors */
      }
      // Stay on the same pathname (`/` when home, `/search` when on `/search`) so Next.js 16 App Router
      // history patching NEVER triggers a cross-route transition & duplicate POST /api/search!
      if (!initialModelId) {
        const targetPath = home ? `/?q=${encodeURIComponent(text)}` : `/search?q=${encodeURIComponent(text)}`;
        window.history.replaceState(null, '', targetPath);
      }
    } catch {
      measure('failure', 'search');
      console.error('Search request failed');
      setError(t("تعذّر الاتصال. حاول مرة أخرى."));
    } finally {
      inFlightRef.current = false;
      setBusy(false);
    }
  }

  const engineOptions = [...new Set(allHits.flatMap(hit => hit.applications.flatMap(a => String(a.engine_code ?? '').split(/[;,/\s]+/)).filter(Boolean)))];
  const references=displayHits.filter(h=>h.scopeEvidence==='regional_model').map(h=>({
    id:h.id,mpn:h.mpn,category:h.category,manuals:h.manuals,qualifier:String(h.applications[0]?.qualifier??''),
    models:[...new Set([...h.applications,...(h.related??[])].map(a=>String(a.model)))],
    eventId:displayEventId,vote:showCached?cached.votes?.[h.id]:undefined
  }));
  const regional=engineChoice?[]:[...references,...modelRefs.filter(r=>!selectedPart||selectedPart===r.category)];
  const undatedOnly=regional.length>0&&displayHits.length===references.length;
  const specs=engineChoice||selectedPart?[]:displayIntent?.serviceSpecs??[];
  const leads=engineChoice?[]:(displayIntent?.supplierReferences??[]).filter(r=>!selectedPart||r.category===selectedPart);
  const engines=selectedPart?[]:(displayIntent?.engineRecords??[]).filter(r=>!chosenCode||r.code===chosenCode&&(!chosenPower||r.kw===Number(chosenPower)));
  const noResults = !engines.length && !leads.length && !specs.length && !regional.length && !displayFamilyParts.length && !displayOwnerReports.length && !displayEvMatches.length && !displayIntent?.diagnostic && !displayIntent?.vinDecoded && !displayIntent?.chooseFilter && !activePendingPart && (displayIntent?.requestedYears?.length??0)<2 && !displayHits.length && !displayCommunity.length && !displayEvidence.length && !isLocked && !displayIntent?.clarification;

  const refinement=[!displayIntent?.engineCode&&chosenCode,!displayIntent?.powerKw&&chosenPower&&chosenPower+' kW'].filter(Boolean).join(' ');
  const yearTerm=[displayTerm,refinement,selectedPart&&CATEGORY[selectedPart]?.label].filter(Boolean).join(' ');
  const variants=new Map<string,string>();
  if(displayIntent?.brand==='VGV'&&displayIntent.model&&!displayIntent.compareWith){
    for(const a of allHits.flatMap(hit=>hit.applications)){
      const code=String(a.engine_code??'');
      const kw=applicationPower(a.qualifier);
      const litres=String(a.qualifier).match(/\d+\.\d/)?.[0];
      if(!code||!kw)continue;
      variants.set(code+' '+kw+' kW',[code,litres&&litres+' L',kw+' kW'].filter(Boolean).join(' · '));
    }
  }
  const vehicleSearch=displayIntent?.vehicleInfo&&displayIntent.category&&!displayIntent.unresolvedVehicle&&
    !displayIntent.engineHint&&!displayIntent.powerKw&&!displayIntent.engineCode&&!displayIntent.generation&&!displayIntent.exactNumber&&!displayIntent.side
    ?[vehicleLabel(displayIntent.vehicleInfo.brand,displayIntent.vehicleInfo.model),displayIntent.year].filter(Boolean).join(' '):null;

  const showHomeHero = home && !displayTerm && !busy && !guidedFilter && !activePendingPart;

  return (
    <section className={`mx-auto w-full min-w-0 max-w-[780px] px-5 ${showHomeHero ? 'cb-hero flex flex-1 flex-col justify-center py-16 sm:py-24' : 'py-4 sm:py-8'}`}>
      {showHomeHero && (
        <div className="mb-7 text-center motion-safe:animate-in motion-safe:fade-in motion-safe:duration-500">
          <h1 className="text-[clamp(2rem,5vw,3.6rem)] font-black leading-tight tracking-tight text-slate-950">{t("ابحث عن قطعة")} <span className="text-[#17695f]">{t("عربيتك")}</span></h1>
          <p className="mt-3 text-sm leading-7 text-slate-500 sm:text-base">{en ? 'Type your car, part, or problem in plain words — or paste a part number or VIN.' : 'اكتب اسم عربيتك أو القطعة بالطريقة العادية — أو حتى أوصف المشكلة.'}</p>
        </div>
      )}

      <SearchEntry
        value={q}
        change={val => {
          setQ(val);
          if (!val.trim()) { setGuidedFilter(false); setPendingPart(null); }
        }}
        run={override => void run(override)}
        disabled={busy || isLocked}
        busy={busy}
        home={showHomeHero}
        onPickPart={(part, cat) => openLayer2(part, cat)}
      />

      {/* LAYER 1: Instant "Which filter?" visual guide when user types "فلتر" without a car */}
      {guidedFilter && !isLocked && (
        <FilterGuide
          choose={(part, cat) => openLayer2(part, cat)}
        />
      )}

      {/* LAYER 2: Brand & Model Picker whenever a part was chosen/typed WITHOUT a car */}
      {activePendingPart && !isLocked && (
        <PartVehiclePicker
          key={`${activePendingPart.category ?? ''}:${activePendingPart.label}`}
          partLabel={activePendingPart.label}
          partCategory={activePendingPart.category}
          disabled={busy}
          onSelectVehicle={fullQuery => void run(fullQuery)}
          onChangePart={() => {
            setPendingPart(null);
            setGuidedFilter(true);
            setQ(en ? 'filter' : 'فلتر');
          }}
        />
      )}

      {showHomeHero && (
        <QuickCarFinder
          onSearch={text => void run(text)}
          onPickPart={(part, cat) => openLayer2(part, cat)}
        />
      )}

      {effectiveRemaining !== null && !isLocked && (
        <div className="mt-3 flex justify-center">
          <p className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white/90 px-3.5 py-1 text-xs font-semibold text-slate-600 shadow-2xs">
            <span>
              {en
                ? `${effectiveRemaining} of 20 free searches left`
                : `متبقي ${effectiveRemaining} من 20 بحث مجاني`}
            </span>
            {effectiveRemaining <= 5 && (
              <Link href="/login" className="font-extrabold text-teal-800 underline underline-offset-2">
                {en ? 'Sign in for unlimited' : 'سجّل الدخول لبحث غير محدود'}
              </Link>
            )}
          </p>
        </div>
      )}
      {isLocked && (
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4">
          <p className="text-sm">{t("سجّل الدخول لإكمال البحث.")}</p>
          <Link className="rounded-xl bg-slate-950 px-5 py-2 text-sm text-white" href={q.trim() ? `/login?q=${encodeURIComponent(q.trim())}` : "/login"}>{t("تسجيل الدخول")}</Link>
        </div>
      )}
      {error && (
        <div role="alert" className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          <p>{t(error)}</p>
          <button type="button" onClick={() => void run(q)} className="rounded-lg border border-red-300 bg-white px-3 py-1.5 font-bold">{t("حاول تاني")}</button>
        </div>
      )}
      {busy && <ResultSkeleton />}

      {displayTerm && !activePendingPart && (
        <section className="mt-6 space-y-5" aria-live="polite">
          {/* Smart Typo Recovery Pill (skip redundant symptom pill when full DiagnosticCard is shown) */}
          {(displayIntent?.correctedTo || (displayIntent?.symptomHint && !displayIntent?.diagnostic)) && (
            <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-teal-200 bg-teal-50/70 px-4 py-2.5 text-xs font-bold text-teal-950">
              <Sparkles size={14} className="shrink-0 text-teal-700" aria-hidden />
              {displayIntent.correctedTo && (
                <span>
                  {en
                    ? `Understood your search as: "${displayIntent.correctedTo}"`
                    : `فهمنا قصدك تلقائياً: «${displayIntent.correctedTo}»`}
                </span>
              )}
              {displayIntent.symptomHint && !displayIntent.diagnostic && (
                <span>
                  {en
                    ? `Matched symptom to: ${displayIntent.symptomHint.labelEn}`
                    : `القطعة المناسبة للوصف ده: ${displayIntent.symptomHint.labelAr}`}
                </span>
              )}
            </div>
          )}

          {/* Smart Diagnostic Symptom Helper Card (e.g. "في صوت خشخشة فالعربية") */}
          {displayIntent?.diagnostic && (
            <DiagnosticCard
              advice={displayIntent.diagnostic}
              vehicleLabelText={
                displayIntent.brand && displayIntent.model
                  ? [displayIntent.brand, displayIntent.model.toUpperCase()].join(' ')
                  : null
              }
              onPickCause={(searchLabel, cat) => {
                if (displayIntent.brand && displayIntent.model) {
                  void run(`${searchLabel} ${displayIntent.brand} ${displayIntent.model}`);
                } else {
                  openLayer2(searchLabel, cat);
                }
              }}
            />
          )}

          {/* Inline Decoded VIN Card (when a mechanic or driver pastes a 17-char VIN into main search!) */}
          {displayIntent?.vinDecoded && (
            <VinResultCard vin={displayIntent.vinDecoded} onSearchCar={carQ => void run(carQ)} />
          )}

          {/* 1. CAR PHOTO HERO CARD (Top of results — clean, visual, zero clutter!) */}
          {displayIntent?.vehicleInfo && (
            <VehicleContext
              vehicle={displayIntent.vehicleInfo}
              year={displayIntent.year}
              oil={displayIntent.category === 'oil_filter'}
              requested={displayIntent.requestedYears}
              onYear={isLocked ? undefined : year => void run(changeQueryYear(yearTerm, year))}
            />
          )}

          {/* Side-by-side comparison header (only when user explicitly compares two cars) */}
          {displayIntent?.compareWith && (
            <div className="rounded-3xl border border-teal-200 bg-teal-50/60 p-4 text-sm text-teal-950">
              <h3 className="font-bold">{en ? 'Compare vehicles' : 'مقارنة العربيات'}</h3>
              <div className="my-3 grid gap-3 md:grid-cols-2">
                {[displayIntent, displayIntent.compareWith].map((v, i) => {
                  const name = vehicleLabel(
                    v.brand ?? '',
                    (v.model ?? '').replace(/[a-z0-9]+/gi, word =>
                      word.length < 3 || /\d|^(?:viii|vii|iii|iv)$/.test(word) ? word.toUpperCase() : word[0].toUpperCase() + word.slice(1)
                    )
                  );
                  const photo = displayIntent.comparisonPhotos?.[i];
                  return (
                    <div key={i} className="flex min-w-0 items-center gap-3 rounded-2xl bg-white p-3">
                      {photo && <div className="w-[41%] max-w-36 shrink-0"><ModelPhoto photo={photo} label={name} /></div>}
                      <div className="min-w-0 flex-1 space-y-2">
                        <p className="text-base font-extrabold"><bdi>{name}</bdi></p>
                        <YearPicker value={v.year} vehicle={name} onChange={isLocked ? undefined : y => void run(changeQueryYear(displayTerm, y, i))} />
                      </div>
                    </div>
                  );
                })}
              </div>
              <TechnicalComparison key={[displayTerm, engineChoice, selectedPart].join('|')} hits={displayHits} leads={leads} engines={engines} expanded />
            </div>
          )}

          {/* Server-side Layer 1 (when user typed "فلتر + جيتور X70" — filter type unclear, car already known!) */}
          {displayIntent?.chooseFilter && !isLocked && (
            <FilterGuide
              vehicleLabel={
                displayIntent.brand && displayIntent.model
                  ? [vehicleLabel(displayIntent.brand, displayIntent.model), displayIntent.year].filter(Boolean).join(' ')
                  : displayIntent.brand ?? null
              }
              choose={(part, cat) => {
                const next = displayTerm.replace(/(^|\s)(?:فلتر|فيلتر|الفلتر|فلاتر|الفلاتر|filters?|fliter|filtre)(?=\s|$|[?؟،,])/iu, (_, prefix) => prefix + part);
                if (displayIntent.model && next !== displayTerm) void run(next);
                else openLayer2(part, cat);
              }}
            />
          )}

          {/* Brand-only clarification (e.g. "فلتر زيت جيتور" -> pick Jetour model!) */}
          {displayIntent?.unresolvedVehicle && !displayIntent.chooseFilter && displayIntent.clarification && (
            <div className="rounded-3xl border border-amber-200 bg-amber-50 p-5" role="group" aria-label={t("تحديد العربية")}>
              <p className="font-black text-slate-950">{displayIntent.clarification === 'engine' ? t("حدد المحرك أو كود المحرك") : displayIntent.clarification === 'variant' ? t("حدد جيل العربية") : t("حدد موديل العربية")}</p>
              {displayIntent.vehicleOptions.length > 0 ? (
                <VehicleChoices family={displayIntent.family} term={displayTerm} options={displayIntent.vehicleOptions} brand={displayIntent.brand} locked={isLocked} search={query => void run(query)} />
              ) : (
                <form className="mt-3 flex flex-wrap gap-2" onSubmit={e => {
                  e.preventDefault();
                  if (clarification.trim()) {
                    const base = displayIntent.clarification === 'engine' ? q.replace(/(?:^|\s)[0-9٠-٩][.,٫][0-9٠-٩](?:\s*(?:turbo|t|l|لتر|تيربو))?(?=\s|$)/i, '') : q;
                    void run(base + ' ' + clarification.trim());
                  }
                }}>
                  <label className="sr-only" htmlFor="vehicle-clarification">{t("الموديل أو المحرك")}</label>
                  <input id="vehicle-clarification" value={clarification} onChange={e => setClarification(e.target.value)} placeholder={t("جيل الموديل أو كود المحرك")} className="min-w-0 flex-1 rounded-xl border bg-white px-3 py-2 text-sm" />
                  <button type="submit" disabled={!clarification.trim() || busy || isLocked} className="rounded-xl bg-[#123e3a] px-4 py-2 text-sm font-bold text-white disabled:opacity-60">{t("تحديث البحث")}</button>
                </form>
              )}
            </div>
          )}

          {/* Optional engine variant filter when a model genuinely has multiple engines */}
          {variants.size > 1 && (
            <div className="rounded-2xl border border-slate-200 bg-white p-4 text-sm">
              <p className="font-bold text-slate-900">{en ? 'Which engine do you have?' : 'موتور عربيتك إيه؟'}</p>
              <div className="mt-2.5 flex flex-wrap gap-2">
                {['', ...variants.keys()].map(code => (
                  <button
                    key={code}
                    type="button"
                    aria-pressed={engineChoice === code}
                    className="cb-pill min-h-10 rounded-xl border px-3 text-xs font-bold text-teal-950 aria-pressed:bg-teal-900 aria-pressed:text-white"
                    onClick={() => { setEngineChoice(code); setSelectedPart(''); }}
                  >
                    {code ? <bdi dir="ltr">{variants.get(code)}</bdi> : en ? 'All' : 'الكل'}
                  </button>
                ))}
              </div>
            </div>
          )}

          {allHits.length > 0 && !(displayIntent?.brand === 'VGV' && displayIntent.model) && engineOptions.length > 1 && !displayIntent?.compareWith && !displayIntent?.engineCode && (
            <details className="rounded-2xl border border-slate-200/80 bg-slate-50/70">
              <summary className="cursor-pointer px-4 py-2.5 text-xs font-bold text-slate-600 hover:text-teal-900">
                {en ? `Filter by engine code (${engineOptions.length} — for mechanics)` : `تصفية حسب كود الموتور (${engineOptions.length} — للفنيين)`}
              </summary>
              <div className="px-4 pb-3.5 pt-1">
                <label htmlFor="engine-choice" className="sr-only">{t("تصفية حسب المحرك")}</label>
                <select id="engine-choice" value={engineChoice} onChange={e => { setEngineChoice(e.target.value); setSelectedPart(''); }} className="w-full rounded-xl border bg-white px-3 py-2 text-sm">
                  <option value="">{t("كل المحركات")}</option>
                  {engineOptions.map(code => <option key={code} value={code}>{code}</option>)}
                </select>
              </div>
            </details>
          )}

          {/* Part category tabs when browsing all parts of one vehicle */}
          {displayIntent?.mode === 'vehicle' && parts.length > 1 && (
            <div className="flex flex-wrap items-center gap-2" role="group" aria-label={en ? 'Filter by part' : 'تصفية حسب القطعة'}>
              {['', ...parts].map(key => (
                <button
                  key={key}
                  type="button"
                  aria-pressed={selectedPart === key}
                  onClick={() => setSelectedPart(key)}
                  className="cb-pill flex min-h-10 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-teal-950 hover:border-teal-600 aria-pressed:border-teal-800 aria-pressed:bg-teal-50"
                >
                  {key.endsWith('_filter') && <span className="block h-6 w-8"><FilterIllustration category={key} /></span>}
                  {key ? t(CATEGORY[key]?.label ?? key) : en ? 'All parts' : 'كل القطع'}
                </button>
              ))}
            </div>
          )}

          {/* No results state */}
          {noResults && displayIntent?.catalogEmpty && (
            <div role="status" className="rounded-3xl border border-teal-100 bg-teal-50 p-5 text-teal-950">
              <h3 className="font-bold">{en ? 'The parts catalog is awaiting publication' : 'كتالوج قطع الغيار لسه ما اتنشرش'}</h3>
              <p className="mt-2 text-sm">{en ? 'We saved your search to help prioritize missing parts. This search did not use a free search.' : 'سجلنا بحثك عشان نعرف إيه القطع المطلوبة، ومخصمناش حاجة من رصيد البحث المجاني.'}</p>
            </div>
          )}
          {noResults && !displayIntent?.catalogEmpty && !(displayIntent?.category === 'oil_filter' && !displayIntent.year && displayIntent.vehicleInfo?.filterYears.length) && (
            <div className="rounded-3xl border border-slate-200 bg-white p-7">
              <h3 className="font-bold text-slate-950">{displayIntent?.compareWith ? t("مفيش مرجع مشترك بالشروط دي في البيانات الحالية") : displayIntent?.unresolvedVehicle ? t("محتاجين تحدد موديل العربية بشكل أدق") : t("لم نجد قطعة موثقة للبحث ده")}</h3>
              {vehicleSearch && (
                <button type="button" className="mt-3 rounded-xl bg-teal-900 px-4 py-2 text-sm font-bold text-white" onClick={() => void run(vehicleSearch)}>
                  {en ? 'Search all parts for' : 'ابحث عن كل قطع'} <bdi>{vehicleSearch}</bdi>
                </button>
              )}
              {displayIntent?.undatedCount ? (
                <div className="mt-3 space-y-3 text-sm leading-6">
                  <p>{en ? 'Some listings name this model without a year. They cannot confirm your selected year.' : 'في مصادر بتذكر الموديل من غير سنة، فمش ممكن نأكد السنة اللي اخترتها.'}</p>
                  <button className="rounded-xl bg-teal-900 px-4 py-2 font-bold text-white" onClick={() => void run(removeQueryYear(displayTerm))}>
                    {en ? 'Search without year' : 'ابحث بدون سنة'} · {displayIntent.undatedCount} {en ? 'undated' : 'بدون سنة'}
                  </button>
                </div>
              ) : (
                <p className="mt-2 text-sm leading-7 text-slate-600">{displayIntent?.unresolvedVehicle ? t("اكتب اسم الماركة والموديل وسنة واحدة.") : t("جرّب كتابة اسم القطعة والموديل بشكل مختلف. ممكن تكون بيانات العربية لسه ناقصة عندنا.")}</p>
              )}
              <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-4 text-xs">
                <Link href="/brands" className="rounded-xl bg-teal-50 px-3.5 py-2 font-extrabold text-teal-950 hover:bg-teal-100">
                  {en ? 'Browse brands →' : 'تصفح الماركات ←'}
                </Link>
                <Link href="/ev" className="rounded-xl bg-emerald-50 px-3.5 py-2 font-extrabold text-emerald-950 hover:bg-emerald-100">
                  {en ? 'Egypt EV & Hybrid Hub →' : 'دليل الكهرباء والهايبرد في مصر ←'}
                </Link>
                <Link href="/vin" className="rounded-xl bg-slate-100 px-3.5 py-2 font-extrabold text-slate-800 hover:bg-slate-200">
                  {en ? 'VIN / OEM Lookup →' : 'فحص الشاسيه أو رقم القطعة ←'}
                </Link>
              </div>
            </div>
          )}

          {/* 1b. EGYPT EV & HYBRID GUIDE / ADAPTERS / FILTERS */}
          {displayEvMatches.length > 0 && (
            <section className="space-y-4" aria-label={en ? 'EV & Hybrid Matches' : 'نتائج الكهرباء والهايبرد'}>
              {displayEvMatches.map(item => (
                <EvMatchCard key={item.id} item={item} exactMode={!!displayIntent?.exactNumber} />
              ))}
            </section>
          )}

          {/* 2. SIMPLE FAMILY PART CARDS (Part Photo + Part Name + Simple 3-Column Alternatives Table) */}
          {displayFamilyParts.length > 0 && (
            <section className="space-y-4" aria-label={en ? 'Matching Parts & Alternatives' : 'القطع والبدائل'}>
              {familySystems.length > 1 && (
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    aria-pressed={!familySystem}
                    onClick={() => setFamilySystem('')}
                    className={`cb-pill rounded-full border px-3 py-1 text-xs font-bold ${!familySystem ? 'border-teal-900 bg-teal-900 text-white' : 'border-slate-200 bg-white text-slate-700'}`}
                  >
                    {en ? 'All' : 'الكل'} ({displayFamilyParts.length})
                  </button>
                  {familySystems.map(sys => {
                    const sysAr: Record<string, string> = {
                      filters: 'فلاتر',
                      brakes: 'فرامل',
                      cooling_ac: 'تبريد وتكييف',
                      ignition: 'إشعال وبوجيهات',
                      suspension_steering: 'عفشة ومساعدين',
                      drivetrain: 'فتيس ودبرياج',
                      fuel_exhaust: 'بنزين وشكمان',
                      electrical: 'كهرباء وبطارية',
                      engine: 'موتور',
                      wipers_lighting: 'مساحات وإضاءة',
                      body_wheels_fluids: 'زيوت وسوائل وهيكل',
                    };
                    const sysEn: Record<string, string> = {
                      filters: 'Filters',
                      brakes: 'Brakes',
                      cooling_ac: 'Cooling & A/C',
                      ignition: 'Ignition',
                      suspension_steering: 'Suspension & Steering',
                      drivetrain: 'Drivetrain',
                      fuel_exhaust: 'Fuel & Exhaust',
                      electrical: 'Electrical',
                      engine: 'Engine',
                      wipers_lighting: 'Wipers & Lighting',
                      body_wheels_fluids: 'Fluids & Body',
                    };
                    const label = en ? (sysEn[sys] ?? sys.replaceAll('_', ' ')) : (sysAr[sys] ?? sys.replaceAll('_', ' '));
                    return (
                      <button
                        key={sys}
                        type="button"
                        aria-pressed={familySystem === sys}
                        onClick={() => setFamilySystem(familySystem === sys ? '' : sys)}
                        className={`cb-pill rounded-full border px-3 py-1 text-xs font-bold ${familySystem === sys ? 'border-teal-900 bg-teal-900 text-white' : 'border-slate-200 bg-white text-slate-700'}`}
                      >
                        {label} ({displayFamilyParts.filter(p => p.system === sys).length})
                      </button>
                    );
                  })}
                </div>
              )}
              {scopedFamilyParts.map(part => part.productSources ? (
                <article key={part.id} className="rounded-2xl border border-slate-200 bg-white p-5 text-slate-900">
                  <p className="text-sm font-bold text-teal-800">{en ? 'Product identification only' : 'بيانات المنتج فقط'}</p>
                  <h3 className="mt-2 text-lg font-bold"><bdi>{part.nameEn}</bdi></h3>
                  <p><bdi>{part.specs}</bdi></p>
                  <p className="my-3 rounded-lg bg-amber-50 p-3 text-amber-950">{en ? 'Vehicle compatibility has not been confirmed.' : part.warnings}</p>
                  <div className="flex flex-wrap gap-4 text-sm text-teal-800 underline">
                    {part.productSources.map(url=><a key={url} href={url} target="_blank" rel="noreferrer">{new URL(url).hostname}</a>)}
                  </div>
                </article>
              ) : (
                <FamilyPartCard
                  key={part.id}
                  part={part}
                  eventId={displayEventId}
                  initialVote={showCached ? cached.votes?.[part.id] : undefined}
                  excludeBrand={displayIntent?.brand}
                  excludeModel={displayIntent?.model}
                  defaultExpanded={!!displayIntent?.exactNumber || !!displayIntent?.engineCode}
                />
              ))}
            </section>
          )}

          {/* 3. SIMPLE CATALOG PART CARDS (Part Photo + Part Name + Simple 3-Column Alternatives Table) */}
          {displayHits.filter(h => h.scopeEvidence !== 'community_oil' && h.scopeEvidence !== 'regional_model').map(hit => (
            <CatalogCard
              key={hit.id}
              hit={hit}
              year={displayIntent?.year}
              comparison={displayIntent?.compareWith}
              exactMode={!!displayIntent?.exactNumber || !!displayIntent?.engineCode}
              searchedBrand={displayIntent?.brand}
              searchedModel={displayIntent?.model}
              initialVote={showCached ? cached.votes?.[hit.id] : undefined}
              eventId={displayEventId}
            />
          ))}

          {/* 4. EGYPT OWNERS GROUP REPORTS (Compact heading — details tucked inside each card's dropdown) */}
          {displayOwnerReports.length > 0 && (
            <section className="space-y-3" aria-label={en ? 'Egypt Owners Group Reports' : 'تجارب ملاك جروب VGV مصر'}>
              <h3 className="px-1 text-xs font-extrabold text-amber-900">
                {en
                  ? `Owner-reported alternatives (${displayOwnerReports.length})`
                  : `بدائل من تجارب الملاك (${displayOwnerReports.length})`}
              </h3>
              {displayOwnerReports.slice(0, displayIntent?.mode === 'vehicle' ? 6 : 20).map(report => (
                <OwnerReportCard key={report.id} report={report} />
              ))}
              {displayIntent?.mode === 'vehicle' && displayOwnerReports.length > 6 && (
                <Link
                  href="/families/vgv?tab=owners"
                  className="inline-flex items-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-4 py-2 text-xs font-extrabold text-amber-950 transition hover:bg-amber-100"
                >
                  {en
                    ? `All owner reports (${displayOwnerReports.length}) →`
                    : `كل تجارب الملاك (${displayOwnerReports.length}) ←`}
                </Link>
              )}
            </section>
          )}

          {/* Service specifications & regional refs (tucked cleanly underneath main cards) */}
          {specs.length > 0 && <ServiceSpecs key={displayTerm} entries={specs} expanded={!!displayIntent?.category || !displayHits.length} />}
          {undatedOnly && <p className="text-sm text-slate-700">{displayIntent?.year || displayIntent?.compareWith?.year ? (en ? 'No application confirms the selected year.' : 'مفيش تطبيق موثّق للسنة المختارة.') : (en ? 'Only model-level references are available.' : 'المتاح أرقام للموديل بس.')}</p>}
          {regional.length > 0 && (
            <details key={displayTerm + selectedPart} className="rounded-2xl border border-slate-200 bg-slate-50/70">
              <summary className="cursor-pointer p-4 text-xs font-bold text-slate-700">
                {en ? `Factory reference numbers without year (${regional.length})` : `أرقام مرجعية من المصنع بدون سنة موديل (${regional.length})`}
              </summary>
              <div className="px-4 pb-4">
                <RegionalParts entries={regional} yearSelected={!!displayIntent?.year} />
              </div>
            </details>
          )}

          {displayHits.some(h => h.scopeEvidence === 'community_oil') && (
            <section className="space-y-3" aria-label={t("بيانات فلاتر غير موثقة")}>
              <h3 className="font-bold">{t("أرقام من")} <bdi>OilSpec Commons</bdi></h3>
              <CommunityConnections key={displayTerm} hits={displayHits.filter(h => h.scopeEvidence === 'community_oil')} />
              {displayHits.filter(h => h.scopeEvidence === 'community_oil').map(hit => (
                <CatalogCard key={hit.id} hit={hit} initialVote={showCached ? cached.votes?.[hit.id] : undefined} eventId={displayEventId} />
              ))}
            </section>
          )}

          {!selectedPart && displayCommunity.length > 0 && (
            <section className="space-y-3" aria-label={t("تقارير مجتمع غير موثقة")}>
              <h3 className="pt-2 text-sm font-bold text-slate-800">{t("من خبرة ملّاك العربيات")} <span className="text-xs font-normal text-slate-500">{t("— مصدر منفصل وغير موثق")}</span></h3>
              {displayCommunity.map(g => <CommunityCard key={g.id} group={g} initialVote={showCached ? cached.votes?.[g.id] : undefined} eventId={displayEventId} />)}
            </section>
          )}

          {displayEvidence.length > 0 && (
            <section className="rounded-3xl border border-amber-200 bg-amber-50 p-5" aria-label={t("مصادر خارجية غير متحققة")}>
              <h3 className="font-bold">{t("إشارات من مصادر خارجية — تحتاج إلى مراجعة")}</h3>
              <p className="mt-2 text-sm leading-6 text-amber-900">{t("هذه ليست سجلات توافق معتمدة ولا توصيات تركيب، ولا تدخل في كتالوج CarzBot المنشور.")}</p>
              {displayEvidence.map(item => (
                <article key={item.key} className="mt-4 border-t border-amber-200 pt-4">
                  <p className="font-semibold">{item.name}</p>
                  <p className="mt-1 text-sm">{item.category}{item.manufacturer ? ` · ${item.manufacturer}` : ''}</p>
                  {item.identifier && <p dir="ltr" className="mt-1 text-sm">{item.identifier}</p>}
                  {item.provenance.map(source => <a key={`${source.providerId}:${source.recordId}`} href={source.sourceUrl} target="_blank" rel="noopener noreferrer" className="mt-2 block break-all text-xs underline">{source.providerId} {t("· المصدر")}</a>)}
                </article>
              ))}
            </section>
          )}
        </section>
      )}
    </section>
  );
}
