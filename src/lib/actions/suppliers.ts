"use server";

import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { suppliers } from "@/db/schema";
import { requireStaff } from "@/lib/auth-guard";
import type { ActionState } from "@/components/admin/entity-crud";

const schema = z.object({
  name: z.string().min(1, "الاسم مطلوب"),
  phone: z.string().optional(),
  whatsapp: z.string().optional(),
  address: z.string().optional(),
  area: z.string().optional(),
  notes: z.string().optional(),
});

function parseForm(formData: FormData) {
  return schema.safeParse(Object.fromEntries(formData));
}

export async function createSupplierAction(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  await requireStaff();
  const parsed = parseForm(formData);
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const { name, phone, whatsapp, address, area, notes } = parsed.data;
  await db.insert(suppliers).values({
    name,
    phone: phone || null,
    whatsapp: whatsapp || null,
    address: address || null,
    area: area || null,
    notes: notes || null,
  });
  revalidatePath("/admin/suppliers");
}

export async function updateSupplierAction(
  id: number,
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  await requireStaff();
  const parsed = parseForm(formData);
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const { name, phone, whatsapp, address, area, notes } = parsed.data;
  await db
    .update(suppliers)
    .set({
      name,
      phone: phone || null,
      whatsapp: whatsapp || null,
      address: address || null,
      area: area || null,
      notes: notes || null,
    })
    .where(eq(suppliers.id, id));
  revalidatePath("/admin/suppliers");
}

export async function deleteSupplierAction(id: number): Promise<ActionState> {
  await requireStaff();
  await db.delete(suppliers).where(eq(suppliers.id, id));
  revalidatePath("/admin/suppliers");
  return undefined;
}
