import {requireStaff} from "@/lib/auth-guard";
import { checkEditor } from "@/lib/admin-modules";
import { db } from "@/db";
import { partCategories } from "@/db/schema";
import { EntityCrud, type ColumnConfig, type FieldConfig } from "@/components/admin/entity-crud";
import {
  createCategoryAction,
  updateCategoryAction,
  deleteCategoryAction,
} from "@/lib/actions/categories";

type CategoryRow = {
  id: number;
  nameAr: string;
  nameEn: string | null;
  slug: string;
  parentId: number | null;
};

export default async function CategoriesPage() {
  await requireStaff();
  await checkEditor('/admin/categories');
  const categories = await db.select().from(partCategories);

  const fields: FieldConfig[] = [
    { name: "nameAr", label: "الاسم بالعربي", type: "text", required: true },
    { name: "nameEn", label: "الاسم بالإنجليزي", type: "text" },
    { name: "slug", label: "Slug", type: "text", required: true },
    {
      name: "parentId",
      label: "الفئة الأب (اختياري)",
      type: "select",
      options: categories.map((c) => ({ value: String(c.id), label: c.nameAr })),
    },
  ];

  const columns: ColumnConfig<CategoryRow>[] = [
    { key: "nameAr", label: "الاسم بالعربي" },
    { key: "nameEn", label: "الاسم بالإنجليزي" },
    { key: "slug", label: "Slug" },
  ];

  return (
    <EntityCrud<CategoryRow>
      title="فئات قطع الغيار"
      rows={categories}
      columns={columns}
      fields={fields}
      createAction={createCategoryAction}
      updateAction={updateCategoryAction}
      deleteAction={deleteCategoryAction}
    />
  );
}
