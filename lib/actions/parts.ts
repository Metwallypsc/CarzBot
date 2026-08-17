"use server";

import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { parts } from "@/db/schema";
import { requireStaff } from "@/lib/auth-guard";
import type { ActionState } from "@/components/admin/entity-crud";

function slugify(name: string) {
  return (
    name
      .trim()
      .toLowerCase()
      .replace(/[^\p{L}\p{N}]+/gu, "-")
      .replace(/(^-|-$)/g, "") || `part-${Date.now()}`
  );
}

const schema = z.object({
  nameAr: z.string().min(1, "الاسم بالعربي مطلوب"),
  nameEn: z.string().optional(),
  categoryId: z.string().optional(),
  oemNumber: z.string().optional(),
  description: z.string().optional(),
  status: z.enum(["active", "draft", "archived"]),
});

function parseForm(formData: FormData) {
  return schema.safeParse(Object.fromEntries(formData));
}

export async function createPartAction(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  await requireStaff();
  const parsed = parseForm(formData);
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const { nameAr, nameEn, categoryId, oemNumber, description, status } = parsed.data;
  await db.insert(parts).values({
    nameAr,
    nameEn: nameEn || null,
    categoryId: categoryId ? Number(categoryId) : null,
    oemNumber: oemNumber || null,
    description: description || null,
    status,
    slug: `${slugify(nameAr)}-${Math.random().toString(36).slice(2, 7)}`,
  });
  revalidatePath("/admin/parts");
}

export async function updatePartAction(
  id: number,
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  await requireStaff();
  const parsed = parseForm(formData);
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const { nameAr, nameEn, categoryId, oemNumber, description, status } = parsed.data;
  await db
    .update(parts)
    .set({
      nameAr,
      nameEn: nameEn || null,
      categoryId: categoryId ? Number(categoryId) : null,
      oemNumber: oemNumber || null,
      description: description || null,
      status,
      updatedAt: new Date(),
    })
    .where(eq(parts.id, id));
  revalidatePath("/admin/parts");
}

export async function deletePartAction(id: number): Promise<ActionState> {
  await requireStaff();
  await db.delete(parts).where(eq(parts.id, id));
  revalidatePath("/admin/parts");
  return undefined;
}
