"use client";
import { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  ExternalLink,
  ShieldAlert,
  Wrench,
} from 'lucide-react';
import { useEnglish } from './language';
import { PartVisual } from './part-visual';
import { AlternativesTable, type AlternativeCarRow } from './alternatives-table';
import { ResultFeedback, type Vote } from './result-feedback';
import type { ConfidenceTier, DonorRegion, FamilyPart, FamilyReplacement, PhotoCredit } from '@/lib/search/families/types';

// Prioritize globally recognized household brands inside the expandable mechanic drawer
const POPULAR_BRANDS = [
  'mann-filter',
  'mann',
  'bosch',
  'mahle',
  'knecht',
  'ngk',
  'denso',
  'brembo',
  'trw',
  'filtron',
  'wix',
  'sangsin',
  'kyb',
  'gates',
  'big filter',
  'masuma',
  'hengst',
  'purflux',
  'valeo',
  'varta',
  'osram',
  'philips',
  'skf',
  'sakura',
];

const TIER_RANK: Record<ConfidenceTier, number> = {
  manufacturer_catalog: 1,
  shared_oe_cross_ref: 2,
  vgv_regional_oem: 3,
  manual_spec: 4,
  dimensional_match: 5,
  supplier_catalog_lead: 6,
  community_unverified: 7,
};

function brandPopularity(brand: string): number {
  const b = brand.toLowerCase();
  const idx = POPULAR_BRANDS.findIndex(p => b.includes(p));
  return idx === -1 ? 99 : idx;
}

function sortFriendlyReplacements(list: FamilyReplacement[]): FamilyReplacement[] {
  return [...list].sort((a, b) => {
    const aVerified = TIER_RANK[a.tier] <= 4 ? 0 : 1;
    const bVerified = TIER_RANK[b.tier] <= 4 ? 0 : 1;
    if (aVerified !== bVerified) return aVerified - bVerified;
    const popDiff = brandPopularity(a.brand) - brandPopularity(b.brand);
    if (popDiff !== 0) return popDiff;
    return TIER_RANK[a.tier] - TIER_RANK[b.tier];
  });
}

export const REGION_META: Record<
  DonorRegion,
  { en: string; ar: string; pill: string; active: string; dot: string }
> = {
  European: {
    en: 'European',
    ar: 'أوروبي',
    pill: 'border-indigo-200 bg-indigo-50/80 text-indigo-900',
    active: 'bg-indigo-700 text-white border-indigo-700',
    dot: 'bg-indigo-500',
  },
  Chinese: {
    en: 'Chinese',
    ar: 'صيني',
    pill: 'border-rose-200 bg-rose-50/80 text-rose-900',
    active: 'bg-rose-700 text-white border-rose-700',
    dot: 'bg-rose-500',
  },
  Japanese_Korean: {
    en: 'Japanese & Korean',
    ar: 'ياباني وكوري',
    pill: 'border-emerald-200 bg-emerald-50/80 text-emerald-900',
    active: 'bg-emerald-700 text-white border-emerald-700',
    dot: 'bg-emerald-500',
  },
  American: {
    en: 'American',
    ar: 'أمريكي',
    pill: 'border-sky-200 bg-sky-50/80 text-sky-900',
    active: 'bg-sky-700 text-white border-sky-700',
    dot: 'bg-sky-500',
  },
};

const MODEL_LABELS: Record<string, string> = {
  u70: 'U70',
  'u70-pro': 'U70 Pro',
  'u70-pro-plus': 'U70 Pro Plus',
  'u70-plus': 'U70 Plus',
  u75: 'U75',
  'u75-plus': 'U75 Plus',
  vx7: 'VX7',
  'bolden-s6': 'Bolden S6',
  'bolden-s7': 'Bolden S7',
  'bolden-s9': 'Bolden S9',
  f16: 'F16',
  tx7: 'TX7',
};

function CopyPill({ value }: { value: string }) {
  const en = useEnglish();
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={() => {
        navigator.clipboard?.writeText(value).catch(() => {});
        setCopied(true);
        setTimeout(() => setCopied(false), 1600);
      }}
      className={`cb-pill inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-bold ${
        copied
          ? 'cb-pop bg-emerald-600 text-white'
          : 'bg-slate-100 text-slate-600 hover:bg-teal-100 hover:text-teal-900'
      }`}
      title={en ? 'Copy part number' : 'نسخ رقم القطعة'}
      aria-label={(en ? 'Copy ' : 'نسخ ') + value}
    >
      {copied ? (
        <>
          <Check size={12} />
          <span>{en ? 'Copied' : 'اتنسخ'}</span>
        </>
      ) : (
        <Copy size={12} />
      )}
    </button>
  );
}

// Strip parenthetical technical codes (e.g. "(2.0T GDI HY4C20B)") from everyday titles so normal customers see a clean, human-readable part name
function cleanPartTitle(title: string): string {
  const cleaned = title.replace(/\s*\([^)]*\)\s*/g, ' ').replace(/\s+/g, ' ').trim();
  return cleaned || title;
}

// Infer the true owner family brand from part.id (e.g. "geely:..." -> "Geely", "hyundai-kia:..." -> "Hyundai / Kia")
function inferFamilyBrand(partId: string, fallback?: string): string {
  if (fallback) return fallback;
  const prefix = partId.includes(':') ? partId.split(':')[0].toLowerCase() : '';
  const map: Record<string, string> = {
    vgv: 'VGV',
    'hyundai-kia': 'Hyundai / Kia',
    'chery-jetour': 'Chery / Jetour',
    geely: 'Geely',
    'toyota-lexus': 'Toyota / Lexus',
    vag: 'VW / Skoda / SEAT / Audi',
    'nissan-renault': 'Nissan / Renault',
    'mg-saic': 'MG',
  };
  return map[prefix] ?? 'VGV';
}

function formatSlugLabel(slug: string): string {
  if (MODEL_LABELS[slug]) return MODEL_LABELS[slug];
  return slug
    .split('-')
    .map(w => (/^(?:vw|mg|ev|ad|md|hd|xd|cn7|yd|bd|rb|ql|nq5|nx4|tl|lm|a5|a7|a8|b6|b7|b8|e120|e140|e150|e170|e210|xp90|xp150|n16|n17|b17|c11|j10|j11|j12|mk1|mk2|mk4|mk5|mk6|vii|viii|q3|q5|a3|a4|es|nx|ux|ck|mk|x7|gx3|zs|hs|gt|rx5|rx9|id4|chr)$/i.test(w) ? w.toUpperCase() : w.charAt(0).toUpperCase() + w.slice(1)))
    .join(' ');
}

export function FamilyPartCard({
  part,
  eventId = null,
  initialVote,
  defaultRegion = 'ALL',
  detail = false,
  carPhoto = null,
  carLabel,
  excludeBrand,
  excludeModel,
  familyBrand,
  modelLabels,
  defaultExpanded = false,
}: {
  part: FamilyPart;
  eventId?: string | null;
  initialVote?: Vote;
  defaultRegion?: DonorRegion | 'ALL';
  compact?: boolean;
  detail?: boolean;
  carPhoto?: PhotoCredit | null;
  carLabel?: string;
  excludeBrand?: string | null;
  excludeModel?: string | null;
  familyBrand?: string;
  modelLabels?: Record<string, string>;
  defaultExpanded?: boolean;
}) {
  const en = useEnglish();
  const [showMechanic, setShowMechanic] = useState(defaultExpanded);

  const resolvedFamilyBrand = inferFamilyBrand(part.id, familyBrand);
  const sortedReps = useMemo(() => sortFriendlyReplacements(part.replacements), [part.replacements]);
  const isVgvFamily = resolvedFamilyBrand.toLowerCase() === 'vgv';
  const modelsSummary = useMemo(() => {
    const names = part.vgvModels.map(s => modelLabels?.[s] ?? formatSlugLabel(s));
    const shown = names.slice(0, 4).join(' · ');
    return names.length > 4 ? `${shown} (+${names.length - 4})` : shown;
  }, [part.vgvModels, modelLabels]);

  // Build simple 3-column rows: Brand | Model | Model Year
  const tableRows = useMemo<AlternativeCarRow[]>(() => {
    const base =
      defaultRegion === 'ALL'
        ? part.donors
        : part.donors.filter(d => d.region === defaultRegion);
    const exB = (excludeBrand || '').trim().toLowerCase();
    const exM = (excludeModel || '').trim().toLowerCase();
    const out: AlternativeCarRow[] = [];
    for (const d of base) {
      if (exB && exM && d.brand.toLowerCase() === exB && d.model.toLowerCase().includes(exM)) {
        continue;
      }
      out.push({
        brand: d.brand,
        model: d.model,
        year: d.years || '—',
        region: d.region,
      });
    }
    // If user searched a non-VGV car against VGV family DB (e.g. Audi Q5), include matching VGV cars too
    if (isVgvFamily && exB && exB !== 'vgv') {
      for (const slug of part.vgvModels) {
        out.unshift({
          brand: 'VGV',
          model: MODEL_LABELS[slug] ?? slug,
          year: slug.startsWith('bolden') ? '2024+' : slug === 'u70' ? '2019+' : '2021+',
          region: 'Chinese',
        });
      }
    }
    return out;
  }, [part.donors, part.vgvModels, defaultRegion, excludeBrand, excludeModel, isVgvFamily]);

  const friendlyTitle = cleanPartTitle(en ? part.nameEn : part.nameAr);
  const familyBrandTokens = resolvedFamilyBrand.toLowerCase().split(/\s*\/\s*/);
  const searchedOtherBrand = Boolean(
    excludeBrand && !familyBrandTokens.some(tok => excludeBrand.toLowerCase().includes(tok) || tok.includes(excludeBrand.toLowerCase())),
  );
  const searchedLabel = [excludeBrand, excludeModel]
    .filter(Boolean)
    .join(' ')
    .replace(/\b[a-z]/g, c => c.toUpperCase());
  const vehicleDisplay = carLabel || (isVgvFamily ? `VGV ${modelsSummary}` : modelsSummary);

  return (
    <article
      id={'family-' + part.id}
      className="cb-card cb-fade-up min-w-0 overflow-hidden rounded-3xl border border-slate-200/90 bg-white p-5 shadow-xs sm:p-6"
    >
      {/* 1. CAR PHOTO HERO (shown on direct part sheets or when explicitly passed) */}
      {carPhoto && (
        <div className="mb-5 flex flex-col items-center gap-4 rounded-2xl border border-slate-100 bg-slate-50/80 p-4 sm:flex-row">
          <div className="h-32 w-full overflow-hidden rounded-xl border border-slate-200 bg-white sm:h-28 sm:w-48 sm:shrink-0">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={carPhoto.src}
              alt={vehicleDisplay}
              className="h-full w-full object-cover"
            />
          </div>
          <div className="min-w-0 flex-1 text-center sm:text-start">
            <p className="text-xs font-bold text-teal-800">
              {en ? 'Selected Vehicle' : 'العربية المختارة'}
            </p>
            <p className="mt-0.5 text-xl font-black text-slate-950">
              <bdi dir="ltr">{vehicleDisplay}</bdi>
            </p>
          </div>
        </div>
      )}

      {/* 2. PART PHOTO + CLEAN PART NAME (ZERO NUMBERS OR TECHNICAL CLUTTER!) */}
      <div className="flex flex-col items-center gap-4 text-center sm:flex-row sm:items-center sm:text-start">
        <PartVisual
          category={part.photoCategory || part.category}
          label={friendlyTitle}
          size={detail ? 'lg' : 'md'}
        />

        <div className="min-w-0 flex-1">
          {part.safetySensitive && (
            <span className="mb-1.5 inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-xs font-bold text-rose-800">
              <ShieldAlert size={12} aria-hidden />
              {en ? 'Verify with a mechanic' : 'راجع مع فني قبل التركيب'}
            </span>
          )}

          {detail ? (
            <h1 className="text-2xl font-black text-slate-950 sm:text-3xl">{friendlyTitle}</h1>
          ) : (
            <h3 className="text-xl font-black text-slate-950">
              <Link
                href={`/parts/${encodeURIComponent(part.id)}`}
                className="transition hover:text-teal-800"
              >
                {friendlyTitle}
              </Link>
            </h3>
          )}

          {!carPhoto && (
            <p className="mt-1 text-xs font-medium text-slate-500" dir="auto">
              {searchedOtherBrand && searchedLabel ? (
                <>
                  {en ? 'Fits: ' : 'مطابق لـ '}
                  <bdi dir="ltr" className="font-bold text-teal-900">
                    {searchedLabel}
                  </bdi>
                  <span className="ms-1 text-slate-400">
                    {en ? '(shared part)' : '(قطعة مشتركة)'}
                  </span>
                </>
              ) : (
                <>
                  {en ? 'Vehicle: ' : 'العربية: '}
                  <bdi dir="ltr" className="font-bold text-slate-700">
                    {vehicleDisplay}
                  </bdi>
                </>
              )}
            </p>
          )}
        </div>
      </div>

      {/* 3. SIMPLE 3-COLUMN ALTERNATIVES TABLE (Donor Cars when available, or Verified Brands when specific to model) */}
      {tableRows.length > 0 ? (
        <AlternativesTable rows={tableRows} initialLimit={detail ? 10 : 6} />
      ) : sortedReps.length > 0 ? (
        <div className="mt-4">
          <h4 className="mb-2 text-sm font-extrabold text-slate-900">
            {en ? 'Verified Replacement Brands' : 'الماركات البديلة المعتمدة للقطعة'}
          </h4>
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/90 text-xs font-extrabold text-slate-600">
                  <th scope="col" className="px-3.5 py-2.5 text-start sm:px-4">
                    {en ? 'Brand' : 'الشركة البديلة'}
                  </th>
                  <th scope="col" className="px-3.5 py-2.5 text-start sm:px-4">
                    {en ? 'Model Fit' : 'الموديل'}
                  </th>
                  <th scope="col" className="px-3.5 py-2.5 text-start sm:px-4">
                    {en ? 'Type' : 'الحالة'}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {sortedReps.slice(0, 6).map((rep, idx) => (
                  <tr key={`${rep.brand}-${rep.mpn}-${idx}`} className="transition hover:bg-teal-50/40">
                    <td className="px-3.5 py-2.5 text-start font-extrabold text-slate-950 sm:px-4">
                      <bdi dir="ltr">{rep.brand}</bdi>
                    </td>
                    <td className="px-3.5 py-2.5 text-start font-semibold text-slate-800 sm:px-4">
                      <bdi dir="ltr">{modelsSummary || vehicleDisplay}</bdi>
                    </td>
                    <td className="px-3.5 py-2.5 text-start text-xs font-bold text-teal-800 sm:px-4">
                      {rep.tier === 'vgv_regional_oem'
                        ? en
                          ? 'Original OEM'
                          : 'أصلي من المصنع'
                        : rep.tier === 'manual_spec'
                          ? en
                            ? 'Owner Manual Spec'
                            : 'مواصفة الكتيّب'
                          : en
                            ? 'Verified Aftermarket'
                            : 'بديل كتالوج معتمد'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <AlternativesTable rows={[]} initialLimit={6} />
      )}

      {/* 4. COLLAPSED MECHANIC DRAWER (Part numbers, OEMs, dimensions & sources — hidden until requested!) */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
        <button
          type="button"
          aria-expanded={showMechanic}
          onClick={() => setShowMechanic(!showMechanic)}
          className="cb-pill inline-flex items-center gap-1.5 rounded-xl bg-slate-100/90 px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-teal-50 hover:text-teal-950"
        >
          <Wrench size={13} aria-hidden />
          {showMechanic
            ? en
              ? 'Hide part numbers & technical details'
              : 'إخفاء أرقام القطعة والتفاصيل الفنية'
            : en
              ? 'Show part numbers & technical details (for mechanics)'
              : 'عرض أرقام القطعة والتفاصيل الفنية (للفنيين)'}
          {showMechanic ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
        </button>

        {!detail && (
          <Link
            href={`/parts/${encodeURIComponent(part.id)}`}
            className="text-xs font-bold text-teal-800 underline-offset-4 hover:underline"
          >
            {en ? 'Open full page ↗' : 'صفحة القطعة ↗'}
          </Link>
        )}
      </div>

      {showMechanic && (
        <div className="cb-fade-up mt-4 space-y-4 rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4">
          <div className="space-y-2 rounded-xl bg-white p-3.5 text-xs">
            <p className="font-bold text-slate-900">
              {en ? part.nameEn : part.nameAr}
            </p>
            {part.oemNumbers.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="font-bold text-slate-500">
                  {en ? 'OEM Numbers:' : 'الأرقام الأصلية:'}
                </span>
                {part.oemNumbers.map(oem => (
                  <span
                    key={oem}
                    dir="ltr"
                    className="inline-flex items-center gap-1 rounded-lg bg-teal-50 px-2 py-0.5 font-mono font-bold text-teal-950"
                  >
                    <Link
                      href={`/vin?tab=oem&part=${encodeURIComponent(oem.split(/\s+/).at(-1) ?? oem)}`}
                      className="hover:underline"
                      title={en ? 'Cross-reference OEM number' : 'فحص بدائل رقم المصنع'}
                    >
                      {oem}
                    </Link>
                    <CopyPill value={oem} />
                  </span>
                ))}
              </div>
            )}
            {part.engineCodes.length > 0 && (
              <p className="text-slate-600" dir="ltr">
                <strong>{en ? 'Engine Codes:' : 'أكواد المحرك:'}</strong> {part.engineCodes.join(' · ')}
              </p>
            )}
            {part.specs && (
              <p className="leading-5 text-slate-700">
                <strong>{en ? 'Specifications: ' : 'المواصفات والمقاسات: '}</strong>
                {part.specs}
              </p>
            )}
          </div>

          {sortedReps.length > 0 && (
            <div>
              <h4 className="mb-2 text-xs font-extrabold text-slate-800">
                {en
                  ? `Verified Replacement Brands & Numbers (${sortedReps.length})`
                  : `أرقام البدائل المعتمدة بالمصادر (${sortedReps.length})`}
              </h4>
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {sortedReps.map((rep, idx) => (
                  <div
                    key={`${rep.brand}-${rep.mpn}-${idx}`}
                    className="flex items-center justify-between gap-2 rounded-xl border border-slate-200/70 bg-white px-3 py-2 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-bold text-slate-500" dir="ltr">
                        {rep.brand}
                      </p>
                      <p className="truncate font-mono font-extrabold text-slate-950" dir="ltr">
                        {rep.mpn}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <CopyPill value={rep.mpn} />
                      <a
                        href={rep.sourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="rounded-lg p-1.5 text-teal-700 hover:bg-teal-50"
                        title={en ? 'View source' : 'فتح المصدر'}
                        aria-label={`${rep.brand} ${rep.mpn} source`}
                      >
                        <ExternalLink size={13} />
                      </a>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {part.warnings && (
            <div
              role="note"
              className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs leading-5 text-amber-950"
            >
              <AlertTriangle size={14} className="mt-0.5 shrink-0 text-amber-700" aria-hidden />
              <p>{part.warnings}</p>
            </div>
          )}
        </div>
      )}

      {eventId && (
        <div className="mt-3">
          <ResultFeedback
            initialVote={initialVote}
            key={`${eventId}:${part.id}`}
            eventId={eventId}
            resultId={part.id}
          />
        </div>
      )}
    </article>
  );
}
