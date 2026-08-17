import { NextResponse } from "next/server";
import { z } from "zod";
import { findAnswer } from "@/lib/chatbot/search";

// This route now makes an external call (Groq re-ranker) on the
// knowledge-base path, so it needs more headroom than the default. The
// re-ranker's own 8s timeout keeps the worst case well inside this.
export const maxDuration = 30;

const bodySchema = z.object({
  message: z.string().trim().min(1).max(500),
});

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const parsed = bodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "رسالة غير صالحة" }, { status: 400 });
  }

  const answer = await findAnswer(parsed.data.message);
  return NextResponse.json({ answer });
}
