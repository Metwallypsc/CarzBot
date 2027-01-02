import 'server-only';
import { getV2Sql } from './v2-db';
import type { Filters } from './evidence';

export const sources = {
  registry: 'سجل القطع · S3',
  kyb_pdf: 'كتالوجات KYB',
  vpic: 'NHTSA · vPIC',
  recalls: 'NHTSA · الاستدعاءات',
  meta: 'Facebook · Page',
  dealgo: 'DeAlgo · HTML',
};
export const groups = {
  candidate: 'رقم يحتاج بحثًا',
  known: 'موجود في القاعدة',
  us_only: 'مرجع أمريكي',
  signal: 'اهتمام مجتمعي',
};
export const labels: Record<string, string> = {
  no_access: 'يتطلب صلاحية قراءة الصفحة',
  no_scope: 'راجع نطاق التفويض',
  no_export: 'بانتظار تصدير مصرّح به',
  invalid: 'تعذرت مطابقة بنية البيانات',
  unavailable: 'تعذر الاتصال بالمصدر',
  rate_limit: 'بلغ حد الطلبات',
  incomplete: 'نتائج غير مكتملة',
};
export const size = 25;
export function filters(input: Filters) {
  const value = (key: string) => (typeof input[key] === 'string' ? input[key].trim().slice(0, 64) : '');
  const source = value('source'),
    group = value('group');
  return {
    source: Object.hasOwn(sources, source) ? source : '',
    group: Object.hasOwn(groups, group) ? group : '',
    q: value('q'),
    page: String(Math.min(10000, Math.max(1, parseInt(value('page'), 10) || 1))),
  };
}
function database() {
  const sql = getV2Sql();
  if (!sql || process.env.CARZBOT_STAGING !== '1') throw Error('Staging only');
  return sql;
}
export async function catalogSources() {
  const sql = database();
  const [checks, [totals]] = await Promise.all([
    sql`SELECT c.source,c.state,c.reason,c.checked_at,c.source_at,c.scanned,c.omitted,c.snapshot,
     (SELECT count(*)::int FROM carzbot_v2.source_observations_review x WHERE x.check_id=coalesce(c.snapshot,c.id)) AS observations
     FROM carzbot_v2.source_latest c`,
    sql`SELECT count(DISTINCT (brand,code)) FILTER (WHERE disposition='candidate')::int AS candidates,
      count(DISTINCT (brand,code)) FILTER (WHERE disposition='known')::int AS known,
      count(*) FILTER (WHERE kind='page')::int AS pages,
      count(*) FILTER (WHERE kind='campaign')::int AS campaigns
      FROM carzbot_v2.source_review`,
  ]);
  return { checks, totals };
}
export async function sourceRows(input: ReturnType<typeof filters>, download = false) {
  const sql = database();
  return sql.query(
    `SELECT source,kind,brand,code,context,mentions,disposition,checked_at,source_at,
   count(*) OVER() AS matching
   FROM carzbot_v2.source_review
   WHERE ($1='' OR source=$1) AND ($2='' OR disposition=$2)
     AND ($3='' OR strpos(lower(concat_ws(' ',brand,code,context)),lower($3))>0
      OR (length(regexp_replace(upper($3),'[^A-Z0-9]','','g'))>=4 AND code=regexp_replace(upper($3),'[^A-Z0-9]','','g')))
   ORDER BY disposition,brand,code,source,context
   ${download ? '' : 'LIMIT $4 OFFSET $5'}`,
    [input.source, input.group, input.q, ...(download ? [] : [size, (Number(input.page) - 1) * size])],
  );
}
