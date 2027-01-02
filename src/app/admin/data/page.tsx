import Link from 'next/link';
import { requireStaff } from '@/lib/auth-guard';
import { getV2Sql } from '@/lib/v2-db';
import { reviewSummary } from '@/lib/evidence';
import { Rankings } from '@/components/admin/report-tools';

export const dynamic = 'force-dynamic';

const stamp = (value: unknown) =>
  value ? new Date(String(value)).toISOString().slice(0, 16).replace('T', ' ') : '—';
const display = (value: unknown) => (value == null ? '—' : Number(value).toLocaleString('ar-EG'));

async function pipeline() {
  const sql = getV2Sql();
  if (!sql) return null;
  const [[summary], history, jobs, sources, [latest], reviews, [inventory], observations] = await Promise.all([
    sql`SELECT * FROM carzbot_v2.collection_quality`,
    sql`SELECT (first_seen AT TIME ZONE 'UTC')::date::text AS day,count(*)::int AS added
      FROM carzbot_v2.part_arrivals WHERE first_seen IS NOT NULL GROUP BY 1 ORDER BY day DESC LIMIT 90`,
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
    reviewSummary(),
    sql`SELECT count(DISTINCT mpn_norm)::int AS codes,
      (SELECT count(DISTINCT vehicle_id) FROM carzbot_v2.vehicle_fitments)::int AS linked,
      (SELECT count(*) FROM carzbot_v2.egypt_vehicles)::int AS vehicles,
      (SELECT count(*) FROM carzbot_v2.part_arrivals WHERE first_seen >= date_trunc('day',now() AT TIME ZONE 'UTC') AT TIME ZONE 'UTC')::int AS arrivals
      FROM carzbot_v2.part_numbers`,
    sql`SELECT prefix,observed_at,latest,objects,consumed FROM carzbot_v2.source_observations
      WHERE observed_at=(SELECT max(observed_at) FROM carzbot_v2.source_observations) ORDER BY latest DESC`,
  ]);
  return { summary, history, jobs, sources, latest, reviews, inventory, observations };
}

export default async function DataPage() {
  await requireStaff();
  const result = await pipeline().catch(() => {
    console.warn('Collection report unavailable');
    return null;
  });
  if (!result) return <div role="alert">تعذر تحميل تقرير البيانات. راجع اتصال المحرك وتطبيق تحديثي 005 و006.</div>;
  const { summary: s, history, jobs, sources, latest, reviews, inventory, observations } = result;
  const total = Number(s.numbers) + Number(s.applications);
  const metrics = [
    ['هويات جديدة اليوم · UTC', inventory.arrivals],
    ['أرقام فريدة دون العلامة', inventory.codes],
    ['مركبات بالفهرس', inventory.vehicles],
    ['مركبات مرتبطة بالتطبيقات', inventory.linked],
    ['مجموعات نشطة متحققة', reviews.verified],
    ['مجموعات نشطة معلّقة', reviews.pending],
    ['روابط إضافية لنفس الهوية', Number(s.numbers)-Number(s.identities)],
    ['إجمالي صفوف الروابط', total],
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
          {process.env.CARZBOT_STAGING === '1' && <Link href="/admin/sources" className="rounded-xl border border-teal-600 px-3 py-2 text-sm">مصادر البحث</Link>}
          <Link href="/admin/agents" className="rounded-xl border border-teal-600 px-3 py-2 text-sm">
            متابعة المهام
          </Link>
        </div>
        <p className="mt-5 text-3xl font-bold">
          {display(s.identities)} <span className="text-sm font-normal">من ١٠٠٬٠٠٠ هوية فريدة · {(Number(s.identities)/1000).toFixed(2)}٪</span>
        </p>
        <progress
          className="my-3 h-2 w-full accent-amber-400"
          value={Number(s.identities)}
          max={100000}
          aria-label="هدف الجمع"
        />
        <p className="text-sm leading-7">
          الهدف حسب العلامة والرقم الموحّد، بما فيها غير النشطة. لا نضيف تطبيقات السيارات أو تكرار الروابط إلى التقدم. حجم قاعدة البيانات{' '}
          {(Number(s.bytes) / 1048576).toFixed(1)} MiB.
        </p>
        <p className="text-sm">
          آخر مزامنة ناجحة مسجّلة في هذه القاعدة · UTC <bdi>{stamp(latest.last_success)}</bdi>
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
      <section className="rounded-xl border p-4">
        <h2 className="font-bold">حداثة المصادر الخام · UTC</h2>
        {observations.length ? <>
          <p className="my-2 text-sm">لقطة تخزين مشتركة للقراءة فقط بتاريخ <bdi>{stamp(observations[0].observed_at)}</bdi>. المطلوب للتنزيل لا يعني قبوله أو إضافته.</p>
          <div className="overflow-auto"><table className="w-full whitespace-nowrap text-sm [&_td]:p-2 [&_th]:p-2 [&_th]:text-start">
            <thead><tr><th>المجلد</th><th>آخر تعديل</th><th>ملفات</th><th>مطلوبة</th><th>خارج القائمة</th></tr></thead>
            <tbody>{observations.map(o=><tr className="border-t" key={o.prefix}><td>{o.prefix}</td><td><bdi>{stamp(o.latest)}</bdi></td>
              <td>{display(o.objects)}</td><td>{display(o.consumed)}</td><td>{display(o.objects-o.consumed)}</td></tr>)}</tbody>
          </table></div>
        </>:<p>لا توجد لقطة للمصادر بعد.</p>}
        <Link href="/admin/evidence" className="text-sm text-teal-700 underline">مراجعة مصادر التوافق</Link>
      </section>
      <Rankings
        titles={{ growth: 'هويات جديدة · آخر ٩٠ يوم إضافة', sources: 'حجم المصادر في آخر تشغيل' }}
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
