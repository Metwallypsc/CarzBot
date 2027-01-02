'use client';
import { useEffect, useState } from 'react';
import type { RecentSearches } from '@/lib/traffic-report';
import { Radio } from 'lucide-react';

export function Realtime({ initial }: { initial: RecentSearches | null }) {
  const [data, setData] = useState(initial);
  useEffect(() => {
    const controller = new AbortController();
    let pending = false;
    async function reload() {
      if (document.hidden || pending) return;
      pending = true;
      try {
        const response = await fetch('/api/admin/realtime', {
          cache: 'no-store',
          signal: AbortSignal.any([controller.signal, AbortSignal.timeout(12000)]),
        });
        if (!response.ok) throw Error();
        const rows = await response.json();
        if (!Array.isArray(rows) || rows.length !== 30) throw Error();
        if (!controller.signal.aborted) setData(rows);
      } catch {
        if (!controller.signal.aborted) setData(null);
      } finally {
        pending = false;
      }
    }
    const timer = setInterval(reload, 60000);
    document.addEventListener('visibilitychange', reload);
    return () => {
      controller.abort();
      clearInterval(timer);
      document.removeEventListener('visibilitychange', reload);
    };
  }, []);
  const total = data?.reduce((s, p) => s + p.total, 0);
  const missing = data?.reduce((s, p) => s + p.missing, 0);
  const max = Math.max(1, ...(data ?? []).map((p) => p.total));
  return (
    <section className="flex min-w-0 flex-col rounded-2xl border border-slate-200 bg-white p-5">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-bold">البحث الآن</h2>
        <span
          className={
            'flex items-center gap-1 rounded-full px-2 py-1 text-xs font-semibold ' +
            (data ? 'bg-emerald-50 text-emerald-800' : 'bg-orange-50 text-orange-900')
          }
        >
          <Radio size={14} />
          {data ? 'مباشر' : 'متوقف'}
        </span>
      </div>
      {data ? (
        <>
          <p className="mt-1 text-xs text-slate-500">كل الموقع · آخر ٣٠ دقيقة</p>
          <div className="my-4 flex items-baseline gap-2">
            <strong className="text-4xl tabular-nums">{total?.toLocaleString('ar-EG')}</strong>
            <span className="text-xs text-slate-600">عملية بحث</span>
          </div>
          <div
            dir="ltr"
            className="flex h-24 items-end gap-[3px] border-b border-slate-200 bg-[linear-gradient(#edf2f7_1px,transparent_1px)] bg-size-[100%_33%]"
          >
            {data.map((p) => (
              <div
                key={p.minute}
                title={p.minute + ' UTC · ' + p.total}
                className="flex h-full flex-1 items-end"
              >
                <div
                  className={'w-full rounded-t-sm ' + (p.total ? 'bg-blue-500' : 'bg-slate-200')}
                  style={{ height: p.total ? (100 * p.total) / max + '%' : 2 }}
                />
              </div>
            ))}
          </div>
          <div dir="ltr" className="mt-1 flex justify-between text-[11px] text-slate-500">
            <span>{data[0].minute}</span>
            <span>UTC</span>
            <span>{data.at(-1)?.minute}</span>
          </div>
          <p className="mt-auto flex justify-between border-b py-3 text-sm">
            بلا نتائج <b>{missing?.toLocaleString('ar-EG')}</b>
          </p>
          <p className="pt-3 text-xs text-slate-500">
            {total ? 'يتحدّث تلقائيًا كل دقيقة' : 'لا توجد عمليات بحث في هذه الدقائق'}
          </p>
        </>
      ) : (
        <p className="mt-5 text-sm text-amber-800">تعذر تحديث العدّاد. ستتم إعادة المحاولة خلال دقيقة.</p>
      )}
    </section>
  );
}
