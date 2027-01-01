import { businessReport, audienceReport, type Totals } from '@/lib/reports';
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

function Cards({
  labels,
  data,
}: {
  labels: Record<string, string>;
  data: { current: Totals; previous: Totals };
}) {
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-5">
      {Object.entries(labels).map(([key, name]) => {
        const value = data.current[key],
          prior = data.previous[key];
        const diff = value != null && prior != null ? Math.round((value - prior) * 10) / 10 : null;
        return (
          <div className="rounded-2xl border bg-white p-4" key={key}>
            <p className="text-xs font-semibold text-slate-600">{name}</p>
            <p className="my-2 text-2xl font-black tabular-nums text-teal-950">
              {value?.toLocaleString('ar-EG') ?? '—'}
            </p>
            <p className="text-xs text-slate-500">
              السابق {prior?.toLocaleString('ar-EG') ?? '—'}{' '}
              {diff !== null && (
                <bdi dir="ltr" className="text-teal-700">
                  ({diff > 0 ? '+' : ''}
                  {diff})
                </bdi>
              )}
            </p>
          </div>
        );
      })}
    </div>
  );
}

export async function Insights({ params }: { params: Record<string, string | string[] | undefined> }) {
  const range = reportRange(params);
  const [ops, traffic] = await Promise.all([
    businessReport(range).catch(() => {
      console.warn('Business report unavailable');
      return null;
    }),
    audienceReport(range).catch(() => {
      console.warn('Audience report unavailable');
      return null;
    }),
  ]);
  const field = 'min-w-0 max-w-full rounded-lg border bg-white p-2 text-sm text-slate-800';
  const daily = ops?.daily.map((point) => {
    const activity = traffic?.daily.find((p) => p.day === point.day);
    return traffic ? { ...point, visitors: activity?.visitors ?? 0, views: activity?.views ?? 0 } : point;
  });
  const rows = [
    [operations, ops],
    [audience, traffic],
  ] as const;
  return (
    <section className="space-y-5">
      <header className="rounded-3xl bg-teal-950 p-5 text-white sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-black">أداء كارز بوت</h1>
          <Export
            name={range.start + '-' + range.end}
            rows={[
              ['المؤشر', range.start + ' / ' + range.end, 'الفترة السابقة'],
              ...rows.flatMap(([labels, data]) =>
                Object.entries(labels).map(([id, label]) => [
                  label,
                  data?.current[id] ?? '',
                  data?.previous[id] ?? '',
                ]),
              ),
            ]}
          />
        </div>
        <form key={JSON.stringify(range)} className="mt-5 flex flex-wrap items-end gap-3 text-xs">
          <label className="grid min-w-0 gap-1">
            من
            <input className={field} type="date" name="start" defaultValue={range.start} max={range.today} />
          </label>
          <label className="grid min-w-0 gap-1">
            إلى
            <input className={field} type="date" name="end" defaultValue={range.end} max={range.today} />
          </label>
          <label className="grid gap-1">
            جهاز الزائر
            <select className={field} name="device" defaultValue={range.device}>
              <option value="">كل الأجهزة</option>
              {['mobile', 'desktop', 'tablet'].map((d) => (
                <option key={d}>{d}</option>
              ))}
            </select>
          </label>
          <label className="grid gap-1">
            القناة
            <select name="source" className={field} defaultValue={range.source}>
              <option value="">كل القنوات</option>
              {sources.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
          <label className="grid gap-1">
            الدولة
            <input
              name="country"
              placeholder="EG"
              maxLength={2}
              pattern="[A-Za-z]{2}"
              className={field + ' w-20'}
              defaultValue={range.country}
            />
          </label>
          <button className="rounded-lg bg-amber-400 px-5 py-2.5 text-sm font-bold text-teal-950">
            تطبيق
          </button>
        </form>
        <p className="mt-3 text-xs leading-6 text-teal-100">
          بالتوقيت العالمي · حتى ٩٠ يومًا · مقارنة بالفترة السابقة من {range.previous} لنفس عدد الأيام. فلاتر
          الزوار لا تغيّر سجلات الحسابات والبحث.
        </p>
      </header>
      {ops ? <Cards labels={operations} data={ops} /> : <p role="alert">تعذّر تحميل سجلات الحسابات والبحث.</p>}
      {daily && <Trend key={range.start + range.end} points={daily} />}
      <h2 className="text-lg font-black">الجمهور والتفاعل</h2>
      {!traffic ? (
        <p role="alert">إحصاءات الزيارات غير متاحة. راجع اتصال قاعدة البيانات وتحديث 0015.</p>
      ) : (
        <>
          <p className="text-sm leading-6 text-slate-600">
            الزوار الموافقون فقط. النشاط للحسابات المسجّلة حتى آخر يوم. الاحتفاظ بزوار الفترة السابقة{' '}
            {traffic.retention == null ? '—' : traffic.retention + '٪'}.
          </p>
          {!traffic.current.visitors && (
            <p className="rounded-xl bg-teal-50 p-4">لا توجد زيارات مسجلة بهذه الفلاتر.</p>
          )}
          <Cards labels={audience} data={traffic} />
        </>
      )}
      <h2 className="text-lg font-black">تفاصيل الأداء</h2>
      <Rankings titles={titles} rows={[...(traffic?.ranking ?? []), ...(ops?.ranking ?? [])]} />
      <p className="text-xs leading-6 text-slate-500">
        نصنّف عبارات البحث حسب كلمات السؤال وعلامات الاستفهام. لا تقيس هذه الأرقام أسئلة المحادثة. نعرض حتى ٥٠٠ عبارة متكررة بعد التصفية. آخر صفحة
        مؤشر على نهاية الجلسة وقد تكون الزيارة ناجحة.
      </p>
    </section>
  );
}
