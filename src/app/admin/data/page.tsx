import Link from 'next/link';
import { requireStaff } from '@/lib/auth-guard';
import { getV2Sql } from '@/lib/v2-db';
import { Rankings } from '@/components/admin/report-tools';

export const dynamic = 'force-dynamic';

const stamp = (value: unknown) =>
  value ? new Date(String(value)).toISOString().slice(0, 16).replace('T', ' ') : '—';
const display = (value: unknown) => (value == null ? '—' : Number(value).toLocaleString('ar-EG'));

async function pipeline() {
  const sql = getV2Sql();
  if (!sql) return null;
  const [[summary], history, jobs, sources, [latest]] = await Promise.all([
    sql`SELECT * FROM carzbot_v2.collection_quality`,
    sql`SELECT day::text,added::int FROM carzbot_v2.collection_growth ORDER BY day DESC LIMIT 90`,
    sql`SELECT agent_name,status,started_at,finished_at,records_read,records_written,
      started_at<now()-interval '2 hours' AND status='running' AS stale
      FROM carzbot_v2.ingestion_runs ORDER BY (status='running') DESC,started_at DESC LIMIT 30`,
    sql`SELECT slug, enabled, last_run_at,last_status,last_records_count FROM carzbot_v2.data_sources ORDER BY enabled DESC,slug`,
    sql`SELECT (SELECT count(*)::int FROM carzbot_v2.ingestion_runs
        WHERE status='running' AND started_at >= now()-interval '2 hours') AS active_jobs,
      max(finished_at) FILTER (WHERE status='succeeded') AS last_success,
      count(*) FILTER(WHERE status='failed' AND started_at>=now()-interval '30 days')::int AS failures,
      (array_agg(summary->'quality' ORDER BY started_at DESC) FILTER (WHERE summary ? 'quality'))[1] AS quality
      FROM carzbot_v2.ingestion_runs WHERE agent_name='nightly-egypt-sync'`,
  ]);
  return { summary, history, jobs, sources, latest };
}

export default async function DataPage() {
  await requireStaff();
  const result = await pipeline().catch(() => {
    console.warn('Collection report unavailable');
    return null;
  });
  if (!result) return <div role="alert">تعذر تحميل تقرير البيانات. راجع اتصال المحرك وتطبيق تحديث 005.</div>;
  const { summary: s, history, jobs, sources, latest } = result;
  const total = Number(s.numbers) + Number(s.applications);
  const metrics = [
    ['إضافات اليوم', s.today],
    ['أرقام مرتبطة', s.numbers],
    ['تطبيقات على السيارات', s.applications],
    ['أرقام مميزة حسب العلامة', s.identities],
    ['تطبيقات بلا رابط سيارة', s.unlinked],
    ['نطاقات سنوات معكوسة', s.reversed_years],
    ['مجموعات غير نشطة', s.inactive],
    ['مهام جارية', latest.active_jobs],
    ['مزامنات فاشلة خلال ٣٠ يومًا', latest.failures],
    ['سجلات مقبولة', latest.quality?.accepted],
    ['سجلات مرفوضة', latest.quality?.rejected],
    ['سجلات مكررة', latest.quality?.duplicates],
  ] as const;
  return (
    <section className="space-y-5">
      <header className="rounded-3xl bg-teal-950 p-6 text-white">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-black">إدارة البيانات</h1>
          <Link href="/admin/agents" className="rounded-xl border border-teal-600 px-3 py-2 text-sm">
            متابعة المهام
          </Link>
        </div>
        <p className="mt-5 text-3xl font-bold">
          {display(total)} <span className="text-sm font-normal">من ١٠٠٬٠٠٠ سجل</span>
        </p>
        <progress
          className="my-3 h-2 w-full accent-amber-400"
          value={total}
          max={100000}
          aria-label="هدف الجمع"
        />
        <p className="text-sm leading-7">
          إجمالي الروابط المخزنة للأرقام والتطبيقات، بما فيها غير النشطة. حجم قاعدة البيانات{' '}
          {(Number(s.bytes) / 1048576).toFixed(1)} MiB.
        </p>
        <p className="text-sm">
          آخر مزامنة ناجحة بالتوقيت العالمي <bdi>{stamp(latest.last_success)}</bdi>
        </p>
      </header>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {metrics.map(([name, value]) => (
          <div key={name} className="rounded-xl border p-4">
            <p className="text-xs text-slate-500">{name}</p>
            <strong className="mt-2 block text-2xl">{display(value)}</strong>
          </div>
        ))}
      </div>
      <p className="text-xs leading-6">
        القبول والرفض والتكرار من آخر فحص للمدخلات. الشرطة تعني أن القياس غير متاح. إعادة الفهرسة لا تُحتسب ضمن
        الإضافات. يبدأ سجل النمو من تفعيل القياس.
      </p>
      <Rankings
        titles={{ growth: 'النمو اليومي · آخر ٩٠ يوم جمع', sources: 'حجم المصادر في آخر تشغيل' }}
        rows={[
          ...history.map((h) => ({ section: 'growth', label: String(h.day), total: Number(h.added) })),
          ...sources
            .filter((s) => s.last_run_at && s.last_records_count != null)
            .map((s) => ({ section: 'sources', label: String(s.slug), total: Number(s.last_records_count) })),
        ]}
      />
      {[
        {
          title: 'حالة المهام الأخيرة',
          rows: jobs.map((j) => [
            j.agent_name,
            j.stale ? 'متأخرة' : j.status,
            stamp(j.started_at),
            display(j.records_read),
            display(j.records_written),
          ]),
        },
        {
          title: 'مصادر البيانات',
          rows: sources.map((s) => [
            s.slug,
            s.enabled ? (s.last_status ?? '—') : 'متوقف',
            stamp(s.last_run_at),
            '—',
            display(s.last_records_count),
          ]),
        },
      ].map((group) => (
        <section className="rounded-xl border p-4" key={group.title}>
          <h2 className="mb-4 font-bold">{group.title}</h2>
          <div className="overflow-auto">
            <table className="w-full whitespace-nowrap text-sm">
              <thead>
                <tr>
                  {['الاسم', 'الحالة', 'التوقيت العالمي', 'قراءة', 'كتابة أو فهرسة'].map((h) => (
                    <th className="p-2 text-start" key={h}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {group.rows.map((row, i) => (
                  <tr key={i} className="border-t">
                    {row.map((value, j) => (
                      <td className="p-2" key={j}>
                        <bdi>{String(value)}</bdi>
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {!group.rows.length && <p>لا توجد سجلات.</p>}
        </section>
      ))}
    </section>
  );
}
