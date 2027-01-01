'use server';
import { redirect } from 'next/navigation';
import { requireAdmin } from '@/lib/auth-guard';
import { getV2Sql } from '@/lib/v2-db';
import { validReview } from '@/lib/evidence-policy';

export async function recordDecision(id: string, version: string, last: string, form: FormData) {
  const session = await requireAdmin();
  const sql = getV2Sql();
  const path = '/admin/evidence/' + encodeURIComponent(id);
  const value = (key: string) => String(form.get(key) ?? '').trim();
  const decision = value('decision');
  const reason = value('reason');
  const refs = [value('primary'), value('secondary')].filter(Boolean);
  if (!sql || !validReview(decision, reason, refs, value('checked') === 'on'))
    redirect(path + '?result=invalid');
  let result = 'error';
  try {
    const rows =
      await sql`INSERT INTO carzbot_v2.evidence_reviews(group_id,revision,decision,reviewer,reason,refs,previous_id)
      SELECT id,revision,${decision},${Number(session.user.id)},${reason},${refs}::text[],last_id
      FROM carzbot_v2.evidence_queue WHERE id=${id} AND revision=${version} AND last_id=${last}
      ON CONFLICT(group_id,previous_id) DO NOTHING RETURNING id`;
    result = rows.length ? 'saved' : 'changed';
  } catch {
    console.warn('Evidence review unavailable');
  }
  redirect(path + '?result=' + result);
}
