'use client';

import { useCallback, useState } from 'react';
import Link from 'next/link';
import { CheckCircle2, Globe2, RefreshCw, Search, XCircle } from 'lucide-react';

export type V2VehicleRow = {
  id: string;
  family_slug: string;
  brand_en: string;
  model_en: string;
  model_ar: string;
  model_slug: string;
  years_label: string;
  powertrain: string;
  egypt_popularity: number;
  photo_url: string;
  active: boolean;
  sold_in_egypt: boolean;
};

export function V2VehiclesManager({ initialItems }: { initialItems: V2VehicleRow[] }) {
  const [items, setItems] = useState<V2VehicleRow[]>(initialItems);
  const [q, setQ] = useState('');
  const [family, setFamily] = useState('all');
  const [soldFilter, setSoldFilter] = useState<'all' | 'true' | 'false'>('all');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const families = Array.from(new Set(items.map(v => v.family_slug))).sort();
  const soldCount = items.filter(v => v.sold_in_egypt).length;

  const reload = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/v2-catalog?entity=vehicles', { cache: 'no-store' });
      if (!res.ok) throw new Error('failed');
      const data = await res.json();
      setItems(data.items ?? []);
    } catch {
      setNotice('تعذر تحديث قائمة السيارات.');
    } finally {
      setLoading(false);
    }
  }, []);

  async function toggleSoldInEgypt(v: V2VehicleRow) {
    setBusyId(v.id);
    setNotice(null);
    const nextSold = !v.sold_in_egypt;
    try {
      const res = await fetch('/api/admin/v2-catalog', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'update_vehicle',
          id: v.id,
          soldInEgypt: nextSold,
        }),
      });
      if (!res.ok) throw new Error('failed');
      setItems(prev => prev.map(row => (row.id === v.id ? { ...row, sold_in_egypt: nextSold } : row)));
      setNotice(
        nextSold
          ? `تم تفعيل ${v.model_en} ضمن بوابة السوق المصري.`
          : `تم استبعاد ${v.model_en} من عرض السوق المصري (تظل متاحة لرقم OEM فقط).`,
      );
    } catch {
      setNotice('تعذر حفظ حالة السيارة.');
    } finally {
      setBusyId(null);
    }
  }

  async function updatePopularity(v: V2VehicleRow, nextPop: number) {
    const clamped = Math.max(0, Math.min(100, nextPop));
    setBusyId(v.id);
    try {
      const res = await fetch('/api/admin/v2-catalog', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'update_vehicle',
          id: v.id,
          soldInEgypt: v.sold_in_egypt,
          egyptPopularity: clamped,
        }),
      });
      if (!res.ok) throw new Error('failed');
      setItems(prev => prev.map(row => (row.id === v.id ? { ...row, egypt_popularity: clamped } : row)));
    } finally {
      setBusyId(null);
    }
  }

  const filtered = items.filter(v => {
    if (family !== 'all' && v.family_slug !== family) return false;
    if (soldFilter === 'true' && !v.sold_in_egypt) return false;
    if (soldFilter === 'false' && v.sold_in_egypt) return false;
    if (q.trim()) {
      const s = q.trim().toLowerCase();
      return (
        v.brand_en.toLowerCase().includes(s) ||
        v.model_en.toLowerCase().includes(s) ||
        v.model_ar.toLowerCase().includes(s) ||
        v.family_slug.toLowerCase().includes(s)
      );
    }
    return true;
  });

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-white p-5 shadow-xs">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-teal-50 px-2.5 py-0.5 text-xs font-bold text-teal-800">
            <Globe2 size={13} />
            Egypt-Only Gatekeeper · {families.length} Master Families
          </span>
          <h1 className="mt-1.5 text-2xl font-black text-slate-900">
            موديلات السوق المصري ({items.filter(v=>v.active&&v.sold_in_egypt).length} نشطة ومباعة في مصر من {items.length})
          </h1>
          <p className="text-sm text-slate-600">
            تغيير حالة البيع المحلي وترتيب الشعبية من ٠ إلى ١٠٠. حالة البيع لا تفعّل موديلًا متوقفًا.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href="/families"
            target="_blank"
            className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-bold text-slate-800 hover:bg-slate-100"
          >
            فتح صفحة العائلات
          </Link>
          <button
            type="button"
            onClick={() => void reload()}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#103f39] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#145049]"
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
            placeholder="ابحث بالماركة أو الموديل (مثل بيجو 3008، BYD F3، لانسر شارك، U70 Pro)..."
            className="w-full rounded-xl border border-slate-200 py-2 pe-3 ps-9 text-sm focus:border-teal-600 focus:outline-none"
          />
        </div>
        <select
          value={family}
          onChange={e => setFamily(e.target.value)}
          className="rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
        >
          <option value="all">كل العائلات ({families.length})</option>
          {families.map(f => (
            <option key={f} value={f}>
              {f}
            </option>
          ))}
        </select>
        <select
          value={soldFilter}
          onChange={e => setSoldFilter(e.target.value as 'all' | 'true' | 'false')}
          className="rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
        >
          <option value="all">كل الموديلات ({items.length})</option>
          <option value="true">مباعة في مصر فقط ({soldCount})</option>
          <option value="false">غير مباعة في مصر ({items.length - soldCount})</option>
        </select>
      </div>

      <div className="overflow-x-auto rounded-2xl border bg-white shadow-xs">
        <table className="w-full text-right text-sm">
          <thead className="border-b bg-slate-50 text-xs font-bold text-slate-600">
            <tr>
              <th className="px-4 py-3">الموديل</th>
              <th className="px-3 py-3">العائلة والسنوات</th>
              <th className="px-3 py-3">شعبية مصر (0–100)</th>
              <th className="px-3 py-3">بوابة السوق المصري</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filtered.map(v => (
              <tr key={v.id} className={v.sold_in_egypt ? 'hover:bg-slate-50/60' : 'bg-amber-50/40'}>
                <td className="px-4 py-3">
                  <div className="font-bold text-slate-900">{v.model_ar || v.model_en}</div>
                  <div className="text-xs text-slate-500" dir="ltr">
                    {v.brand_en} · {v.model_en} ({v.powertrain.toUpperCase()})
                  </div>
                </td>
                <td className="px-3 py-3 text-xs">
                  <Link
                    href={`/families/${v.family_slug}`}
                    target="_blank"
                    className="inline-block rounded-md bg-slate-100 px-2 py-0.5 font-bold text-teal-800 hover:bg-teal-100"
                    dir="ltr"
                  >
                    {v.family_slug}
                  </Link>
                  <div className="mt-1 text-slate-500" dir="ltr">
                    {v.years_label || '—'}
                  </div>
                </td>
                <td className="px-3 py-3">
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      min={0}
                      max={100}
                      defaultValue={v.egypt_popularity}
                      onBlur={e => {
                        const val = Number(e.target.value);
                        if (Number.isFinite(val) && val !== v.egypt_popularity) {
                          void updatePopularity(v, val);
                        }
                      }}
                      className="w-16 rounded-lg border border-slate-200 px-2 py-1 text-center text-xs font-bold"
                    />
                    <span className="text-[11px] text-slate-400">/ 100</span>
                  </div>
                </td>
                <td className="px-3 py-3">
                  <button
                    type="button"
                    disabled={busyId === v.id}
                    onClick={() => void toggleSoldInEgypt(v)}
                    className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                      v.sold_in_egypt
                        ? 'bg-emerald-100 text-emerald-900 hover:bg-emerald-200'
                        : 'bg-slate-200 text-slate-700 hover:bg-slate-300'
                    }`}
                  >
                    {v.sold_in_egypt ? <CheckCircle2 size={14} /> : <XCircle size={14} />}
                    {v.sold_in_egypt ? 'مباعة في مصر' : 'خارج السوق المصري'}
                  </button>
                </td>
              </tr>
            ))}
            {!filtered.length && (
              <tr>
                <td colSpan={4} className="px-4 py-10 text-center text-sm text-slate-500">
                  لا توجد موديلات مطابقة للبحث.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
