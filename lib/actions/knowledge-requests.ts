"use server";

import { z } from "zod";
import { db } from "@/db";
import { knowledgeRequests } from "@/db/schema";

const schema = z.object({
  originalQuestion: z.string().trim().min(1).max(1000),
  userSuggestion: z.string().trim().min(1, "من فضلك اكتب اقتراحك قبل الإرسال").max(5000),
});

export type KnowledgeRequestState = { error?: string; success?: boolean } | undefined;

// Public, unauthenticated by design — this is how anonymous site visitors
// report a gap in the chatbot's knowledge. Nothing here writes to parts,
// suppliers, or chat_knowledge directly; a human reviews every ticket.
export async function submitKnowledgeRequestAction(
  _prev: KnowledgeRequestState,
  formData: FormData
): Promise<KnowledgeRequestState> {
  const parsed = schema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { error: parsed.error.issues[0].message };
  }

  await db.insert(knowledgeRequests).values(parsed.data);
  return { success: true };
}
