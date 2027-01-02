import 'server-only';
import { evidenceColumns, evidenceExportSql } from './evidence-export';
import { getV2Sql } from './v2-db';
import { decisions } from './evidence-policy';

export const states = {
  verified: 'تم التحقق',
  pending: 'بانتظار التحقق',
  rejected: 'مرفوض',
  conflict: 'متعارض',
};
export type Filters = Record<string, string | string[] | undefined>;
export function queryOptions(params: Filters) {
  const value = (key: string) => (typeof params[key] === 'string' ? params[key].trim().slice(0, 90) : '');
  const state =
    decisions.find((d) => d === value('state')) || (value('state') === 'missing' ? 'missing' : '');
  return {
    q: value('q'),
    category: value('category'),
    source: value('source'),
    state,
    sort: value('sort') === 'recent' ? 'recent' : 'id',
    scope: value('scope') === 'inactive' ? 'inactive' : 'active',
    page: Math.min(100000, Math.max(1, parseInt(value('page'), 10) || 1)),
  };
}
export type Options = ReturnType<typeof queryOptions>;
export const size = 20;
export async function evidenceList(input: Options, download = false) {
  const sql = getV2Sql();
  if (!sql) throw Error('Engine unavailable');
  const fields = download ? evidenceColumns.join(',') : '*,count(*) OVER() AS matching';
  const queue = download ? '(' + evidenceExportSql + ')' : 'carzbot_v2.evidence_queue';
  const order = input.sort === 'recent' ? 'reviewed_at DESC NULLS LAST,id' : 'id';
  return sql.query(
    `SELECT ${fields} FROM (
      SELECT q.*,r.refs AS review_refs FROM ${queue} q
      LEFT JOIN carzbot_v2.evidence_reviews r ON r.id=q.last_id
      WHERE q.active=$1 AND ($2='' OR q.source_kind=$2)
      AND ($3='' OR q.state=$3 OR ($3='missing' AND q.domains<2))
      AND ($4='' OR strpos(lower(concat_ws(' ',q.id,q.name_en,q.family_slug,q.category,q.codes,q.vehicles)),lower($4))>0
       OR (length($4)>=4 AND EXISTS (SELECT 1 FROM carzbot_v2.part_numbers pn WHERE pn.part_group_id=q.id AND pn.mpn_norm=upper($4))))
      AND ($5='' OR q.category=$5)
    ) filtered ORDER BY ${order} ${download ? '' : 'LIMIT $6 OFFSET $7'}`,
    [
      input.scope === 'active',
      input.source,
      input.state,
      input.q,
      input.category,
      ...(download ? [] : [size, (input.page - 1) * size]),
    ],
  );
}

export async function reviewSummary(active = true) {
  const sql = getV2Sql();
  if (!sql) throw Error('Engine unavailable');
  const [row] = await sql`SELECT count(*)::int AS total,
    count(*) FILTER(WHERE state='verified')::int AS verified,
    count(*) FILTER(WHERE state='pending')::int AS pending,
    count(*) FILTER(WHERE state='rejected')::int AS rejected,
    count(*) FILTER(WHERE state='conflict')::int AS conflict,
    count(*) FILTER(WHERE domains<2)::int AS missing,
    array_agg(DISTINCT category ORDER BY category) AS categories,
    array_agg(DISTINCT source_kind ORDER BY source_kind) AS sources
    FROM carzbot_v2.evidence_queue WHERE active=${active}`;
  return row;
}
