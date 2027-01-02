import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Database, FileSearch, Layers, Globe, CheckCircle2, CircleAlert, Download } from 'lucide-react';
import { requireStaff } from '@/lib/auth-guard';
import type { Filters } from '@/lib/evidence';
import { sources, filters, sourceRows, catalogSources, labels, groups, size } from '@/lib/source-review';

const count = (n: unknown) => Number(n).toLocaleString('ar-EG');
const stamp = (s: unknown) => new Date(String(s)).toISOString().slice(0, 16).replace('T', ' ');
const sourceNames: Record<string, string> = sources;
const statuses: Record<string, string> = groups;
const hints: Record<string, string> = {
  registry: 'أرقام من سجل البحث مع فحص حالة منتجات DENSO',
  kyb_pdf: 'تطابق رقم في صفحة بعينها من كتالوج المساعدين أو اليايات',
  vpic: 'مطابقة الاسم والسنة لثلاث سيارات في السوق الأمريكي',
  recalls: 'حملات أمريكية على مستوى الطراز والسنة فقط',
  meta: 'ملخص موضوعات صفحة نديرها بتفويض. التعليقات تحتاج إذنًا منفصلًا.',
  dealgo: 'موضوعات من عناوين تصدير محلي مُصرّح به فقط',
};
function Reference({ context }: { context: string }) {
  const matched = /^kyb_(shock|spring)\.pdf#page=([1-9][0-9]{0,2})$/.exec(context);
  if (!matched) return <bdi>{context}</bdi>;
  const doc =
    matched[1] === 'shock'
      ? 'Shock-Absorber-Catalogue-2022-Version-A-ENG'
      : 'Coil-Spring-Catalogue-2022-Version-A-ENG';
  return (
    <a
      href={`https://kyb-europe.com/wp-content/uploads/2022/06/KYB-${doc}.pdf#page=${matched[2]}`}
      target="_blank"
      rel="noreferrer"
      className="text-blue-700 underline"
    >
      {matched[1] === 'shock' ? 'مساعدين' : 'يايات'} · ص {matched[2]}
    </a>
  );
}

export default async function SourceReview({ searchParams }: { searchParams: Promise<Filters> }) {
  await requireStaff();
  if (process.env.CARZBOT_STAGING !== '1') notFound();
  const f = filters(await searchParams);
  const query = (params: Record<string, string>) => '?' + new URLSearchParams({ ...f, page: '1', ...params });
  const result = await Promise.all([catalogSources(), sourceRows(f)]).catch(() => null);
  if (!result) return <p role="alert">تعذّر تحميل المصادر. تحقق من اتصال قاعدة التجربة وتحديث 008.</p>;
  const [{ checks, totals }, rows] = result;
  const n = Number(rows[0]?.matching ?? 0);
  const page = Number(f.page);
  const cards = [
    ['أرقام للبحث', totals.candidates, FileSearch, { group: 'candidate' }],
    ['أرقام موجودة', totals.known, Database, { group: 'known' }],
    ['تطابقات صفحات KYB', totals.pages, Layers, { source: 'kyb_pdf' }],
    ['حملات أمريكية', totals.campaigns, Globe, { source: 'recalls' }],
  ] as const;
  return (
    <section className="space-y-5">
      <header>
        <Link className="text-sm text-blue-700" href="/admin/data">
          إدارة البيانات
        </Link>
        <h1 className="mt-1 text-2xl font-bold">مصادر البحث</h1>
        <p className="mt-2 text-sm leading-6 text-slate-600">
          نفصل أرقام البحث عن الكتالوج المنشور. نعدّ كل علامة ورقم مرة واحدة عبر المصادر، بما فيها السجلات غير
          النشطة. لا تثبت الإشارات أو الاستدعاءات توافق أي قطعة في مصر.
        </p>
      </header>
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {cards.map(([title, total, Icon, params]) => (
          <Link
            prefetch={false}
            href={'?' + new URLSearchParams(params) + '#results'}
            key={title}
            className="rounded-2xl border bg-white p-4 hover:border-blue-500"
          >
            <Icon size={17} className="mb-2 text-blue-600" />
            <p className="text-xs text-slate-600">{title}</p>
            <strong className="mt-1 block text-2xl">{count(total)}</strong>
          </Link>
        ))}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-bold">حالة آخر فحص · UTC</h2>
        <span className="text-sm text-slate-600">
          {count(checks.filter((x) => x.state === 'ready').length)} من {count(Object.keys(sources).length)}{' '}
          متاحة
        </span>
      </div>
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {Object.entries(sources).map(([id, name]) => {
          const check = checks.find((x) => x.source === id);
          const ok = check?.state === 'ready';
          return (
            <article key={id} className="flex flex-col gap-2 rounded-2xl border bg-white p-4 text-xs">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-bold">
                  <bdi>{name}</bdi>
                </h3>
                {ok ? (
                  <span className="flex items-center gap-1 text-teal-700">
                    <CheckCircle2 size={15} />
                    اكتمل الفحص
                  </span>
                ) : (
                  <span className="flex items-center gap-1 text-amber-800">
                    <CircleAlert size={15} />
                    {check?.state === 'failed' ? 'تعذّر الفحص' : check ? 'يتطلب إعدادًا' : 'لم يُفحص'}
                  </span>
                )}
              </div>
              <p className="grow leading-5 text-slate-600">{hints[id]}</p>
              {ok ? (
                <>
                  <p>
                    فُحص {count(check.scanned)} · استُبعد {count(check.omitted)} · نتائج{' '}
                    {count(check.observations)}
                  </p>
                  {check.source_at && (
                    <p>
                      تاريخ المدخل الأقدم <bdi>{stamp(check.source_at)}</bdi>
                    </p>
                  )}
                  <Link
                    prefetch={false}
                    className="font-semibold text-blue-700"
                    href={'?source=' + id + '#results'}
                  >
                    عرض النتائج {check.snapshot ? '· لم تتغير البيانات' : ''}
                  </Link>
                </>
              ) : (
                <p className="font-semibold text-amber-800">
                  {check ? (labels[check.reason] ?? 'راجع إعدادات المصدر') : 'شغّل فحص المصادر'}
                </p>
              )}
              {check && <bdi className="text-slate-500">{stamp(check.checked_at)}</bdi>}
            </article>
          );
        })}
      </div>
      <details className="rounded-xl border bg-white p-4 text-sm leading-7">
        <summary className="cursor-pointer font-semibold">كيف نقرأ الأرقام ونربط المصادر؟</summary>
        <p>
          يشمل السجل صفوف التطبيقات. تجمع النتائج المكررة تحت الرقم والمصدر. نعدّ صفحة الكتالوج مرة لكل رقم.
          قد يتكرر الرقم في أكثر من صفحة أو مصدر. لا تُضاف النتائج إلى هدف مئة ألف. لا نجمع أعداد الموضوعات
          عبر مصدرين.
        </p>
        <p>
          لقراءة صفحة Facebook، اضبط التفويض على جهاز المشغّل. لاستيراد DeAlgo، ضع ملف HTML المصرّح به في مجلد
          الاستيراد المحلّي. لا تدخل أي مفتاح هنا. يتطلب التحديث تشغيل الفحص على الجهاز.
        </p>
      </details>
      <section id="results" className="rounded-2xl border bg-white p-4">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-bold">نتائج البحث · {count(n)}</h2>
          <a
            className="flex items-center gap-2 text-sm text-blue-700"
            href={'/api/admin/sources' + query({})}
          >
            <Download size={16} />
            تصدير النتائج CSV
          </a>
        </div>
        <form
          key={query({})}
          className="mb-3 flex flex-wrap gap-2 text-sm [&>select]:max-w-full [&>select]:rounded-lg [&>select]:border [&>select]:p-2"
        >
          <input
            type="search"
            name="q"
            aria-label="رقم أو علامة أو موديل"
            maxLength={64}
            placeholder="رقم أو علامة أو موديل"
            defaultValue={f.q}
            className="min-w-0 grow rounded-lg border p-2"
          />
          <select name="source" aria-label="المصدر" defaultValue={f.source}>
            <option value="">كل المصادر</option>
            {Object.entries(sources).map(([key, val]) => (
              <option key={key} value={key}>
                {val}
              </option>
            ))}
          </select>
          <select name="group" aria-label="التصنيف" defaultValue={f.group}>
            <option value="">كل التصنيفات</option>
            {Object.entries(groups).map(([key, val]) => (
              <option key={key} value={key}>
                {val}
              </option>
            ))}
          </select>
          <button className="rounded-lg bg-blue-700 px-4 py-2 text-white">تطبيق</button>
          <Link href="/admin/sources" className="p-2 text-blue-700">
            مسح
          </Link>
        </form>
        {!rows.length ? (
          <p className="py-6 text-sm">لا توجد نتائج لهذه الصفحة أو الفلاتر.</p>
        ) : (
          <div className="overflow-auto">
            <table className="w-full whitespace-nowrap text-sm [&_td]:p-3 [&_th]:p-3 [&_th]:text-start">
              <thead className="bg-slate-50">
                <tr>
                  {['العلامة والرقم', 'المصدر', 'المرجع', 'مرات الظهور', 'التصنيف'].map((x) => (
                    <th key={x}>{x}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr className="border-t" key={[r.source, r.kind, r.brand, r.code, r.context].join('/')}>
                    <td>
                      <bdi>
                        {r.brand} · {r.code}
                      </bdi>
                    </td>
                    <td>
                      <bdi>{sourceNames[r.source]}</bdi>
                    </td>
                    <td>
                      <Reference context={r.context} />
                    </td>
                    <td>{count(r.mentions)}</td>
                    <td>
                      {statuses[r.disposition]}{' '}
                      {r.disposition === 'known' && (
                        <Link
                          className="text-blue-700 underline"
                          prefetch={false}
                          href={'/admin/evidence?q=' + encodeURIComponent(r.code)}
                        >
                          بحث في الأدلة
                        </Link>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <nav className="mt-4 flex gap-5 text-sm" aria-label="صفحات المصادر">
          {page > 1 && <Link href={query({ page: String(page - 1) }) + '#results'}>السابق</Link>}
          <span>
            {page} / {Math.max(1, Math.ceil(n / size))}
          </span>
          {page * size < n && <Link href={query({ page: String(page + 1) }) + '#results'}>التالي</Link>}
        </nav>
      </section>
    </section>
  );
}
