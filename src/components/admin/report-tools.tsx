'use client';

import { useState } from 'react';
import { Download } from 'lucide-react';
import { csv } from '@/lib/report-range';
import type { Point, Ranking } from '@/lib/reports';

export function Export({ rows, name }: { rows: (string | number)[][]; name: string }) {
  return (
    <button
      type="button"
      className="inline-flex items-center justify-center gap-2 rounded-xl border bg-white px-4 py-2 text-sm font-bold text-blue-800 hover:bg-teal-50"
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

export function Rankings({
  rows,
  titles,
  initial,
}: {
  rows: Ranking[];
  titles: Record<string, string>;
  initial?: string;
}) {
  const [section, setSection] = useState(
    initial && Object.hasOwn(titles, initial) ? initial : Object.keys(titles)[0],
  );
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(0);
  const filtered = rows.filter(
    (r) => r.section === section && r.label.toLowerCase().includes(search.trim().toLowerCase()),
  );
  const sorted = filtered.sort((a, b) =>
    section === 'growth' ? b.label.localeCompare(a.label) : b.total - a.total,
  );
  const largest = sorted.reduce((n, row) => Math.max(n, row.total), 1);
  const pages = Math.max(1, Math.ceil(sorted.length / 8));
  const current = Math.min(page, pages - 1);
  return (
    <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5">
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
          className="min-w-32 flex-1 rounded-lg border p-2 text-sm"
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
                    className="mt-1 h-1 rounded bg-blue-500"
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

type Metric = Exclude<keyof Point, 'day'>;

export function Trend({ points, prior }: { points: Point[]; prior: Point[] }) {
  const [key, setKey] = useState<Metric>('searches');
  const [index, setIndex] = useState(points.length - 1);
  const selected = points[index];
  if (!selected) return null;
  const max = Math.max(1, ...points.concat(prior).map((p) => p[key] ?? 0));
  const top = Math.ceil(max / 4) * 4;
  const x = (i: number) => ((i + 0.5) * 1000) / points.length;
  const y = (point: Point) => 190 - ((point[key] ?? 0) * 180) / top;
  const path = (rows: Point[]) => rows.map((p, i) => (i ? 'L' : 'M') + x(i) + ',' + y(p)).join(' ');
  const columns: Metric[] = ['searches', 'joins', 'views', 'visitors', 'missing'];
  return (
    <section className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 md:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <select
          aria-label="المؤشر اليومي"
          className="max-w-full cursor-pointer rounded-md py-1 text-sm font-bold"
          value={key}
          onChange={(e) => setKey(e.target.value as Metric)}
        >
          <option value="searches">عمليات البحث اليومية</option>
          <option value="joins">التسجيلات اليومية</option>
          {selected.views !== undefined && <option value="views">مشاهدات الصفحات</option>}
          {selected.visitors !== undefined && <option value="visitors">الزوار في الأرشيف</option>}
          <option value="missing">عمليات بلا نتائج</option>
        </select>
        <Export
          name="daily"
          rows={[
            [
              'UTC',
              'Searches',
              'Registrations',
              'Page views',
              'Archived visitors',
              'No results',
              'Prior UTC',
              'Prior searches',
              'Prior registrations',
              'Prior page views',
              'Prior archived visitors',
              'Prior no results',
            ],
            ...points.map((p, i) => [
              p.day,
              ...columns.map((k) => p[k] ?? ''),
              prior[i].day,
              ...columns.map((k) => prior[i][k] ?? ''),
            ]),
          ]}
        />
      </div>
      <div className="mt-3 flex flex-wrap gap-4 text-xs">
        <span className="flex items-center gap-2">
          <span className="w-5 border-t-2 border-blue-600" />
          الحالية
        </span>
        <span className="flex items-center gap-2">
          <span className="w-5 border-t-2 border-dashed border-slate-400" />
          السابقة
        </span>
      </div>
      <div dir="ltr" className="mt-3 flex gap-2">
        <div className="flex h-48 flex-col justify-between py-1 text-right text-[10px] tabular-nums text-slate-500">
          {[4, 3, 2, 1, 0].map((i) => (
            <span key={i}>{(i * top) / 4}</span>
          ))}
        </div>
        <div className="min-w-0 flex-1">
          <div className="relative h-48">
            <svg
              className="absolute inset-0 size-full overflow-visible"
              aria-hidden="true"
              viewBox="0 0 1000 200"
              preserveAspectRatio="none"
            >
              <defs>
                <linearGradient id="traffic" x1="0" x2="0" y1="0" y2="1">
                  <stop offset="0%" stopColor="#2563eb" stopOpacity=".18" />
                  <stop offset="100%" stopColor="#2563eb" stopOpacity="0" />
                </linearGradient>
              </defs>
              {[10, 55, 100, 145, 190].map((v) => (
                <line key={v} x1="0" x2="1000" y1={v} y2={v} stroke="#e6ebf3" />
              ))}
              <path
                d={path(points) + ' L' + x(points.length - 1) + ',190 L' + x(0) + ',190 Z'}
                fill="url(#traffic)"
              />
              <path
                d={path(prior)}
                fill="none"
                stroke="#8593ad"
                strokeDasharray="5 5"
                strokeWidth="2"
                vectorEffect="non-scaling-stroke"
              />
              <path
                d={path(points)}
                fill="none"
                stroke="#1967d2"
                strokeWidth="2.5"
                strokeLinejoin="round"
                vectorEffect="non-scaling-stroke"
              />
              <line x1={x(index)} x2={x(index)} y1="10" y2="190" stroke="#9ec4ff" strokeDasharray="4 4" />
            </svg>
            <div className="absolute inset-0 flex">
              {points.map((p, i) => (
                <button
                  type="button"
                  key={p.day}
                  aria-pressed={i === index}
                  aria-label={p.day + ' · ' + p[key]}
                  onPointerEnter={() => setIndex(i)}
                  onFocus={() => setIndex(i)}
                  onClick={() => setIndex(i)}
                  className="relative min-w-0 flex-1 hover:bg-blue-500/5"
                >
                  {i === index &&
                    [prior[i], p].map((point, j) => (
                      <span
                        key={j}
                        className={
                          'absolute left-1/2 size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white ' +
                          (j ? 'bg-blue-600' : 'bg-slate-400')
                        }
                        style={{ top: y(point) / 2 + '%' }}
                      />
                    ))}
                </button>
              ))}
            </div>
          </div>
          <div className="flex justify-between text-[11px] text-slate-500">
            {points
              .filter(
                (_, i) =>
                  i === 0 ||
                  i === points.length - 1 ||
                  (i % Math.ceil(points.length / 4) === 0 &&
                    i < points.length - Math.ceil(points.length / 8)),
              )
              .map((p) => (
                <span key={p.day}>{p.day.slice(5)}</span>
              ))}
          </div>
        </div>
      </div>
      <div
        dir="ltr"
        className="mt-4 flex flex-wrap items-center justify-between gap-1 rounded-lg bg-slate-50 px-3 py-2 text-xs tabular-nums"
      >
        <output className="text-blue-800">
          {selected.day} · <strong>{selected[key] ?? '—'}</strong>
        </output>
        <span className="text-slate-600">
          {prior[index].day} · <strong>{prior[index][key] ?? '—'}</strong>
        </span>
      </div>
    </section>
  );
}
