'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowUpRight, EyeOff, Pin, RefreshCw, Search, ShieldAlert, Sparkles } from 'lucide-react';

export type V2PartRow = {
  id: string;
  family_slug: string;
  system_slug: string;
  category: string;
  name_ar: string;
  name_en: string;
  source_kind: string;
  best_tier: string;
  safety_sensitive: boolean;
  numbers_count: number;
  fitments_count: number;
  active_overrides: string[];
};

const FAMILY_OPTIONS = [
  { value: 'all', label: 'كل العائلات' },
  { value: 'hyundai-kia', label: 'هيونداي وكيا' },
  { value: 'toyota-lexus', label: 'تويوتا ولكزس' },
  { value: 'chevrolet', label: 'شيفروليه (المنصور)' },
  { value: 'fiat', label: 'فيات وألفا روميو' },
  { value: 'stellantis', label: 'بيجو وسيتروين وأوبل' },
  { value: 'nissan-renault', label: 'نيسان ورينو' },
  { value: 'chery-jetour', label: 'شيري وجيتور' },
  { value: 'vag', label: 'فولكس وأودي وسكودا' },
  { value: 'mg-saic', label: 'إم جي (SAIC)' },
  { value: 'geely', label: 'جيلي' },
  { value: 'changan-gwm', label: 'BYD وشانجان وهافال وبايك' },
  { value: 'mitsubishi-suzuki', label: 'ميتسوبيشي وسوزوكي' },
  { value: 'honda', label: 'هوندا' },
  { value: 'vgv', label: 'Sinotruk VGV' },
];

const SOURCE_OPTIONS = [
  { value: 'all', label: 'كل المصادر' },
  { value: 'master_family', label: 'دليل العائلات الموثق' },
  { value: 'llm_approved', label: 'معتمد من مراجعة الذكاء الاصطناعي' },
  { value: 'vgv_factory', label: 'كتالوج مصنع VGV' },
  { value: 'denso_catalog', label: 'كتالوج DENSO Europe' },
  { value: 'kyb_catalog', label: 'كتالوج KYB الياباني' },
  { value: 'mannfilter_catalog', label: 'كتالوج MANN-FILTER' },
];

import { useStaging } from '../environment';

export function V2PartsBrowser({
  initialItems,
  initialTotal, sources, families,
}: {
  sources:string[];
  families:string[];
  initialItems: V2PartRow[];
  initialTotal: number;
}) {
  const [items, setItems] = useState<V2PartRow[]>(initialItems);
  const [total, setTotal] = useState<number>(initialTotal);
  const inFlight = useRef<AbortController | null>(null);
  const lastFilter = useRef(JSON.stringify(['','all','all']));
  const [q, setQ] = useState('');
  const [family, setFamily] = useState('all');
  const [source, setSource] = useState('all');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editArabicVal, setEditArabicVal] = useState('');
  const staging = useStaging();
  const [syncingSearch, setSyncingSearch] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(
    async (opts?: { q?: string; family?: string; source?: string; page?: number }) => {
      const nextQ = opts?.q ?? q;
      const nextFam = opts?.family ?? family;
      const nextSrc = opts?.source ?? source;
      const nextPage = opts?.page ?? page;
      inFlight.current?.abort();
      const controller=new AbortController();
      inFlight.current=controller;
      setLoading(true);
      try {
        const sp = new URLSearchParams({
          entity: 'parts',
          family: nextFam,
          source: nextSrc,
          page: String(nextPage),
        });
        if (nextQ.trim()) sp.set('q', nextQ.trim());
        const res = await fetch(`/api/admin/v2-catalog?${sp.toString()}`, { cache: 'no-store', signal:controller.signal });
        if (!res.ok) throw new Error('failed');
        const data = await res.json();
        if(controller.signal.aborted)return;
        setPage(nextPage);
        setItems(data.items ?? []);
        setTotal(Number(data.total ?? 0));
      } catch {
        if(controller.signal.aborted)return;
        setNotice('تعذر تحديث قائمة القطع — حاول مرة أخرى.');
      } finally {
        if(!controller.signal.aborted)setLoading(false);
      }
    },
    [q, family, source, page],
  );

  useEffect(() => {
    const filter=JSON.stringify([q,family,source]);
    if(filter===lastFilter.current)return;
    const t = setTimeout(() => {
      lastFilter.current=filter;
      void load({ page: 1 });
    }, 280);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, family, source]);

  async function toggleOverride(row: V2PartRow, overrideType: 'pin_top' | 'suppress') {
    setBusyId(row.id);
    setNotice(null);
    const has = (row.active_overrides ?? []).includes(overrideType);
    try {
      const res = await fetch('/api/admin/v2-catalog', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(
          has
            ? { action: 'clear_override', partGroupId: row.id, overrideType }
            : { action: 'override_part', partGroupId: row.id, overrideType },
        ),
      });
      if (!res.ok) throw new Error('failed');
      setNotice(
        has
          ? `تم إلغاء ${overrideType === 'pin_top' ? 'التثبيت' : 'الإخفاء'} للقطعة بنجاح.`
          : `تم ${overrideType === 'pin_top' ? 'تثبيت القطعة في الأعلى' : 'إخفاء القطعة من النتائج'} — سيظهر فوراً في /families وبعد المزامنة في البحث.`,
      );
      await load();
    } catch {
      setNotice('تعذر حفظ التعديل.');
    } finally {
      setBusyId(null);
    }
  }

  async function saveArabic(partGroupId: string) {
    if (editArabicVal.trim().length < 2) return;
    setBusyId(partGroupId);
    setNotice(null);
    try {
      const res = await fetch('/api/admin/v2-catalog', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'override_part',
          partGroupId,
          overrideType: 'edit_arabic',
          nameAr: editArabicVal.trim(),
        }),
      });
      if (!res.ok) throw new Error('failed');
      setEditingId(null);
      setNotice('تم تحديث الاسم العربي وحفظه في CarzBot 2.0.');
      await load();
    } catch {
      setNotice('تعذر حفظ الاسم العربي.');
    } finally {
      setBusyId(null);
    }
  }

  async function triggerSyncSearch() {
    setSyncingSearch(true);
    setNotice(null);
    try {
      const res = await fetch('/api/admin/sync-search', { method: 'POST' });
      const data = await res.json().catch(() => ({}));
      setNotice(
        res.ok
          ? data.message || 'تم إرسال أمر مزامنة Typesense — ستظهر التعديلات في البحث خلال ~15 ثانية!'
          : data.error || 'تعذر تشغيل المزامنة الفورية.',
      );
    } finally {
      setSyncingSearch(false);
    }
  }

  const totalPages = Math.max(1, Math.ceil(total / 40));

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-white p-5 shadow-xs">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-bold text-emerald-800">
            <Sparkles size={13} />
            المجموعات النشطة · يشمل العدد قطعًا قيد التحقق
          </span>
          <h1 className="mt-1.5 text-2xl font-black text-slate-900">إدارة قطع الغيار ({total.toLocaleString('ar-EG')})</h1>
          <p className="text-sm text-slate-600">
            <Link className="text-blue-700 underline" href="/admin/evidence?state=missing">مراجعة الأدلة الناقصة</Link>
            {' · '}
            <Link className="text-blue-700 underline" href="/admin/evidence?state=verified">المجموعات الموثّقة</Link>
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void triggerSyncSearch()}
            disabled={staging || syncingSearch}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-800 disabled:opacity-60"
          >
            <RefreshCw size={14} className={syncingSearch ? 'animate-spin' : ''} />
            {syncingSearch ? 'جاري المزامنة...' : 'مزامنة البحث الآن'}
          </button>
          <Link
            href="/admin/review"
            className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-bold text-slate-800 hover:bg-slate-100"
          >
            مراجعة AI والترتيب
          </Link>
          <button
            type="button"
            onClick={() => void load()}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#103f39] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#145049] disabled:opacity-60"
          >
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
            تحديث
          </button>
        </div>
      </header>

      {notice && (
        <div className="rounded-xl border border-teal-200 bg-teal-50 px-4 py-2.5 text-sm font-semibold text-teal-900">
          {notice}
        </div>
      )}

      <div className="grid gap-3 rounded-2xl border bg-white p-4 shadow-xs sm:grid-cols-4">
        <div className="relative sm:col-span-2">
          <Search size={16} className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={q}
            onChange={e => setQ(e.target.value)}
            placeholder="ابحث بالاسم العربي أو الإنجليزي أو رقم القطعة (مثل W 811/80 أو 20010951)..."
            className="w-full rounded-xl border border-slate-200 py-2 pe-3 ps-9 text-sm focus:border-teal-600 focus:outline-none"
          />
        </div>
        <select
          value={family}
          onChange={e => setFamily(e.target.value)}
          className="rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
        >
          {['all',...families].map(value=>FAMILY_OPTIONS.find(o=>o.value===value)??{value,label:value}).map(o => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
        <select
          value={source}
          onChange={e => setSource(e.target.value)}
          className="rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
        >
          {['all',...sources].map(value=>SOURCE_OPTIONS.find(o=>o.value===value)??{value,label:value}).map(o => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      </div>

      <div className="overflow-x-auto rounded-2xl border bg-white shadow-xs">
        <table className="w-full text-right text-sm">
          <thead className="border-b bg-slate-50 text-xs font-bold text-slate-600">
            <tr>
              <th className="px-4 py-3">القطعة (عربي / إنجليزي)</th>
              <th className="px-3 py-3">العائلة والمصدر</th>
              <th className="px-3 py-3">أرقام / عربيات</th>
              <th className="px-3 py-3">إجراءات سريعة</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {items.map(row => {
              const pinned = (row.active_overrides ?? []).includes('pin_top');
              const suppressed = (row.active_overrides ?? []).includes('suppress');
              return (
                <tr key={row.id} className={suppressed ? 'bg-rose-50/40 opacity-75' : 'hover:bg-slate-50/60'}>
                  <td className="max-w-md px-4 py-3">
                    {editingId === row.id ? (
                      <div className="flex items-center gap-2">
                        <input
                          value={editArabicVal}
                          onChange={e => setEditArabicVal(e.target.value)}
                          className="w-full rounded-lg border border-teal-500 px-2.5 py-1 text-sm"
                        />
                        <button
                          type="button"
                          onClick={() => void saveArabic(row.id)}
                          disabled={busyId === row.id}
                          className="rounded-lg bg-teal-700 px-2.5 py-1 text-xs font-bold text-white"
                        >
                          حفظ
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="rounded-lg border px-2 py-1 text-xs"
                        >
                          إلغاء
                        </button>
                      </div>
                    ) : (
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-bold text-slate-900">{row.name_ar}</span>
                        {row.safety_sensitive && (
                          <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-900">
                            <ShieldAlert size={11} />
                            أمان
                          </span>
                        )}
                        {pinned && (
                          <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-900">
                            مثبّت
                          </span>
                        )}
                        {suppressed && (
                          <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-bold text-rose-900">
                            مخفي
                          </span>
                        )}
                      </div>
                    )}
                    <Link prefetch={false} className="block w-fit py-1 text-xs text-blue-700 underline" href={'/admin/evidence/' + encodeURIComponent(row.id)}>مراجعة الأدلة</Link>
                    <p className="mt-0.5 text-xs text-slate-500" dir="ltr">
                      {row.name_en} · <span className="font-mono text-[11px]">{row.id}</span>
                    </p>
                  </td>
                  <td className="px-3 py-3 text-xs">
                    <span className="inline-block rounded-md bg-slate-100 px-2 py-0.5 font-bold text-slate-800" dir="ltr">
                      {row.family_slug}
                    </span>
                    <div className="mt-1 text-[11px] text-slate-500" dir="ltr">
                      {row.source_kind} · {row.category}
                    </div>
                  </td>
                  <td className="px-3 py-3 text-xs font-semibold text-slate-700">
                    <div>{row.numbers_count} رقم</div>
                    <div className="text-slate-500">{row.fitments_count} عربية مصرية</div>
                  </td>
                  <td className="px-3 py-3">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        disabled={busyId === row.id}
                        onClick={() => void toggleOverride(row, 'pin_top')}
                        className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-xs font-bold ${
                          pinned
                            ? 'border-emerald-600 bg-emerald-600 text-white'
                            : 'border-slate-200 bg-white text-slate-700 hover:bg-emerald-50'
                        }`}
                      >
                        <Pin size={12} />
                        {pinned ? 'إلغاء التثبيت' : 'تثبيت'}
                      </button>
                      <button
                        type="button"
                        disabled={busyId === row.id}
                        onClick={() => void toggleOverride(row, 'suppress')}
                        className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-xs font-bold ${
                          suppressed
                            ? 'border-rose-600 bg-rose-600 text-white'
                            : 'border-slate-200 bg-white text-slate-700 hover:bg-rose-50'
                        }`}
                      >
                        <EyeOff size={12} />
                        {suppressed ? 'إظهار' : 'إخفاء'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingId(row.id);
                          setEditArabicVal(row.name_ar);
                        }}
                        className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-bold text-slate-700 hover:bg-slate-100"
                      >
                        تعديل العربي
                      </button>
                      <Link
                        href={`/parts/${encodeURIComponent(row.id)}`}
                        target="_blank"
                        className="inline-flex items-center gap-0.5 rounded-lg border border-teal-200 bg-teal-50 px-2 py-1 text-xs font-bold text-teal-800 hover:bg-teal-100"
                      >
                        عرض
                        <ArrowUpRight size={12} />
                      </Link>
                    </div>
                  </td>
                </tr>
              );
            })}
            {!items.length && (
              <tr>
                <td colSpan={4} className="px-4 py-10 text-center text-sm text-slate-500">
                  لا توجد قطع مطابقة للفلاتر الحالية.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="flex items-center justify-between text-xs text-slate-600">
        <span>
          صفحة {page} من {totalPages} (إجمالي {total.toLocaleString('ar-EG')} قطعة)
        </span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={page <= 1 || loading}
            onClick={() => {
              const p = Math.max(1, page - 1);
              void load({ page: p });
            }}
            className="rounded-lg border px-3 py-1.5 font-bold disabled:opacity-40"
          >
            السابق
          </button>
          <button
            type="button"
            disabled={page >= totalPages || loading}
            onClick={() => {
              const p = Math.min(totalPages, page + 1);
              void load({ page: p });
            }}
            className="rounded-lg border px-3 py-1.5 font-bold disabled:opacity-40"
          >
            التالي
          </button>
        </div>
      </div>
    </div>
  );
}
