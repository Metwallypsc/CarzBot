import 'server-only';
import { sqlClient } from '@/db';
import { redactVinPii } from '@/lib/privacy';
import { GUEST_SEARCH_LIMIT } from '@/lib/rate-limit';
import { smartSearch } from './smart-search';

// Recreate only the exact recorded set under the current actor. Never spend quota on navigation.
export async function restoreSearch(query:string, userId:number|null, guestId:string|null, modelId:number|null=null, id:string|null=null) {
  if (!query || (!userId && !guestId)) return null;
  const safeQuery = redactVinPii(query);
  const [event]=await sqlClient`SELECT e.id, e.result_ids, g.searches,
    (SELECT jsonb_object_agg(result_id,vote) FROM search_result_feedback WHERE event_id=e.id) AS votes
    FROM search_events e LEFT JOIN guest_search_sessions g ON g.id=e.guest_id
    WHERE e.query=${safeQuery} AND e.model_id IS NOT DISTINCT FROM ${modelId}::int
    AND (${id}::uuid IS NULL OR e.id=${id}::uuid)
    AND ((e.user_id=${userId}::int AND e.guest_id IS NULL) OR (e.guest_id=${guestId}::uuid AND e.user_id IS NULL))
    AND e.status IN ('answered','no_results')
    ORDER BY e.created_at DESC LIMIT 1`;
  if (!event) return null;
  const result=await smartSearch(query,modelId);
  const ids=[...result.hits,...result.familyParts,...result.ownerReports,...result.evMatches,...result.community].map(row=>row.id);
  if (JSON.stringify(ids)!==JSON.stringify(event.result_ids)) return null;
  return {query,...result,remaining:guestId?GUEST_SEARCH_LIMIT-Number(event.searches):null,
    eventId:ids.length?String(event.id):null,votes:(event.votes??{}) as Record<string,'helpful'|'not_helpful'|'suspected_mismatch'>};
}
