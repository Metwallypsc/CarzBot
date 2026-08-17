"use server";

import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { carMakes } from "@/db/schema";
import { requireStaff } from "@/lib/auth-guard";
import type { ActionState } from "@/components/admin/entity-crud";

const schema = z.object({
  nameAr: z.string().min(1, "الاسم بالعربي مطلوب"),
  nameEn: z.string().optional(),
  slug: z
    .string()
    .min(1, "الـ slug مطلوب")
    .regex(/^[a-z0-9-]+$/, "الـ slug يجب أن يحتوي على حروف إنجليزية صغيرة وأرقام وشرطات فقط"),
});

export async function createCarMakeAction(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  await requireStaff();
  const parsed = schema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  await db.insert(carMakes).values({
    nameAr: parsed.data.nameAr,
    nameEn: parsed.data.nameEn || null,
    slug: parsed.data.slug,
  });
  revalidatePath("/admin/car-makes");
}

export async function updateCarMakeAction(
  id: number,
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  await requireStaff();
  const parsed = schema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  await db
    .update(carMakes)
    .set({
      nameAr: parsed.data.nameAr,
      nameEn: parsed.data.nameEn || null,
      slug: parsed.data.slug,
    })
    .where(eq(carMakes.id, id));
  revalidatePath("/admin/car-makes");
}

export async function deleteCarMakeAction(id: number): Promise<ActionState> {
  await requireStaff();
  await db.delete(carMakes).where(eq(carMakes.id, id));
  revalidatePath("/admin/car-makes");
  return undefined;
}
