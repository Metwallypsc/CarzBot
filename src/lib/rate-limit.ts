import "server-only";
import {createHmac} from "node:crypto";
import {sqlClient} from "@/db";

export const GUEST_SEARCH_LIMIT = 20;

const localRateStore = new Map<string, { attempts: number; windowStart: number }>();
const localGuestStore = new Map<string, number>();
const WINDOW_MS = 15 * 60 * 1000;

function reserveLocalRate(scope: string, max: number): boolean {
  const now = Date.now();
  const prev = localRateStore.get(scope);
  if (!prev || now - prev.windowStart >= WINDOW_MS) {
    localRateStore.set(scope, { attempts: 1, windowStart: now });
    return true;
  }
  if (prev.attempts >= max) return false;
  prev.attempts += 1;
  return true;
}

export function recordLocalGuestSearch(guestId: string): number {
  const next = Math.min(GUEST_SEARCH_LIMIT, (localGuestStore.get(guestId) ?? 0) + 1);
  localGuestStore.set(guestId, next);
  return next;
}

export function privateScope(kind:string,value:string){if(!process.env.AUTH_SECRET)throw new Error("AUTH_SECRET required");return `${kind}:${createHmac("sha256",process.env.AUTH_SECRET).update(value).digest("hex")}`;}
export async function reserveRate(scope:string,max:number){
 try{
  const rows=await sqlClient`INSERT INTO auth_rate_limits(scope) VALUES (${scope}) ON CONFLICT(scope) DO UPDATE SET attempts=CASE WHEN auth_rate_limits.window_start < now()-interval '15 minutes' THEN 1 ELSE auth_rate_limits.attempts+1 END,window_start=CASE WHEN auth_rate_limits.window_start < now()-interval '15 minutes' THEN now() ELSE auth_rate_limits.window_start END WHERE auth_rate_limits.window_start < now()-interval '15 minutes' OR auth_rate_limits.attempts < ${max} RETURNING attempts`;
  return rows.length===1;
 }catch(e){
  if(process.env.VERCEL==='1')throw e;
  return reserveLocalRate(scope,max);
 }
}

// Reserve both limits in a consistent order. Return quota and replay state
// from the same request. The actual guest charge remains atomic at event insert.
export async function searchGate(userId:number|null,guestId:string|null,eventId:string,modelId:number|null){
 const actor=userId?privateScope('search:user',String(userId)):privateScope('search:guest',guestId!);
 try{
  const [gate]=await sqlClient`WITH reserved AS (
    INSERT INTO auth_rate_limits(scope) SELECT scope FROM (VALUES ('search:global'),(${actor}::text)) AS limits(scope) ORDER BY scope
    ON CONFLICT(scope) DO UPDATE SET
      attempts=CASE WHEN auth_rate_limits.window_start<now()-interval '15 minutes' THEN 1 ELSE auth_rate_limits.attempts+1 END,
      window_start=CASE WHEN auth_rate_limits.window_start<now()-interval '15 minutes' THEN now() ELSE auth_rate_limits.window_start END
    WHERE auth_rate_limits.window_start<now()-interval '15 minutes' OR
      auth_rate_limits.attempts<CASE WHEN excluded.scope='search:global' THEN 1200 ELSE 90 END
    RETURNING scope
  )
  SELECT (SELECT count(*)=2 FROM reserved) AS allowed,
    (${modelId}::int IS NULL OR EXISTS(SELECT 1 FROM car_models WHERE id=${modelId})) AS valid,
    coalesce((SELECT searches FROM guest_search_sessions WHERE id=${guestId}::uuid),0) AS used,
    (SELECT sha FROM carzbot_catalog.active_release WHERE slot=1) AS release_sha,
    (SELECT coalesce(json_agg(json_build_object('id',m.id,'brand',c.name_ar,'model',m.name_ar)),'[]')
       FROM car_models m JOIN car_makes c ON c.id=m.make_id) AS registered,
    EXISTS(SELECT 1 FROM carzbot_supplier_offers WHERE active AND stock<>'sold_out' AND expires_at>now()) AS has_offers,
    EXISTS(SELECT 1 FROM search_events WHERE id=${eventId}::uuid) AS replay`;
  return {...gate,localFallback:false};
 }catch(e){
  if(process.env.VERCEL==='1')throw e;
  const allowed=reserveLocalRate('search:global',1200)&&reserveLocalRate(actor,90);
  return {
    allowed,
    valid:modelId===null,
    used:guestId?(localGuestStore.get(guestId)??0):0,
    release_sha:null,
    registered:[],
    has_offers:false,
    replay:false,
    localFallback:true,
  };
 }
}
