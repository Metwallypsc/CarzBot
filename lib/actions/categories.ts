"use server";

import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { partCategories } from "@/db/schema";
import { requireStaff } from "@/lib/auth-guard";
import type { ActionState } from "@/components/admin/entity-crud";

const schema = z.object({
  nameAr: z.string().min(1, "الاسم بالعربي مطلوب"),
  nameEn: z.string().optional(),
  slug: z
    .string()
    .min(1, "الـ slug مطلوب")
    .regex(/^[a-z0-9-]+$/, "الـ slug يجب أن يحتوي على حروف إنجليزية صغيرة وأرقام وشرطات فقط"),
  parentId: z.string().optional(),
});

function parseForm(formData: FormData) {
  return schema.safeParse(Object.fromEntries(formData));
}

export async function createCategoryAction(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  await requireStaff();
  const parsed = parseForm(formData);
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const { nameAr, nameEn, slug, parentId } = parsed.data;
  await db.insert(partCategories).values({
    nameAr,
    nameEn: nameEn || null,
    slug,
    parentId: parentId ? Number(parentId) : null,
  });
  revalidatePath("/admin/categories");
}

export async function updateCategoryAction(
  id: number,
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  await requireStaff();
  const parsed = parseForm(formData);
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const { nameAr, nameEn, slug, parentId } = parsed.data;
  await db
    .update(partCategories)
    .set({
      nameAr,
      nameEn: nameEn || null,
      slug,
      parentId: parentId ? Number(parentId) : null,
    })
    .where(eq(partCategories.id, id));
  revalidatePath("/admin/categories");
}

export async function deleteCategoryAction(id: number): Promise<ActionState> {
  await requireStaff();
  await db.delete(partCategories).where(eq(partCategories.id, id));
  revalidatePath("/admin/categories");
  return undefined;
}
