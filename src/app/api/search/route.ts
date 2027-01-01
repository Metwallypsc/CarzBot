import {boundedJson} from '@/lib/bounded-json';
import { createHmac, randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { z } from "zod";
import { auth } from "@/auth";
import { sqlClient } from "@/db";
import { restoreSearch } from "@/lib/search/restore";
import { smartSearch } from "@/lib/search/smart-search";
import { GUEST_COOKIE, guestIdFromCookie, isSameOrigin, requestProtocol, signGuest } from "@/lib/guest-session";
import { GUEST_SEARCH_LIMIT, recordLocalGuestSearch, reserveRate, searchGate } from "@/lib/rate-limit";
import { redactVinPii } from "@/lib/privacy";
import { reportLater } from "@/lib/record-event";

const body = z.object({ requestId: z.string().uuid().optional(), q: z.string().trim().min(1).max(500), modelId: z.number().int().positive().max(2147483647).optional() });
const busy = () => NextResponse.json({ error: "حاول البحث مرة أخرى بعد قليل" }, { status: 429 });
const needLogin = () => NextResponse.json({ error: "سجّل الدخول لإكمال البحث", remaining: 0 }, { status: 401 });

export async function POST(request: Request) {
  // Same-origin JSON only. Search is an explicit POST, never a prefetchable GET.
  if (!isSameOrigin(request) || !request.headers.get("content-type")?.startsWith("application/json")) return NextResponse.json({ error: "طلب غير صالح" }, { status: 403 });
  const parsed = body.safeParse(await boundedJson(request));
  if (!parsed.success) return NextResponse.json({ error: "اكتب بحثًا صالحًا" }, { status: 400 });
  const q = parsed.data.q;
  const modelId = parsed.data.modelId ?? null;
  let replay: (() => Promise<NextResponse | null>) | undefined;
  try {
    const session = await auth();
    const userId = session?.user.id ? Number(session.user.id) : null;
    let guestId: string | null = null;
    if (!userId) {
      guestId = guestIdFromCookie((await cookies()).get(GUEST_COOKIE)?.value);
      if (!guestId) {
        if (!(await reserveRate("search:global",1200))) return busy();
        // Bootstrap a signed guest cookie before consuming a search; the client retries once.
        const id = randomUUID();
        const res = NextResponse.json({ bootstrap: true }, { status: 428 });
        res.cookies.set(GUEST_COOKIE, `${id}.${signGuest(id)}`, { httpOnly: true, sameSite: "lax", secure: requestProtocol(request) === "https", path: "/", maxAge: 60 * 60 * 24 * 365 });
        return res;
      }
    }
    // Bind retries to actor and input. Concurrent duplicate inserts roll back the
    // entire reservation CTE on the event primary key, including the quota update.
    const { requestId } = parsed.data;
    let id: string = randomUUID();
    if (requestId) {
      const hash = createHmac("sha256",process.env.AUTH_SECRET!)
        .update(JSON.stringify([userId,guestId,modelId,q,requestId])).digest("hex");
      id = [hash.slice(0,8),hash.slice(8,12),"4"+hash.slice(13,16),"8"+hash.slice(17,20),hash.slice(20,32)].join("-");
      replay = async () => {
        const prior = await restoreSearch(q,userId,guestId,modelId,id);
        return prior ? NextResponse.json({...prior,eventId:prior.eventId??undefined},{headers:{"Cache-Control":"no-store"}}) : null;
      };
    }
    const start=performance.now();
    const gate=await searchGate(userId,guestId,id,modelId);
    if(!gate.allowed)return busy();
    if(!gate.valid)return NextResponse.json({error:"الموديل غير موجود"},{status:400});
    if(gate.replay&&replay){
      const prior=await replay();
      if(prior)return prior;
    }
    let remaining=guestId?GUEST_SEARCH_LIMIT-Number(gate.used):null;
    if(remaining!==null&&remaining<=0)return (await replay?.())??needLogin();
    const ready=performance.now();
    const { intent, hits, externalEvidence, community, familyParts, ownerReports, evMatches } = await smartSearch(q,modelId,{
      sha:gate.release_sha,registered:gate.registered,hasOffers:gate.has_offers,localFallback:gate.localFallback
    });
    const matched=performance.now();
    // Feedback can attach to any shown result: catalog/research hits, family DB parts, owner reports, EV matches and community report groups.
    const resultIds = [...hits.map(h => h.id), ...familyParts.map(p => p.id), ...ownerReports.map(r => r.id), ...evMatches.map(e => e.id), ...community.map(c => c.id)];
    const useful = resultIds.length > 0;
    // Only a successful, useful result consumes quota. The conditional update is atomic.
    if (gate.localFallback) {
      if (guestId && useful) {
        const used = recordLocalGuestSearch(guestId);
        remaining = GUEST_SEARCH_LIMIT - used;
      }
      return NextResponse.json({ hits, intent, externalEvidence, community, familyParts, ownerReports, evMatches, remaining }, { headers: { "Cache-Control": "no-store" } });
    }
    const safeQueryLog = redactVinPii(q);
    if (guestId && useful) {
      const rows = await sqlClient`WITH reserved AS (
        INSERT INTO guest_search_sessions(id,searches) VALUES (${guestId},1)
        ON CONFLICT(id) DO UPDATE SET searches=guest_search_sessions.searches+1 WHERE guest_search_sessions.searches<${GUEST_SEARCH_LIMIT} RETURNING id,searches
      ), recorded AS (
        INSERT INTO search_events(id,guest_id,query,model_id,status,result_ids) SELECT ${id},id,${safeQueryLog},${modelId},'answered',${JSON.stringify(resultIds)}::jsonb FROM reserved RETURNING id
      ) SELECT searches FROM reserved CROSS JOIN recorded`;
      if (!rows.length) return (await replay?.()) ?? needLogin();
      remaining = GUEST_SEARCH_LIMIT - Number(rows[0].searches);
    } else if (guestId) {
      const [record]=await sqlClient`WITH session AS (
        INSERT INTO guest_search_sessions(id,searches) VALUES (${guestId},0)
        ON CONFLICT(id) DO UPDATE SET searches=guest_search_sessions.searches RETURNING id,searches
      ), event AS (
        INSERT INTO search_events(id,guest_id,query,model_id,status,result_ids)
        SELECT ${id},id,${safeQueryLog},${modelId},'no_results','[]'::jsonb FROM session RETURNING id
      ) SELECT searches FROM session CROSS JOIN event`;
      remaining=GUEST_SEARCH_LIMIT-Number(record.searches);
    } else {
      await sqlClient`INSERT INTO search_events(id,user_id,query,model_id,status,result_ids) VALUES (${id},${userId},${safeQueryLog},${modelId},${useful ? "answered" : "no_results"},${JSON.stringify(resultIds)}::jsonb)`;
    }
    reportLater({ id, kind: 'search', page: 'search', brand: intent.brand, model: intent.model,
      label: useful ? 'answered' : 'no_results' }, userId);
    // eventId is returned only for a recorded, answered search so feedback can reference it.
    return NextResponse.json({ hits, intent, externalEvidence, community, familyParts, ownerReports, evMatches, remaining, ...(useful ? { eventId: id } : {}) }, { headers: {
      "Cache-Control":"no-store",
      "Server-Timing":`gate;dur=${Math.round(ready-start)}, match;dur=${Math.round(matched-ready)}, record;dur=${Math.round(performance.now()-matched)}`
    } });
  } catch (e) {
    if (replay && (e as {code?:string})?.code === "23505") {
      const prior = await replay().catch(() => null);
      if (prior) return prior;
    }
    console.error("Search failed", e instanceof Error ? e.name : "unknown");
    return NextResponse.json({ error: "تعذر البحث مؤقتًا. حاول مرة أخرى." }, { status: 503 });
  }
}
