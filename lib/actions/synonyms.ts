"use server";

import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { partSynonyms } from "@/db/schema";
import { requireStaff } from "@/lib/auth-guard";
import type { ActionState } from "@/components/admin/entity-crud";

const schema = z.object({
  canonicalTerm: z.string().min(1, "الاسم القياسي مطلوب"),
  variantTerm: z.string().min(1, "الاسم البديل مطلوب"),
  canonicalPartId: z.string().optional(),
});

function parseForm(formData: FormData) {
  return schema.safeParse(Object.fromEntries(formData));
}

export async function createSynonymAction(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  await requireStaff();
  const parsed = parseForm(formData);
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const { canonicalTerm, variantTerm, canonicalPartId } = parsed.data;
  await db.insert(partSynonyms).values({
    canonicalTerm,
    variantTerm,
    canonicalPartId: canonicalPartId ? Number(canonicalPartId) : null,
  });
  revalidatePath("/admin/synonyms");
}

export async function updateSynonymAction(
  id: number,
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  await requireStaff();
  const parsed = parseForm(formData);
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const { canonicalTerm, variantTerm, canonicalPartId } = parsed.data;
  await db
    .update(partSynonyms)
    .set({
      canonicalTerm,
      variantTerm,
      canonicalPartId: canonicalPartId ? Number(canonicalPartId) : null,
    })
    .where(eq(partSynonyms.id, id));
  revalidatePath("/admin/synonyms");
}

export async function deleteSynonymAction(id: number): Promise<ActionState> {
  await requireStaff();
  await db.delete(partSynonyms).where(eq(partSynonyms.id, id));
  revalidatePath("/admin/synonyms");
  return undefined;
}
