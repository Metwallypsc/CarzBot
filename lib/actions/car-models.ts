"use server";

import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { carModels } from "@/db/schema";
import { requireStaff } from "@/lib/auth-guard";
import type { ActionState } from "@/components/admin/entity-crud";

const schema = z.object({
  makeId: z.string().min(1, "الماركة مطلوبة"),
  nameAr: z.string().min(1, "الاسم بالعربي مطلوب"),
  nameEn: z.string().optional(),
  slug: z
    .string()
    .min(1, "الـ slug مطلوب")
    .regex(/^[a-z0-9-]+$/, "الـ slug يجب أن يحتوي على حروف إنجليزية صغيرة وأرقام وشرطات فقط"),
  bodyType: z.string().optional(),
  engine: z.string().optional(),
  availability: z.enum(["available", "unavailable", "upcoming"]).optional(),
  notes: z.string().optional(),
  evidenceRefs: z.string().optional(),
});

function parseForm(formData: FormData) {
  return schema.safeParse(Object.fromEntries(formData));
}

export async function createCarModelAction(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  await requireStaff();
  const parsed = parseForm(formData);
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const d = parsed.data;
  await db.insert(carModels).values({
    makeId: Number(d.makeId),
    nameAr: d.nameAr,
    nameEn: d.nameEn || null,
    slug: d.slug,
    bodyType: d.bodyType || null,
    engine: d.engine || null,
    availability: d.availability || null,
    notes: d.notes || null,
    evidenceRefs: d.evidenceRefs || null,
  });
  revalidatePath("/admin/car-models");
}

export async function updateCarModelAction(
  id: number,
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  await requireStaff();
  const parsed = parseForm(formData);
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const d = parsed.data;
  await db
    .update(carModels)
    .set({
      makeId: Number(d.makeId),
      nameAr: d.nameAr,
      nameEn: d.nameEn || null,
      slug: d.slug,
      bodyType: d.bodyType || null,
      engine: d.engine || null,
      availability: d.availability || null,
      notes: d.notes || null,
      evidenceRefs: d.evidenceRefs || null,
    })
    .where(eq(carModels.id, id));
  revalidatePath("/admin/car-models");
}

export async function deleteCarModelAction(id: number): Promise<ActionState> {
  await requireStaff();
  await db.delete(carModels).where(eq(carModels.id, id));
  revalidatePath("/admin/car-models");
  return undefined;
}
