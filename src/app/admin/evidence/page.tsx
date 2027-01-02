import Link from 'next/link';
import { requireStaff } from '@/lib/auth-guard';
import { evidenceList, queryOptions, reviewSummary, size, states, type Filters } from '@/lib/evidence';

export default async function Evidence({ searchParams }: { searchParams: Promise<Filters> }) {
  await requireStaff();
  const f = queryOptions(await searchParams);
  const data = await Promise.all([reviewSummary(f.scope === 'active'), evidenceList(f)]).catch(() => null);
  if (!data) return <p role="alert">تعذر تحميل الأدلة. تحقق من تحديث قاعدة البيانات 006.</p>;
  const [stats, rows] = data;
  const link = (page: number) => '?' + new URLSearchParams({ ...f, page: String(page) });
  const count = Number(rows[0]?.matching ?? 0);
  return (
    <section className="space-y-5">
      <header className="rounded-2xl bg-teal-950 p-6 text-white">
        <h1 className="text-2xl font-bold">مراجعة أدلة التوافق</h1>
        <p className="mt-2 text-sm leading-7">
          إجمالي المجموعات {f.scope === 'active' ? 'النشطة' : 'غير النشطة'} ·{' '}
          {stats.total.toLocaleString('ar-EG')}. نقص الأدلة يعني غياب رابطين من نطاقين مختلفين في إثبات
          الكتالوج. القرار هنا لا يغيّر النشر.
        </p>
      </header>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        {Object.entries({ ...states, missing: 'أدلة ناقصة' }).map(([key, label]) => (
          <Link
            key={key}
            className={
              'rounded-xl border p-4 ' + (key === f.state ? 'border-teal-600 bg-teal-50 text-teal-950' : '')
            }
            prefetch={false}
            href={'?' + new URLSearchParams({ ...f, state: key === f.state ? '' : key, page: '1' })}
          >
            <span className="text-sm">{label}</span>
            <strong className="block text-2xl">{stats[key].toLocaleString('ar-EG')}</strong>
          </Link>
        ))}
      </div>
      <form
        key={link(1)}
        className="flex flex-wrap gap-2 text-sm [&>select]:max-w-full [&>select]:rounded-lg [&>select]:border [&>select]:p-2"
      >
        <input
          aria-label="البحث"
          placeholder="رقم القطعة أو العلامة أو السيارة"
          name="q"
          defaultValue={f.q}
          className="min-w-0 grow rounded-lg border p-2"
          maxLength={90}
        />
        <select name="scope" aria-label="النطاق" defaultValue={f.scope}>
          <option value="active">نشطة</option>
          <option value="inactive">غير نشطة</option>
        </select>
        <select name="state" aria-label="الحالة" defaultValue={f.state}>
          <option value="">كل الحالات</option>
          {Object.entries({ ...states, missing: 'أدلة ناقصة' }).map(([k, label]) => (
            <option value={k} key={k}>
              {label}
            </option>
          ))}
        </select>
        <select name="source" aria-label="المصدر" defaultValue={f.source}>
          <option value="">كل المصادر</option>
          {(stats.sources ?? []).map((s: string) => (
            <option key={s}>{s}</option>
          ))}
        </select>
        <select name="category" aria-label="نوع القطعة" defaultValue={f.category}>
          <option value="">كل أنواع القطع</option>
          {(stats.categories ?? []).filter(Boolean).map((s: string) => (
            <option key={s} value={s}>
              {s.replaceAll('_', ' ')}
            </option>
          ))}
        </select>
        <select name="sort" aria-label="الترتيب" defaultValue={f.sort}>
          <option value="id">حسب المعرّف</option>
          <option value="recent">أحدث المراجعات</option>
        </select>
        <button className="rounded-lg bg-teal-800 px-4 py-2 text-white">تطبيق</button>
        <Link href="/admin/evidence" className="p-2 underline">
          مسح
        </Link>
      </form>
      <div className="flex justify-between">
        <span>{count.toLocaleString('ar-EG')} نتيجة</span>
        <a href={'/api/admin/evidence' + link(1)} className="text-teal-700 underline">
          تصدير النتائج CSV
        </a>
      </div>
      {!rows.length ? (
        <p>
          لا توجد مجموعات مطابقة لهذه الصفحة.{' '}
          <Link className="underline" href={link(1)}>
            العودة للأولى
          </Link>
        </p>
      ) : (
        <div className="overflow-auto rounded-xl border">
          <table className="w-full text-start text-sm [&_td]:p-3 [&_th]:p-3 [&_th]:text-start">
            <thead className="bg-muted">
              <tr>
                <th>المجموعة</th>
                <th>الأرقام</th>
                <th>المصدر</th>
                <th>النطاقات</th>
                <th>الحالة</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id} className="border-t">
                  <td className="min-w-48 max-w-96 break-words">
                    <Link
                      className="font-semibold text-teal-700 underline"
                      prefetch={false}
                      href={'/admin/evidence/' + encodeURIComponent(row.id)}
                    >
                      <bdi>{row.name_en || row.id}</bdi>
                    </Link>
                    <small className="block max-w-80 truncate" dir="ltr">
                      {row.id}
                    </small>
                  </td>
                  <td>
                    <div className="max-w-64 truncate" dir="ltr">
                      {row.codes || '—'}
                    </div>
                  </td>
                  <td>{row.source_kind}</td>
                  <td>{row.domains}</td>
                  <td>{states[row.state as keyof typeof states]}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <nav aria-label="صفحات المراجعة" className="flex gap-5">
        {f.page > 1 && <Link href={link(f.page - 1)}>السابق</Link>}
        <span>
          صفحة {f.page} / {Math.max(1, Math.ceil(count / size))}
        </span>
        {f.page * size < count && <Link href={link(f.page + 1)}>التالي</Link>}
      </nav>
    </section>
  );
}
