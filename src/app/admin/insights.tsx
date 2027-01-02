import Link from 'next/link';
import { ArrowLeft, ChartPie, Files, MousePointer2, Search, Users, UserRoundPlus, Eye } from 'lucide-react';
import { recentSearches, trafficReport } from '@/lib/traffic-report';
import { Realtime } from '@/components/admin/realtime';
import { reviewSummary } from '@/lib/evidence';
import { businessReport, audienceReport, type Ranking, type Point } from '@/lib/reports';
import { reportRange } from '@/lib/report-range';
import { sources } from '@/lib/analytics';
import { Export, Rankings, Trend } from '@/components/admin/report-tools';

const operations = {
  accounts: 'الحسابات حتى نهاية الفترة',
  registrations: 'تسجيلات جديدة',
  searches: 'عمليات البحث',
  questions: 'عمليات بحث بصيغة سؤال',
  missing: 'بلا نتائج',
};
const audience = {
  visitors: 'زوار فريدون',
  returning: 'زوار عائدون',
  sessions: 'الجلسات',
  views: 'مشاهدات الصفحات',
  seconds: 'متوسط الجلسة بالثواني',
  dau: 'نشطون خلال يوم',
  wau: 'نشطون خلال ٧ أيام',
  mau: 'نشطون خلال ٣٠ يومًا',
  conversion: 'التحويل للتسجيل ٪',
  logins: 'تسجيلات الدخول',
  failures: 'عمليات متعذرة',
};
const titles = {
  page: 'الصفحات الأكثر زيارة',
  brand: 'الماركات الأكثر بحثًا',
  model: 'الموديلات الأكثر بحثًا',
  choices: 'اختيارات السيارات',
  source: 'مصادر الزيارات والإحالات',
  market: 'داخل وخارج مصر',
  country: 'الدول',
  region: 'المحافظات المصرية حسب الرمز',
  device: 'الأجهزة',
  browser: 'المتصفحات',
  path: 'مسارات التنقل',
  exit: 'آخر صفحة في الجلسة',
  feature: 'استخدام المزايا والتفاعلات',
  questions: 'عبارات بحث متكررة بصيغة سؤال',
  gaps: 'بحث متكرر بدون نتائج',
};

const counters = {
  views: 'مشاهدات الصفحات',
  clicks: 'النقرات',
  features: 'استخدام المزايا',
  failures: 'عمليات متعذرة',
  logins: 'تسجيلات الدخول',
};
const field =
  'min-w-0 max-w-full rounded-lg border border-slate-200 bg-white px-2 py-2 text-xs text-slate-800';
const num = (value?: number | null) => (value == null ? '—' : value.toLocaleString('ar-EG'));
const icons: Record<string, typeof Users> = {
  searches: Search,
  accounts: Users,
  registrations: UserRoundPlus,
  views: Eye,
};

function Metric({
  name,
  label,
  current,
  previous,
}: {
  name: string;
  label: string;
  current?: number | null;
  previous?: number | null;
}) {
  const Icon = icons[name] ?? MousePointer2;
  const delta = previous != null && current != null ? current - previous : null;
  const change =
    delta == null
      ? '—'
      : previous
        ? (delta > 0 ? '+' : '') + ((100 * delta) / previous).toFixed(1) + '%'
        : delta === 0
          ? '0%'
          : '+' + num(delta);
  return (
    <div className="min-w-0 rounded-2xl border border-slate-200 bg-white p-3 md:p-4">
      <div className="flex items-center justify-between gap-1 text-xs font-semibold text-slate-600">
        <span>{label}</span>
        <Icon className="shrink-0 text-blue-600" size={17} />
      </div>
      <div className="mt-2 text-2xl font-bold tabular-nums sm:text-3xl">{num(current)}</div>
      <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
        <bdi
          dir="ltr"
          className={
            'rounded px-1 py-0.5 font-semibold ' +
            (!delta
              ? 'bg-slate-100'
              : delta > 0
                ? 'bg-green-50 text-green-800'
                : 'bg-orange-50 text-orange-900')
          }
        >
          {change}
        </bdi>
        <span>السابق {num(previous)}</span>
      </div>
    </div>
  );
}
function MiniReport({ title, rows, href }: { title: string; rows: Ranking[] | undefined; href: string }) {
  const top = rows
    ?.slice()
    .sort((a, b) => b.total - a.total)
    .slice(0, 4);
  return (
    <section className="flex min-w-0 flex-col rounded-2xl border border-slate-200 bg-white p-5">
      <h2 className="mb-3 text-sm font-bold">{title}</h2>
      {!top?.length && (
        <p className="my-4 text-sm text-slate-500">
          {top ? 'لا تتوفر بيانات لهذه الفترة.' : 'تعذر تحميل البيانات.'}
        </p>
      )}
      {top?.map((r) => (
        <div key={r.label} className="mb-3 text-xs">
          <div className="flex justify-between gap-2">
            <bdi className="truncate">{r.label}</bdi>
            <strong>{num(r.total)}</strong>
          </div>
          <div className="mt-1.5 h-1 rounded bg-blue-50">
            <div
              className="h-1 rounded bg-blue-500"
              style={{ width: (100 * r.total) / Math.max(1, top[0].total) + '%' }}
            />
          </div>
        </div>
      ))}
      <Link href={href} className="mt-auto flex items-center gap-2 pt-2 text-xs font-bold text-blue-700">
        عرض التقرير
        <ArrowLeft size={14} />
      </Link>
    </section>
  );
}
export async function Insights({ params }: { params: Record<string, string | string[] | undefined> }) {
  const range = reportRange(params);
  const archive = params.archive === '1';
  const [ops, traffic, recent, evidence] = await Promise.all([
    businessReport(range).catch(() => null),
    (archive ? audienceReport(range) : trafficReport(range)).catch(() => null),
    recentSearches().catch(() => null),
    reviewSummary().catch(() => null),
  ]);
  const firstView = traffic && 'firstView' in traffic ? traffic.firstView : null;
  const views = new Map(traffic?.daily.map((d) => [d.day, d]));
  const combined = (p: Point) =>
    traffic
      ? {
          ...p,
          views: views.get(p.day)?.views ?? 0,
          visitors: archive ? (views.get(p.day)?.visitors ?? 0) : undefined,
        }
      : p;
  const daily = ops?.daily.map(combined);
  const secondary = archive ? audience : counters;
  const reportTitles = Object.fromEntries(
    Object.entries(titles).filter(([key]) => archive || !['exit', 'path'].includes(key)),
  );
  const rows = [
    [operations, ops],
    [secondary, traffic],
  ] as const;
  const metrics = [
    ['searches', operations.searches, ops],
    ['views', secondary.views, traffic],
    ['registrations', operations.registrations, ops],
    ['accounts', operations.accounts, ops],
  ] as const;
  const more = rows
    .flatMap(([labels, data]) => Object.entries(labels).map(([id, label]) => ({ id, label, data })))
    .filter(({ id }) => !metrics.some(([key]) => key === id));
  const { start, end, device, country, source } = range;
  const prevEnd = new Date(Date.parse(start) - 86400000).toISOString().slice(0, 10);
  const qs = { start, end, device, country, source, archive: archive ? '1' : '0' };
  const url = (overrides: Record<string, string>) => '/admin?' + new URLSearchParams({ ...qs, ...overrides });
  const detail = (report: string) => url({ report }) + '#reports';
  const initial = typeof params.report === 'string' ? params.report : 'page';
  const timeline = range.start + ' / ' + range.end;
  const success = ops?.current.searches
    ? 100 * (1 - (ops.current.missing ?? 0) / ops.current.searches)
    : null;
  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="mb-1 flex items-center gap-2 text-xs font-semibold text-blue-700">
            <ChartPie size={15} />
            التقارير · CarzBot
          </div>
          <h1 className="text-2xl font-bold tracking-tight">{archive ? 'أرشيف الجمهور' : 'نظرة عامة'}</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            className="flex items-center gap-1.5 rounded-full px-3 py-2 text-xs font-bold text-blue-800 hover:bg-blue-50"
            href={url({ archive: archive ? '0' : '1' })}
          >
            <Files size={15} />
            {archive ? 'العودة للعدادات الحالية' : 'أرشيف الجمهور'}
          </Link>
          <Export
            name={(archive ? 'archive-' : '') + start + '-' + end}
            rows={[
              ['المؤشر', timeline, 'الفترة السابقة'],
              ...rows.flatMap(([labels, data]) =>
                Object.entries(labels).map(([id, label]) => [
                  label,
                  data?.current[id] ?? '',
                  data?.previous[id] ?? '',
                ]),
              ),
              ['بداية الفترة السابقة', range.previous, prevEnd],
              ['الجهاز', device, ''],
              ['المصدر', source, ''],
              ['الدولة', country, ''],
            ]}
          />
        </div>
      </header>
      <nav className="flex gap-5 overflow-x-auto whitespace-nowrap border-b border-slate-200 text-[13px] font-bold text-slate-600">
        <a href="#overview" className="border-b-2 border-blue-600 pb-2 text-blue-700">
          ملخص الأداء
        </a>
        <Link href={detail('source')}>اكتساب الزيارات</Link>
        <Link href={detail('feature')}>التفاعل</Link>
        <Link href={detail('gaps')}>فجوات البحث</Link>
        <Link href="/admin/evidence">جودة الكتالوج</Link>
      </nav>
      <section id="overview" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1">
            {[1, 7, 14, 28, 90].map((n) => (
              <Link
                key={n}
                prefetch={false}
                className={
                  'rounded-full border px-3 py-1.5 text-xs font-semibold ' +
                  (end === range.today && range.days === n
                    ? 'border-blue-200 bg-blue-100 text-blue-900'
                    : 'border-slate-200 bg-white hover:bg-blue-50')
                }
                href={url({
                  start: new Date(Date.parse(range.today) - (n - 1) * 86400000).toISOString().slice(0, 10),
                  end: range.today,
                })}
              >
                {n === 1 ? 'اليوم' : num(n) + ' يوم'}
              </Link>
            ))}
          </div>
          <span className="text-xs text-slate-600">
            مقارنة مع{' '}
            <bdi>
              {range.previous} – {prevEnd}
            </bdi>{' '}
            · UTC
          </span>
        </div>
        <form
          key={JSON.stringify(qs)}
          className="grid grid-cols-2 items-end gap-2 text-xs font-medium text-slate-600 lg:flex lg:flex-wrap"
        >
          <input type="hidden" name="archive" value={qs.archive} />
          <label className="grid min-w-0 gap-1">
            من
            <input className={field} type="date" name="start" defaultValue={start} max={range.today} />
          </label>
          <label className="grid min-w-0 gap-1">
            إلى
            <input className={field} type="date" name="end" defaultValue={end} max={range.today} />
          </label>
          <label className="grid min-w-0 gap-1">
            الجهاز
            <select className={field} name="device" defaultValue={device}>
              <option value="">كل الأجهزة</option>
              <option value="mobile">هاتف</option>
              <option value="desktop">حاسوب</option>
              <option value="tablet">جهاز لوحي</option>
            </select>
          </label>
          <label className="grid min-w-0 gap-1">
            القناة
            <select className={field} name="source" defaultValue={source}>
              <option value="">كل القنوات</option>
              {sources.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
          <label className="grid min-w-0 gap-1">
            الدولة
            <input
              name="country"
              className={field + ' lg:w-20'}
              placeholder="EG"
              maxLength={2}
              pattern="[A-Za-z]{2}"
              defaultValue={country}
            />
          </label>
          <button className="rounded-full bg-[#155fc4] px-5 py-2.5 text-xs font-bold text-white hover:bg-blue-800">
            تطبيق
          </button>
          <Link href={archive ? '/admin?archive=1' : '/admin'} className="p-2 text-blue-700">
            إعادة ضبط
          </Link>
        </form>
        <p className="text-[11px] leading-5 text-slate-600">
          {archive
            ? 'إحصاءات الزيارات السابقة بموافقة أصحابها فقط. توقف تسجيل معرّفات الزوار.'
            : 'نعدّ المشاهدات والتفاعلات دون معرّفات للزوار. القناة تخص صفحة الدخول في المتصفح. لا يُنسب بحث الخادم إلى قناة.'}{' '}
          {firstView && firstView > range.previous && (
            <>
              أول مشاهدة في العدادات الحالية يوم <bdi>{firstView}</bdi>. لا تتوفر تغطية للأيام السابقة.{' '}
            </>
          )}
          فلاتر الجمهور لا تغيّر إجمالي البحث أو الحسابات.{' '}
          {end === range.today ? 'أرقام اليوم غير مكتملة.' : ''}
        </p>
      </section>
      {!ops && <p role="alert">تعذّر تحميل سجلات الحسابات والبحث.</p>}
      {!traffic && <p role="alert">تعذّر تحميل عدادات النشاط.</p>}
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {metrics.map(([id, label, data]) => (
          <Metric
            key={id}
            name={id}
            label={label}
            current={data?.current[id]}
            previous={data?.previous[id]}
          />
        ))}
      </div>
      <div className="grid gap-4 xl:grid-cols-[minmax(0,2.25fr)_minmax(245px,1fr)]">
        {daily && ops && <Trend key={JSON.stringify(qs)} points={daily} prior={ops.prior.map(combined)} />}
        <Realtime initial={recent} />
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        <MiniReport
          title={archive ? 'الزوار حسب المصدر' : 'المشاهدات حسب المصدر'}
          rows={traffic?.ranking.filter((r) => r.section === 'source')}
          href={detail('source')}
        />
        <MiniReport
          title="الصفحات الأكثر زيارة"
          rows={traffic?.ranking.filter((r) => r.section === 'page')}
          href={detail('page')}
        />
        <section className="flex flex-col rounded-2xl border border-slate-200 bg-white p-5">
          <h2 className="text-sm font-bold">جودة البحث والقطع</h2>
          <p className="mt-3 text-2xl font-bold">
            <bdi>{success == null ? '—' : success.toFixed(1) + '%'}</bdi>
          </p>
          <p className="text-xs text-slate-600">عمليات بحث لها نتائج · لا تعني تأكيد التوافق</p>
          <Link
            className="mt-3 flex justify-between border-b py-2 text-sm text-blue-700"
            href={detail('gaps')}
          >
            بلا نتائج <b>{num(ops?.current.missing)}</b>
          </Link>
          <Link
            className="flex justify-between py-2 text-sm text-blue-700"
            href="/admin/evidence?state=missing"
          >
            أدلة ناقصة الآن <b>{num(evidence?.missing)}</b>
          </Link>
          <Link
            className="mt-auto flex items-center gap-2 pt-2 text-xs font-bold text-blue-700"
            href="/admin/evidence"
          >
            فتح قائمة التحقق
            <ArrowLeft size={14} />
          </Link>
        </section>
      </div>
      <section id="reports" className="scroll-mt-3 space-y-3">
        <h2 className="mt-6 text-lg font-bold">تفاصيل التقارير</h2>
        <Rankings
          key={initial + JSON.stringify(qs)}
          initial={initial}
          rows={[...(traffic?.ranking ?? []), ...(ops?.ranking ?? [])]}
          titles={reportTitles}
        />
        <p className="text-xs leading-6 text-slate-600">
          صيغة السؤال تصنيف لعبارات البحث، وليست محادثات. تظهر العبارات المكررة بعد التصفية ضمن حد ٥٠٠ صف.{' '}
          {archive
            ? 'احتفاظ الزوار من الفترة السابقة ' +
              (traffic?.retention == null ? '—' : traffic.retention + '٪')
            : 'الأرقام في تقارير الدولة والجهاز والمصدر هي مشاهدات صفحات.'}
        </p>
      </section>
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {more.map(({ id, label, data }) => (
          <Metric
            name={id}
            key={id}
            label={label}
            current={data?.current[id]}
            previous={data?.previous[id]}
          />
        ))}
      </div>
    </div>
  );
}
