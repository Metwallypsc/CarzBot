import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireStaff } from '@/lib/auth-guard';
import { getV2Sql } from '@/lib/v2-db';
import { states } from '@/lib/evidence';
import { sourceOwner } from '@/lib/evidence-policy';
import { recordDecision } from '../actions';

function Reference({ url }: { url: string }) {
  return sourceOwner(url) ? (
    <a
      className="block break-all text-teal-700 underline"
      target="_blank"
      rel="noreferrer"
      dir="ltr"
      href={url}
    >
      {url}
    </a>
  ) : (
    <p dir="ltr" className="break-all">
      {url.split(/[?#]/)[0]}
    </p>
  );
}
const messages = {
  invalid: 'راجع السبب والروابط. يلزم مصدران مستقلان مع تأكيد المطابقة للتحقق.',
  changed: 'تغيّر السجل. راجع التفاصيل مجددًا.',
  saved: 'حُفظت المراجعة دون تعديل النشر.',
  error: 'تعذر حفظ المراجعة.',
};
export default async function Detail({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ result?: string }>;
}) {
  const session = await requireStaff();
  const raw = (await params).id;
  const id = raw.replace(/%3A/gi, ':');
  const { result } = await searchParams;
  const sql = getV2Sql();
  if (!sql) return <p role="alert">لا تتوفر قاعدة البيانات</p>;
  const [[item], history, cars] = await Promise.all([
    sql`SELECT q.*,g.specs,g.position,g.safety_sensitive,g.quarantine_reason
        FROM carzbot_v2.evidence_queue q JOIN carzbot_v2.part_groups g ON g.id=q.id WHERE q.id=${id}`,
    sql`SELECT id,revision,decision,reason,refs,created_at,reviewer FROM carzbot_v2.evidence_reviews WHERE group_id=${id} ORDER BY id DESC`,
    sql`SELECT brand_en,model_en,years_label,engine_spec,shared_number FROM carzbot_v2.vehicle_fitments WHERE part_group_id=${id} ORDER BY brand_en,model_en`,
  ]);
  if (!item) notFound();
  const proof = String(item.source_proof ?? '').split(' | ');
  const sources = [...new Set(proof.filter((s) => sourceOwner(s)))];
  const notes = proof
    .filter((s) => !sourceOwner(s))
    .map((s) => s.split(/[?#]/)[0])
    .join(' · ');
  return (
    <section className="max-w-4xl space-y-4 break-words">
      <Link href="/admin/evidence" className="text-teal-700 underline">
        مراجعة الأدلة
      </Link>
      <h1 className="text-xl font-bold">
        <bdi>{item.name_en}</bdi> · {states[item.state as keyof typeof states]}
      </h1>
      {result && Object.hasOwn(messages, result) && (
        <p role="status" className="rounded-xl bg-muted p-3">
          {messages[result as keyof typeof messages]}
        </p>
      )}
      <p className="text-sm">{item.active ? 'نشطة في هذه القاعدة' : 'غير نشطة · غير منشورة'}</p>
      <div className="space-y-3 rounded-xl border p-4 text-sm">
        <p dir="ltr">
          {item.id} · {item.source_kind}
        </p>
        <p dir="ltr">{item.codes}</p>
        <p>
          الموضع · <bdi>{item.position || 'غير محدد'}</bdi>
        </p>
        <p>
          المواصفات · <bdi>{item.specs || 'غير متوفرة'}</bdi>
        </p>
        {item.safety_sensitive && (
          <p className="font-semibold text-amber-800">قطعة مرتبطة بالسلامة · تأكد من جميع تفاصيل التركيب</p>
        )}
        {!item.active && item.quarantine_reason && (
          <p>
            سبب الإيقاف · <bdi>{item.quarantine_reason}</bdi>
          </p>
        )}
        <details>
          <summary>تطبيقات السيارات ({cars.length})</summary>
          {cars.map((c, i) => (
            <p dir="ltr" key={i}>
              {[c.brand_en, c.model_en, c.years_label, c.engine_spec, c.shared_number]
                .filter(Boolean)
                .join(' · ')}
            </p>
          ))}
        </details>
        <h2 className="font-bold">الإثبات الحالي · {item.domains} نطاقات</h2>
        <p dir="ltr" className="break-all">
          {notes || '—'}
        </p>
        {sources.map((u) => (
          <Reference key={u} url={u} />
        ))}
        <h2 className="font-bold">مراجع الأرقام والتطبيقات · روابط الكتالوج العامة لا تثبت التوافق</h2>
        {item.links.map((u: string) => (
          <Reference key={u} url={u} />
        ))}
        {!item.links.length && <p>لا توجد روابط</p>}
      </div>
      {session.user.role === 'admin' && (
        <form
          action={recordDecision.bind(null, id, item.revision, String(item.last_id))}
          className="grid gap-3 rounded-xl border p-4 text-sm [&_input]:rounded-lg [&_input]:border [&_input]:p-2"
        >
          <h2 className="font-bold">تسجيل قرار داخلي · لا ينشر أو يفعّل أي مجموعة</h2>
          <select
            aria-label="قرار"
            name="decision"
            required
            defaultValue=""
            className="rounded-lg border p-2"
          >
            <option value="" disabled>
              اختر القرار
            </option>
            {Object.entries(states).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
          <textarea
            aria-label="السبب"
            className="rounded-lg border p-2"
            required
            name="reason"
            minLength={10}
            maxLength={600}
            placeholder="سبب القرار دون بيانات شخصية أو روابط"
          />
          <input
            type="url"
            name="primary"
            aria-label="دليل أول"
            placeholder="رابط المنتج أو صفحة الكتالوج"
            maxLength={450}
            dir="ltr"
          />
          <input
            type="url"
            name="secondary"
            aria-label="دليل ثان"
            placeholder="رابط من ناشر مستقل"
            maxLength={450}
            dir="ltr"
          />
          <label>
            <input type="checkbox" name="checked" /> طابقت كل رقم وموديل وجيل وسنة ومحرك وموضع ومواصفة مع
            الدليلين المستقلين.
          </label>
          <button className="rounded-lg bg-teal-800 p-2 text-white">حفظ القرار</button>
        </form>
      )}
      <h2 className="font-bold">سجل المراجعة · UTC</h2>
      {!history.length && <p>لم تُسجّل قرارات يدوية بعد.</p>}
      {history.map((h) => (
        <article key={h.id} className="rounded-xl border p-4 text-sm">
          <bdi>{new Date(h.created_at).toISOString()}</bdi> · {states[h.decision as keyof typeof states]} ·
          مراجع رقم {h.reviewer}
          {h.revision !== item.revision && ' · نسخة سابقة'}
          <p>{h.reason}</p>
          {h.refs.map((u: string) => (
            <Reference key={u} url={u} />
          ))}
        </article>
      ))}
    </section>
  );
}
