"use server";

import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { partAlternatives } from "@/db/schema";
import { requireStaff } from "@/lib/auth-guard";
import type { ActionState } from "@/components/admin/entity-crud";

const schema = z.object({
  partId: z.string().min(1, "القطعة الأصلية مطلوبة"),
  alternativePartId: z.string().min(1, "القطعة البديلة مطلوبة"),
  relationshipType: z.enum(["oem_aftermarket", "equivalent", "cross_reference"]),
  confidence: z.enum([
    "confirmed",
    "semi_stable",
    "disputed",
    "preliminary",
    "recommendation",
    "under_research",
  ]).optional(),
  evidenceRefs: z.string().optional(),
  notes: z.string().optional(),
});

function parseForm(formData: FormData) {
  return schema.safeParse(Object.fromEntries(formData));
}

export async function createAlternativeAction(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  await requireStaff();
  const parsed = parseForm(formData);
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const { partId, alternativePartId, relationshipType, confidence, evidenceRefs, notes } =
    parsed.data;
  if (partId === alternativePartId) {
    return { error: "لا يمكن ربط القطعة بنفسها" };
  }

  await db.insert(partAlternatives).values({
    partId: Number(partId),
    alternativePartId: Number(alternativePartId),
    relationshipType,
    confidence: confidence || null,
    evidenceRefs: evidenceRefs || null,
    notes: notes || null,
  });
  revalidatePath("/admin/alternatives");
}

export async function updateAlternativeAction(
  id: number,
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  await requireStaff();
  const parsed = parseForm(formData);
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const { partId, alternativePartId, relationshipType, confidence, evidenceRefs, notes } =
    parsed.data;
  if (partId === alternativePartId) {
    return { error: "لا يمكن ربط القطعة بنفسها" };
  }

  await db
    .update(partAlternatives)
    .set({
      partId: Number(partId),
      alternativePartId: Number(alternativePartId),
      relationshipType,
      confidence: confidence || null,
      evidenceRefs: evidenceRefs || null,
      notes: notes || null,
    })
    .where(eq(partAlternatives.id, id));
  revalidatePath("/admin/alternatives");
}

export async function deleteAlternativeAction(id: number): Promise<ActionState> {
  await requireStaff();
  await db.delete(partAlternatives).where(eq(partAlternatives.id, id));
  revalidatePath("/admin/alternatives");
  return undefined;
}
