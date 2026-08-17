import { randomUUID } from "crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { chatQueries } from "@/db/schema";
import { findAnswer } from "@/lib/chatbot/search";

// This route now makes an external call (Groq re-ranker) on the
// knowledge-base path, so it needs more headroom than the default. The
// re-ranker's own 8s timeout keeps the worst case well inside this.
export const maxDuration = 30;

const bodySchema = z.object({
  message: z.string().trim().min(1).max(500),
});

// Anonymous, cookie-based session id — used only to count distinct chatbot
// users for the admin dashboard (db/schema.ts: chatQueries), never tied to
// an admin/auth account.
const SESSION_COOKIE = "vgv_sid";

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const parsed = bodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "رسالة غير صالحة" }, { status: 400 });
  }

  const cookieStore = await cookies();
  const existingSessionId = cookieStore.get(SESSION_COOKIE)?.value;
  const sessionId = existingSessionId ?? randomUUID();

  const answer = await findAnswer(parsed.data.message);

  await db.insert(chatQueries).values({
    sessionId,
    questionText: parsed.data.message,
    answerType: answer?.type ?? null,
  });

  const response = NextResponse.json({ answer });
  if (!existingSessionId) {
    response.cookies.set(SESSION_COOKIE, sessionId, {
      httpOnly: true,
      sameSite: "lax",
      maxAge: 60 * 60 * 24 * 365,
      path: "/",
    });
  }
  return response;
}
