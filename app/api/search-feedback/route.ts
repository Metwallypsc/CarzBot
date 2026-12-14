import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/auth";
import { sqlClient } from "@/db";
import { GUEST_COOKIE, guestIdFromCookie, isSameOrigin } from "@/lib/guest-session";
import { privateScope, reserveRate } from "@/lib/rate-limit";

// Feedback measures usefulness / suspected mismatch only. It never changes verification state.
const schema = z.object({
  eventId: z.string().uuid(),
  resultId: z.string().min(1).max(256),
  vote: z.enum(["helpful", "not_helpful", "suspected_mismatch"]),
}).strict();

const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });

export async function POST(request: Request) {
  if (!isSameOrigin(request) || !request.headers.get("content-type")?.startsWith("application/json")) return json({ error: "طلب غير صالح" }, 403);
  const length = request.headers.get("content-length");
  if (length && Number(length) > 4096) return json({ error: "طلب كبير" }, 413);
  const raw = await request.text();
  if (raw.length > 4096) return json({ error: "طلب كبير" }, 413);
  let input: unknown;
  try { input = JSON.parse(raw); } catch { return json({ error: "طلب غير صالح" }, 400); }
  const parsed = schema.safeParse(input);
  if (!parsed.success) return json({ error: "طلب غير صالح" }, 400);
  try {
    const session = await auth();
    const userId = session?.user?.id ? Number(session.user.id) : null;
    if (userId !== null && (!Number.isSafeInteger(userId) || userId <= 0)) return json({ error: "جلسة غير صالحة" }, 401);
    const guestId = userId === null ? guestIdFromCookie((await cookies()).get(GUEST_COOKIE)?.value) : null;
    if (userId === null && !guestId) return json({ error: "جلسة غير صالحة" }, 401);
    const actor = userId === null ? `guest:${guestId}` : `user:${userId}`;
    if (!(await reserveRate("feedback:global", 1200)) || !(await reserveRate(privateScope("feedback:actor", actor), 60))) return json({ error: "حاول بعد قليل" }, 429);
    const { eventId, resultId, vote } = parsed.data;
    // Ownership + membership are enforced in the same statement as the upsert (atomic, race-free).
    const rows = await sqlClient`INSERT INTO search_result_feedback(event_id,result_id,vote)
      SELECT id,${resultId},${vote} FROM search_events
      WHERE id=${eventId}::uuid AND status='answered' AND result_ids @> ${JSON.stringify([resultId])}::jsonb
      AND ((${userId}::integer IS NOT NULL AND user_id=${userId}::integer) OR (${userId}::integer IS NULL AND user_id IS NULL AND guest_id=${guestId}::uuid))
      ON CONFLICT(event_id,result_id) DO UPDATE SET vote=EXCLUDED.vote,updated_at=now()
      RETURNING vote`;
    if (!rows.length) return json({ error: "النتيجة غير متاحة للتقييم" }, 404);
    return json({ vote });
  } catch (e) {
    console.error("Feedback failed", e instanceof Error ? e.name : "unknown");
    return json({ error: "تعذر حفظ التقييم" }, 503);
  }
}
