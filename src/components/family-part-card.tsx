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
  MapPin,
  MessageCircle,
  Phone,
  ShieldAlert,
  Store,
  Wrench,
} from 'lucide-react';
import { useEnglish } from './language';
import { PartVisual } from './part-visual';
import { cdnImageUrl } from '@/lib/media-cdn';
import { getEgyptReferencePriceBand } from '@/lib/search/egypt-price-bands';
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

function buildWhatsAppOrderUrl(raw: string | null | undefined, message: string): string | null {
  if (!raw) return null;
  let digits = raw.replace(/\D/g, '');
  if (digits.startsWith('00')) digits = digits.slice(2);
  if (digits.startsWith('01') && digits.length === 11) digits = `2${digits}`;
  else if (digits.startsWith('1') && digits.length === 10) digits = `20${digits}`;
  if (digits.length < 10) return null;
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

function formatPriceEgp(price: number): string {
  return Math.round(price).toLocaleString('en-US');
}

// Infer the true owner family brand from part.id (e.g. "geely:..." -> "Geely", "hyundai-kia:..." -> "Hyundai / Kia")
// NEVER default unknown/catalog prefixes (`p4:*`, `mannfilter:*`, `denso:*`, `kyb:*`, etc.) to 'VGV'!
function inferFamilyBrand(partId: string, donors: FamilyPart['donors'], fallback?: string): string {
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
    stellantis: 'Peugeot / Citroën / Opel',
    'changan-gwm': 'BYD / Changan / Haval / BAIC',
    'mitsubishi-suzuki': 'Mitsubishi / Suzuki',
    honda: 'Honda',
    chevrolet: 'Chevrolet',
    fiat: 'Fiat',
  };
  if (map[prefix]) return map[prefix];
  const donorBrand = donors[0]?.brand?.trim();
  if (donorBrand) return donorBrand;
  return '';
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

  const resolvedFamilyBrand = inferFamilyBrand(part.id, part.donors, familyBrand);
  const priceBand = useMemo(
    () => (part.offers?.length ? null : getEgyptReferencePriceBand(part.category)),
    [part.offers, part.category],
  );
  const sortedReps = useMemo(() => sortFriendlyReplacements(part.replacements), [part.replacements]);
  const uniqueEngineCodes = useMemo(() => {
    const seen = new Set<string>();
    const out: string[] = [];
    for (const raw of part.engineCodes ?? []) {
      const clean = raw.trim().replace(/\s+/g, ' ');
      if (!clean) continue;
      const key = clean.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(clean);
    }
    return out;
  }, [part.engineCodes]);
  const partPhotoHint = useMemo(
    () => [part.nameEn, part.nameAr, part.specs, ...part.oemNumbers, ...part.replacements.map(r => r.mpn)].join(' '),
    [part.nameEn, part.nameAr, part.specs, part.oemNumbers, part.replacements],
  );
  const isVgvFamily =
    part.id.toLowerCase().startsWith('vgv:') || resolvedFamilyBrand.toLowerCase() === 'vgv';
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
    // If user searched a non-VGV car against VGV family DB (e.g. Audi Q5), include matching VGV models ONLY
    // (strictly check MODEL_LABELS so non-VGV donor names like "Audi A3 Cabriolet" are NEVER stamped with brand 'VGV'!)
    if (isVgvFamily && exB && exB !== 'vgv') {
      for (const slug of part.vgvModels) {
        const vgvLabel = MODEL_LABELS[slug.toLowerCase()];
        if (!vgvLabel) continue;
        out.unshift({
          brand: 'VGV',
          model: vgvLabel,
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
  const vehicleDisplay =
    carLabel || (isVgvFamily ? `VGV ${modelsSummary}` : modelsSummary || resolvedFamilyBrand);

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
              src={cdnImageUrl(carPhoto.src)}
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

      {/* 2. PART PHOTO + CLEAN PART NAME (ZERO CLUTTER ABOVE THE FOLD) */}
      <div className="flex items-center gap-3.5 text-start">
        <PartVisual
          category={part.photoCategory || part.category}
          label={friendlyTitle}
          hintText={partPhotoHint}
          size={detail ? 'lg' : 'sm'}
        />

        <div className="min-w-0 flex-1">
          {detail ? (
            <h1 className="text-2xl font-black text-slate-950 sm:text-3xl">{friendlyTitle}</h1>
          ) : (
            <h3 className="text-lg font-black text-slate-950 sm:text-xl">
              <Link
                href={`/parts/${encodeURIComponent(part.id)}`}
                className="transition hover:text-teal-800"
              >
                {friendlyTitle}
              </Link>
            </h3>
          )}

          {!carPhoto && searchedOtherBrand && searchedLabel && (
            <p className="mt-0.5 text-xs font-semibold text-teal-800" dir="auto">
              <bdi dir="ltr">{searchedLabel}</bdi>
            </p>
          )}

          {/* Crisp Engine-Trim, Axle Position & Safety Pill Badges (visible even when collapsed) */}
          {(part.position || uniqueEngineCodes.length > 0 || part.safetySensitive) && (
            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
              {part.safetySensitive && (
                <span className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-[11px] font-extrabold text-rose-800">
                  <ShieldAlert size={11} aria-hidden />
                  {en ? 'Verify with a mechanic' : 'راجع مع فني قبل التركيب'}
                </span>
              )}
              {part.position && !/^(?:engine block|engine bay|all|universal)$/i.test(part.position.trim()) && (
                <span className="inline-flex items-center rounded-full border border-amber-200/80 bg-amber-50/80 px-2.5 py-0.5 text-[11px] font-extrabold text-amber-900">
                  {en
                    ? part.position
                    : /front/i.test(part.position)
                      ? 'أمامي · Front'
                      : /rear/i.test(part.position)
                        ? 'خلفي · Rear'
                        : part.position}
                </span>
              )}
              {uniqueEngineCodes[0] && (
                <bdi
                  dir="ltr"
                  className="inline-flex max-w-full truncate items-center rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 font-mono text-[11px] font-bold text-slate-700"
                >
                  {uniqueEngineCodes[0].length > 48
                    ? `${uniqueEngineCodes[0].slice(0, 48)}…`
                    : uniqueEngineCodes[0]}
                </bdi>
              )}
            </div>
          )}
        </div>
      </div>

      {/* 2b. PROMINENT FITMENT / SAFETY WARNING (ALWAYS VISIBLE ON COLLAPSED CARD) */}
      {part.warnings && (
        <div
          role="note"
          data-testid="card-fitment-warning"
          className="mt-3.5 flex items-start gap-2 rounded-2xl border border-amber-300/90 bg-amber-50/90 px-3.5 py-2.5 text-xs font-semibold leading-5 text-amber-950"
        >
          <AlertTriangle size={15} className="mt-0.5 shrink-0 text-amber-700" aria-hidden />
          <p>{part.warnings}</p>
        </div>
      )}

      {/* 3. DIRECT REPLACEMENT ONLY (Donor Cars Table OR Direct Brand/OEM Replacement) */}
      {tableRows.length > 0 ? (
        <AlternativesTable rows={tableRows} initialLimit={detail ? 10 : 5} />
      ) : sortedReps.length > 0 ? (
        <div className="mt-4 overflow-hidden rounded-2xl border border-slate-200 bg-white">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/90 text-xs font-extrabold text-slate-600">
                <th scope="col" className="px-3.5 py-2.5 text-start sm:px-4">
                  {en ? 'Replacement' : 'البديل المباشر'}
                </th>
                <th scope="col" className="px-3.5 py-2.5 text-start sm:px-4">
                  {en ? 'Part No.' : 'الرقم'}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {sortedReps.slice(0, 4).map((rep, idx) => (
                <tr key={`${rep.brand}-${rep.mpn}-${idx}`} className="transition hover:bg-teal-50/40">
                  <td className="px-3.5 py-2.5 text-start font-extrabold text-slate-950 sm:px-4">
                    <bdi dir="ltr">{rep.brand}</bdi>
                  </td>
                  <td className="px-3.5 py-2.5 text-start font-mono text-xs font-bold text-teal-900 sm:px-4">
                    <span className="inline-flex items-center gap-1.5" dir="ltr">
                      <bdi dir="ltr" className="font-mono">{rep.mpn}</bdi>
                      <CopyPill value={rep.mpn} />
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <AlternativesTable rows={[]} initialLimit={5} />
      )}

      {/* 3b. EGYPT SHOP OFFERS OR TRANSPARENT INDICATIVE EGP MARKET REFERENCE BAND */}
      {part.offers && part.offers.length > 0 ? (
        <div className="mt-4 rounded-2xl border border-emerald-200/80 bg-emerald-50/40 p-3.5 sm:p-4">
          <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs font-black text-emerald-950">
              <Store size={14} className="text-emerald-700" aria-hidden />
              <span>
                {en
                  ? `Available Shops in Egypt (${part.offers.length})`
                  : `الأسعار المتاحة في السوق المصري (${part.offers.length})`}
              </span>
            </div>
            <span className="text-[11px] font-semibold text-emerald-800/80">
              {en ? 'EGP · Direct merchant WhatsApp' : 'بالجنيه المصري · تواصل مباشر مع التاجر'}
            </span>
          </div>
          <div className="space-y-2">
            {part.offers.map((offer) => {
              const orderCode = sortedReps[0]
                ? `${sortedReps[0].brand} ${sortedReps[0].mpn}`
                : part.oemNumbers[0] || part.id;
              const carRef = searchedLabel || vehicleDisplay || resolvedFamilyBrand;
              const priceText = formatPriceEgp(offer.priceEgp);
              const waMsg = en
                ? `Hi, I found this part on CarzBot and want to check availability:\n• Vehicle: ${carRef}\n• Part: ${friendlyTitle}\n• Part No: ${orderCode}\n• Listed Price: ${priceText} EGP`
                : `السلام عليكم، لقيت القطعة دي على CarzBot وعايز أسأل عن توافرها:\n• العربية: ${carRef}\n• القطعة: ${friendlyTitle}\n• الرقم: ${orderCode}\n• السعر المعروض: ${priceText} ج.م`;
              const waUrl = buildWhatsAppOrderUrl(offer.whatsapp || offer.phone, waMsg);
              return (
                <div
                  key={offer.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200/70 bg-white px-3.5 py-2.5 shadow-2xs"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-black text-slate-950">{offer.supplierName}</span>
                      <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-700">
                        <MapPin size={11} className="text-teal-700" aria-hidden />
                        {offer.district}
                      </span>
                      <span
                        className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-extrabold ${
                          offer.stock === 'available'
                            ? 'bg-emerald-100 text-emerald-900'
                            : 'bg-amber-100 text-amber-900'
                        }`}
                      >
                        {offer.stock === 'available'
                          ? en
                            ? 'In Stock'
                            : 'متوفر'
                          : en
                            ? 'On Order'
                            : 'بالطلب'}
                      </span>
                      {offer.sponsored && (
                        <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-bold text-indigo-800">
                          {en ? 'Featured' : 'ممول'}
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      {en ? 'Updated ' : 'محدّث '}
                      <bdi dir="ltr">{offer.updatedAt.slice(0, 10)}</bdi>
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2.5">
                    <div className="text-end">
                      <p className="text-base font-black text-teal-950" dir="ltr">
                        {priceText}{' '}
                        <span className="text-xs font-extrabold text-teal-700">
                          {en ? 'EGP' : 'ج.م'}
                        </span>
                      </p>
                    </div>
                    {waUrl && (
                      <a
                        href={waUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="cb-pill inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-extrabold text-white shadow-xs transition hover:bg-emerald-700"
                      >
                        <MessageCircle size={14} aria-hidden />
                        <span>{en ? 'WhatsApp' : 'اطلب واتساب'}</span>
                      </a>
                    )}
                    {!waUrl && offer.phone && (
                      <a
                        href={`tel:${offer.phone}`}
                        className="cb-pill inline-flex items-center gap-1.5 rounded-xl bg-teal-900 px-3 py-2 text-xs font-extrabold text-white transition hover:bg-teal-800"
                      >
                        <Phone size={13} aria-hidden />
                        <span>{en ? 'Call' : 'اتصل'}</span>
                      </a>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : priceBand ? (
        <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200/80 bg-slate-50/75 px-3.5 py-2.5 text-xs">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <span className="inline-flex items-center gap-1 font-extrabold text-slate-800">
              <Store size={13} className="text-teal-700" aria-hidden />
              {en ? 'Indicative Egypt market range:' : 'سعر استرشادي في السوق المصري:'}
            </span>
            <bdi dir="ltr" className="font-mono font-black text-teal-950">
              {formatPriceEgp(priceBand.minEgp)}–{formatPriceEgp(priceBand.maxEgp)} {en ? 'EGP' : 'ج.م'}
            </bdi>
            <span className="text-[11px] text-slate-500">
              ({en ? `${priceBand.unitEn} · ${priceBand.asOfEn}` : `${priceBand.unitAr} · ${priceBand.asOfAr}`})
            </span>
          </div>
          <Link
            href="/contribute"
            className="text-[11px] font-extrabold text-teal-800 underline underline-offset-2 hover:text-teal-950"
          >
            {en ? 'Merchant? List your live price ↗' : 'تاجر قطع غيار؟ أضف سعرك ↗'}
          </Link>
        </div>
      ) : null}

      {/* 4. VIBRANT FEEDBACK BAR (ALWAYS VISIBLE) + CLEAN TECHNICAL DETAILS DROPDOWN */}
      {eventId && (
        <ResultFeedback
          initialVote={initialVote}
          key={`${eventId}:${part.id}`}
          eventId={eventId}
          resultId={part.id}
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
            ? en
              ? 'Hide details'
              : 'إخفاء التفاصيل'
            : en
              ? 'More info & technical details'
              : 'معلومات أكتر وتفاصيل فنية'}
          {showMechanic ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
        </button>
      </div>

      {showMechanic && (
        <div
          data-testid="part-details-drawer"
          className="mt-3.5 space-y-3.5 rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4"
        >
          <div className="space-y-2 rounded-xl bg-white p-3.5 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-bold text-slate-900">
                {en ? part.nameEn : part.nameAr}
              </p>
              {part.safetySensitive && (
                <span className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-[11px] font-bold text-rose-800">
                  <ShieldAlert size={12} aria-hidden />
                  {en ? 'Verify with a mechanic' : 'راجع مع فني قبل التركيب'}
                </span>
              )}
            </div>
            <p className="text-slate-600" dir="auto">
              <strong>{en ? 'Fits: ' : 'الموديلات: '}</strong>
              <bdi dir="ltr">{vehicleDisplay}</bdi>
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
                      href={`/vin?tab=oem&part=${encodeURIComponent(oem.trim())}`}
                      className="hover:underline"
                      title={en ? 'Cross-reference OEM number' : 'فحص بدائل رقم المصنع'}
                    >
                      <bdi dir="ltr" className="font-mono">{oem}</bdi>
                    </Link>
                    <CopyPill value={oem} />
                  </span>
                ))}
              </div>
            )}
            {uniqueEngineCodes.length > 0 && (
              <p className="text-slate-600">
                <strong>{en ? 'Engine Codes: ' : 'أكواد المحرك: '}</strong>
                <bdi dir="ltr" className="font-mono font-semibold text-slate-800">{uniqueEngineCodes.join(' · ')}</bdi>
              </p>
            )}
            {part.specs && (
              <p className="leading-5 text-slate-700">
                <strong>{en ? 'Specifications: ' : 'المواصفات والمقاسات: '}</strong>
                <bdi dir="auto">{part.specs}</bdi>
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
                        <bdi dir="ltr" className="font-mono">{rep.mpn}</bdi>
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

          {!detail && (
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <Link
                href={`/parts/${encodeURIComponent(part.id)}`}
                className="text-xs font-bold text-teal-800 underline-offset-4 hover:underline"
              >
                {en ? 'Open full part page ↗' : 'فتح صفحة القطعة الكاملة ↗'}
              </Link>
            </div>
          )}
        </div>
      )}
    </article>
  );
}
