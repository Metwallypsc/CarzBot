import {requireStaff} from "@/lib/auth-guard";
import { db } from "@/db";
import { carMakes } from "@/db/schema";
import { EntityCrud, type ColumnConfig, type FieldConfig } from "@/components/admin/entity-crud";
import {
  createCarMakeAction,
  updateCarMakeAction,
  deleteCarMakeAction,
} from "@/lib/actions/car-makes";

type CarMakeRow = {
  id: number;
  nameAr: string;
  nameEn: string | null;
  slug: string;
};

const fields: FieldConfig[] = [
  { name: "nameAr", label: "الاسم بالعربي", type: "text", required: true },
  { name: "nameEn", label: "الاسم بالإنجليزي", type: "text" },
  { name: "slug", label: "Slug", type: "text", required: true },
];

const columns: ColumnConfig<CarMakeRow>[] = [
  { key: "nameAr", label: "الاسم بالعربي" },
  { key: "nameEn", label: "الاسم بالإنجليزي" },
  { key: "slug", label: "Slug" },
];

export default async function CarMakesPage() {
  await requireStaff();
  const makes = await db.select().from(carMakes);

  return (
    <EntityCrud<CarMakeRow>
      title="ماركات السيارات"
      rows={makes}
      columns={columns}
      fields={fields}
      createAction={createCarMakeAction}
      updateAction={updateCarMakeAction}
      deleteAction={deleteCarMakeAction}
    />
  );
}
