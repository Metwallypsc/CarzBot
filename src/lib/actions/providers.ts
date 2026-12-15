"use server";

import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { serviceProviders } from "@/db/schema";
import { requireStaff } from "@/lib/auth-guard";
import type { ActionState } from "@/components/admin/entity-crud";

function slugify(name: string) {
  return (
    name
      .trim()
      .toLowerCase()
      .replace(/[^\p{L}\p{N}]+/gu, "-")
      .replace(/(^-|-$)/g, "") || `provider-${Date.now()}`
  );
}

const schema = z.object({
  name: z.string().min(1, "الاسم مطلوب"),
  type: z.enum(["formal_center", "freelance_mechanic"]),
  phone: z.string().optional(),
  whatsapp: z.string().optional(),
  address: z.string().optional(),
  area: z.string().optional(),
  notes: z.string().optional(),
});

function parseForm(formData: FormData) {
  return schema.safeParse(Object.fromEntries(formData));
}

export async function createProviderAction(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  await requireStaff();
  const parsed = parseForm(formData);
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const { name, type, phone, whatsapp, address, area, notes } = parsed.data;
  await db.insert(serviceProviders).values({
    name,
    type,
    slug: `${slugify(name)}-${Math.random().toString(36).slice(2, 7)}`,
    phone: phone || null,
    whatsapp: whatsapp || null,
    address: address || null,
    area: area || null,
    notes: notes || null,
  });
  revalidatePath("/admin/providers");
}

export async function updateProviderAction(
  id: number,
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  await requireStaff();
  const parsed = parseForm(formData);
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const { name, type, phone, whatsapp, address, area, notes } = parsed.data;
  await db
    .update(serviceProviders)
    .set({
      name,
      type,
      phone: phone || null,
      whatsapp: whatsapp || null,
      address: address || null,
      area: area || null,
      notes: notes || null,
    })
    .where(eq(serviceProviders.id, id));
  revalidatePath("/admin/providers");
}

export async function deleteProviderAction(id: number): Promise<ActionState> {
  await requireStaff();
  await db.delete(serviceProviders).where(eq(serviceProviders.id, id));
  revalidatePath("/admin/providers");
  return undefined;
}
