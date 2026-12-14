import {requireStaff} from "@/lib/auth-guard";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { parts, partCategories } from "@/db/schema";
import { EntityCrud, type ColumnConfig, type FieldConfig } from "@/components/admin/entity-crud";
import { createPartAction, updatePartAction, deletePartAction } from "@/lib/actions/parts";

type PartRow = {
  id: number;
  nameAr: string;
  nameEn: string | null;
  categoryId: number | null;
  oemNumber: string | null;
  description: string | null;
  status: "active" | "draft" | "archived";
  categoryName: string | null;
};

const STATUS_LABELS: Record<PartRow["status"], string> = {
  active: "منشور",
  draft: "مسودة",
  archived: "مؤرشف",
};

export default async function PartsPage() {
  await requireStaff();
  const categories = await db.select().from(partCategories);
  const rows = await db
    .select({
      id: parts.id,
      nameAr: parts.nameAr,
      nameEn: parts.nameEn,
      categoryId: parts.categoryId,
      oemNumber: parts.oemNumber,
      description: parts.description,
      status: parts.status,
      categoryName: partCategories.nameAr,
    })
    .from(parts)
    .leftJoin(partCategories, eq(parts.categoryId, partCategories.id));

  const fields: FieldConfig[] = [
    { name: "nameAr", label: "الاسم بالعربي", type: "text", required: true },
    { name: "nameEn", label: "الاسم بالإنجليزي", type: "text" },
    {
      name: "categoryId",
      label: "الفئة",
      type: "select",
      options: categories.map((c) => ({ value: String(c.id), label: c.nameAr })),
    },
    { name: "oemNumber", label: "رقم القطعة الأصلي (OEM)", type: "text" },
    { name: "description", label: "الوصف", type: "textarea" },
    {
      name: "status",
      label: "الحالة",
      type: "select",
      required: true,
      options: [
        { value: "active", label: "منشور" },
        { value: "draft", label: "مسودة" },
        { value: "archived", label: "مؤرشف" },
      ],
    },
  ];

  const columns: ColumnConfig<PartRow>[] = [
    { key: "nameAr", label: "الاسم بالعربي" },
    { key: "categoryName", label: "الفئة" },
    { key: "oemNumber", label: "رقم OEM" },
    { key: "status", label: "الحالة", valueLabels: STATUS_LABELS },
  ];

  return (
    <EntityCrud<PartRow>
      title="قطع الغيار"
      rows={rows}
      columns={columns}
      fields={fields}
      createAction={createPartAction}
      updateAction={updatePartAction}
      deleteAction={deletePartAction}
    />
  );
}
