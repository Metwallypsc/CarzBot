'use client';

import { useState } from 'react';
import { Download } from 'lucide-react';
import { csv } from '@/lib/report-range';
import type { Point, Ranking } from '@/lib/reports';

export function Export({ rows, name }: { rows: (string | number)[][]; name: string }) {
  return (
    <button
      type="button"
      className="inline-flex items-center justify-center gap-2 rounded-xl border bg-white px-4 py-2 text-sm font-bold text-teal-900 hover:bg-teal-50"
      onClick={() => {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(new Blob([csv(rows)], { type: 'text/csv;charset=utf-8' }));
        a.download = 'carzbot-' + name + '.csv';
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      }}
    >
      <Download size={15} />
      تصدير CSV
    </button>
  );
}

export function Rankings({ rows, titles }: { rows: Ranking[]; titles: Record<string, string> }) {
  const [section, setSection] = useState(Object.keys(titles)[0]);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(0);
  const filtered = rows.filter(
    (r) => r.section === section && r.label.toLowerCase().includes(search.trim().toLowerCase()),
  );
  const sorted = filtered.sort((a, b) => section === 'growth' ? b.label.localeCompare(a.label) : b.total - a.total);
  const largest = sorted.reduce((n, row) => Math.max(n, row.total), 1);
  const pages = Math.max(1, Math.ceil(sorted.length / 8));
  const current = Math.min(page, pages - 1);
  return (
    <section className="space-y-3 rounded-2xl border bg-white p-4">
      <div className="flex flex-wrap items-center gap-3">
        <select
          aria-label="نوع التقرير"
          className="max-w-full rounded-lg border p-2 text-sm font-bold"
          value={section}
          onChange={(e) => {
            setSection(e.target.value);
            setPage(0);
            setSearch('');
          }}
        >
          {Object.entries(titles).map(([id, title]) => (
            <option value={id} key={id}>
              {title}
            </option>
          ))}
        </select>
        <input
          className="min-w-0 flex-1 rounded-lg border p-2 text-sm"
          aria-label="بحث في التقرير"
          placeholder="بحث في التقرير"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(0);
          }}
        />
        <Export
          name={section}
          rows={[[titles[section], 'العدد'], ...sorted.map((r) => [r.label, r.total])]}
        />
      </div>
      {sorted.length ? (
        <table className="w-full table-fixed text-start text-sm">
          <thead>
            <tr className="text-slate-500">
              <th className="py-2 text-start">{titles[section]}</th>
              <th className="w-24 text-end">العدد</th>
            </tr>
          </thead>
          <tbody>
            {sorted.slice(current * 8, current * 8 + 8).map((row) => (
              <tr key={row.label} className="border-t">
                <td className="py-3">
                  <bdi className="break-words">{row.label}</bdi>
                  <div
                    className="mt-1 h-1 rounded bg-teal-600"
                    style={{ width: (100 * row.total) / largest + '%' }}
                  />
                </td>
                <td className="text-end font-bold tabular-nums">{row.total.toLocaleString('ar-EG')}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <p className="py-6 text-center text-sm text-slate-500">لا توجد بيانات مطابقة</p>
      )}
      {pages > 1 && (
        <div className="flex justify-between text-sm">
          <button className="disabled:opacity-40" disabled={!current} onClick={() => setPage(current - 1)}>
            السابق
          </button>
          <span>
            {current + 1} / {pages}
          </span>
          <button
            className="disabled:opacity-40"
            disabled={current + 1 >= pages}
            onClick={() => setPage(current + 1)}
          >
            التالي
          </button>
        </div>
      )}
    </section>
  );
}

export function Trend({ points }: { points: Point[] }) {
  const [key, setKey] = useState<Exclude<keyof Point, 'day'>>('searches');
  const [index, setIndex] = useState(points.length - 1);
  const selected = points[index] ?? points.at(-1);
  const max = Math.max(1, ...points.map((p) => p[key] ?? 0));
  if (!selected) return null;
  return (
    <section className="rounded-2xl border bg-white p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <select
          className="rounded-lg border p-2 text-sm font-bold"
          aria-label="المؤشر اليومي"
          value={key}
          onChange={(e) => setKey(e.target.value as typeof key)}
        >
          <option value="searches">عمليات البحث اليومية</option>
          <option value="joins">نمو الحسابات</option>
          {selected.views !== undefined && (
            <>
              <option value="views">مشاهدات الصفحات</option>
              <option value="visitors">الزوار</option>
            </>
          )}
        </select>
        <output dir="ltr" className="text-sm tabular-nums text-teal-900">
          {selected.day} · <strong>{selected[key] ?? '—'}</strong>
        </output>
        <Export
          name="daily"
          rows={[
            ['UTC', 'Searches', 'Registrations', 'Page views', 'Visitors'],
            ...points.map((p) => [p.day, p.searches, p.joins, p.views ?? '', p.visitors ?? '']),
          ]}
        />
      </div>
      <div
        dir="ltr"
        className="mt-6 flex h-40 items-end gap-px border-b bg-[linear-gradient(#e2e8f0_1px,transparent_1px)] bg-size-[100%_25%]"
      >
        {points.map((p, i) => (
          <button
            key={p.day}
            aria-label={p.day + ' · ' + p[key]}
            aria-pressed={p === selected}
            onFocus={() => setIndex(i)}
            onPointerEnter={() => setIndex(i)}
            onClick={() => setIndex(i)}
            className="flex h-full min-w-0 flex-1 items-end justify-center"
          >
            <span
              className={'w-full max-w-10 rounded-t-sm ' + (p === selected ? 'bg-amber-500' : 'bg-teal-700')}
              style={{ height: ((p[key] ?? 0) / max) * 100 + '%' }}
            />
          </button>
        ))}
      </div>
      <div dir="ltr" className="mt-2 flex justify-between text-xs text-slate-500">
        <span>{points[0].day}</span>
        <span>{points.at(-1)?.day}</span>
      </div>
    </section>
  );
}
