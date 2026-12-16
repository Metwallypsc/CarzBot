"use client";
import { useMemo, useState } from 'react';
import { Car, ChevronDown, ChevronUp, Search } from 'lucide-react';
import { useEnglish } from './language';
import type { DonorRegion } from '@/lib/search/families/types';

export type AlternativeCarRow = {
  brand: string;
  model: string;
  year: string;
  region?: DonorRegion;
};

// Clean up any duplicated brand prefix or unclosed parenthesis
function cleanModelLabel(brand: string, model: string): string {
  const noParens = model.replace(/\s*\([^)]*\)/g, '').trim();
  const base = noParens.split(',')[0].replace(/\s+/g, ' ').trim() || model.trim();
  const b = brand.trim();
  if (base.toLowerCase().startsWith(b.toLowerCase() + ' ')) {
    return base.slice(b.length + 1).trim();
  }
  return base;
}

// Reorder rows so the initial visible preview spans diverse familiar brands instead of repeating one brand 6 times
function diversifyByBrand(rows: AlternativeCarRow[]): AlternativeCarRow[] {
  const firstPass: AlternativeCarRow[] = [];
  const rest: AlternativeCarRow[] = [];
  const seenBrands = new Set<string>();
  for (const r of rows) {
    const bk = r.brand.trim().toLowerCase();
    if (!seenBrands.has(bk)) {
      seenBrands.add(bk);
      firstPass.push(r);
    } else {
      rest.push(r);
    }
  }
  return [...firstPass, ...rest];
}

export function AlternativesTable({
  rows,
  initialLimit = 6,
  emptyEn = 'Original part specific to this model — no verified alternative from another car yet.',
  emptyAr = 'قطعة أصلية خاصة بهذا الموديل — لا يوجد بديل موثّق من عربية أخرى حالياً.',
}: {
  rows: AlternativeCarRow[];
  initialLimit?: number;
  emptyEn?: string;
  emptyAr?: string;
}) {
  const en = useEnglish();
  const [expanded, setExpanded] = useState(false);
  const [filter, setFilter] = useState('');

  // Deduplicate cleanly by brand + model, preserving clean year string
  const cleanRows = useMemo(() => {
    const map = new Map<string, AlternativeCarRow>();
    for (const r of rows) {
      const brand = r.brand.trim();
      const model = cleanModelLabel(brand, r.model);
      if (!brand || !model) continue;
      const key = `${brand.toLowerCase()}|${model.toLowerCase()}`;
      const yr = (r.year || '').trim().replace(/–\+/g, '+').replace(/-\+/g, '+');
      const prev = map.get(key);
      if (!prev) {
        map.set(key, { brand, model, year: yr, region: r.region });
      } else if (yr && !prev.year) {
        prev.year = yr;
      } else if (yr && prev.year && !prev.year.includes(yr) && prev.year.length < 18) {
        prev.year = `${prev.year} · ${yr}`;
      }
    }
    return diversifyByBrand([...map.values()]);
  }, [rows]);

  const filtered = useMemo(() => {
    const q = filter.trim().toLowerCase();
    if (!q) return cleanRows;
    return cleanRows.filter(
      r =>
        r.brand.toLowerCase().includes(q) ||
        r.model.toLowerCase().includes(q) ||
        r.year.toLowerCase().includes(q)
    );
  }, [cleanRows, filter]);

  if (!cleanRows.length) {
    return (
      <div className="mt-4 rounded-2xl border border-slate-200/80 bg-slate-50/70 px-4 py-3.5 text-sm text-slate-600">
        {en ? emptyEn : emptyAr}
      </div>
    );
  }

  const visible = expanded || filter.trim() ? filtered : filtered.slice(0, initialLimit);

  return (
    <div className="mt-4">
      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
        <h4 className="flex items-center gap-1.5 text-sm font-extrabold text-slate-900">
          <Car size={16} className="text-teal-700" aria-hidden />
          {en ? 'Alternative Cars Using This Part' : 'البدائل من عربيات تانية'}
          <span className="rounded-full bg-teal-50 px-2 py-0.5 text-xs font-bold text-teal-900">
            {cleanRows.length}
          </span>
        </h4>

        {cleanRows.length > 10 && (
          <div className="relative w-full sm:w-56">
            <Search size={14} className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 text-slate-400" aria-hidden />
            <input
              type="search"
              value={filter}
              onChange={e => setFilter(e.target.value)}
              placeholder={en ? 'Filter brand or model...' : 'ابحث بالبراند أو الموديل...'}
              aria-label={en ? 'Filter alternative cars' : 'تصفية العربيات البديلة'}
              className="h-9 w-full rounded-xl border border-slate-200 bg-slate-50 pe-3 ps-8 text-xs text-slate-900 outline-none focus:border-teal-600 focus:bg-white"
            />
          </div>
        )}
      </div>

      {/* Simple, crystal-clear 3-column table: Brand | Model | Model Year */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50/90 text-xs font-extrabold text-slate-600">
              <th scope="col" className="px-3.5 py-2.5 text-start sm:px-4">
                {en ? 'Brand' : 'البراند'}
              </th>
              <th scope="col" className="px-3.5 py-2.5 text-start sm:px-4">
                {en ? 'Model' : 'الموديل'}
              </th>
              <th scope="col" className="px-3.5 py-2.5 text-start sm:px-4">
                {en ? 'Model Year' : 'سنة الموديل'}
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {visible.length === 0 ? (
              <tr>
                <td colSpan={3} className="px-4 py-4 text-center text-xs text-slate-500">
                  {en ? 'No matching car in this list.' : 'مفيش عربية مطابقة في القائمة دي.'}
                </td>
              </tr>
            ) : (
              visible.map((row, idx) => (
                <tr
                  key={`${row.brand}-${row.model}-${idx}`}
                  className="transition hover:bg-teal-50/40"
                >
                  <td className="px-3.5 py-2.5 text-start font-extrabold text-slate-950 sm:px-4">
                    <bdi dir="ltr">{row.brand}</bdi>
                  </td>
                  <td className="px-3.5 py-2.5 text-start font-semibold text-slate-800 sm:px-4">
                    <bdi dir="ltr">{row.model}</bdi>
                  </td>
                  <td className="px-3.5 py-2.5 text-start font-medium text-slate-600 sm:px-4">
                    <bdi dir="ltr">{row.year || '—'}</bdi>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {!filter.trim() && filtered.length > initialLimit && (
        <button
          type="button"
          onClick={() => setExpanded(!expanded)}
          className="mt-2.5 inline-flex items-center gap-1 text-xs font-extrabold text-teal-800 hover:text-teal-950"
        >
          {expanded ? (
            <>
              <ChevronUp size={14} />
              {en ? 'Show fewer cars' : 'عرض عدد أقل'}
            </>
          ) : (
            <>
              <ChevronDown size={14} />
              {en
                ? `Show all ${filtered.length} alternative cars`
                : `عرض كل العربيات البديلة (${filtered.length})`}
            </>
          )}
        </button>
      )}
    </div>
  );
}
