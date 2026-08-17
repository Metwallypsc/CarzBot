import { eq } from "drizzle-orm";
import { db } from "@/db";
import { carModels, carMakes } from "@/db/schema";
import { EntityCrud, type ColumnConfig, type FieldConfig } from "@/components/admin/entity-crud";
import {
  createCarModelAction,
  updateCarModelAction,
  deleteCarModelAction,
} from "@/lib/actions/car-models";

type CarModelRow = {
  id: number;
  makeId: number;
  nameAr: string;
  nameEn: string | null;
  slug: string;
  bodyType: string | null;
  engine: string | null;
  availability: "available" | "unavailable" | "upcoming" | null;
  notes: string | null;
  evidenceRefs: string | null;
  makeName: string;
};

const AVAILABILITY_LABELS: Record<string, string> = {
  available: "متوفر",
  unavailable: "غير متوفر",
  upcoming: "قادم",
};

export default async function CarModelsPage() {
  const makes = await db.select().from(carMakes);
  const models = await db
    .select({
      id: carModels.id,
      makeId: carModels.makeId,
      nameAr: carModels.nameAr,
      nameEn: carModels.nameEn,
      slug: carModels.slug,
      bodyType: carModels.bodyType,
      engine: carModels.engine,
      availability: carModels.availability,
      notes: carModels.notes,
      evidenceRefs: carModels.evidenceRefs,
      makeName: carMakes.nameAr,
    })
    .from(carModels)
    .innerJoin(carMakes, eq(carModels.makeId, carMakes.id));

  const fields: FieldConfig[] = [
    {
      name: "makeId",
      label: "الماركة",
      type: "select",
      required: true,
      options: makes.map((m) => ({ value: String(m.id), label: m.nameAr })),
    },
    { name: "nameAr", label: "الاسم بالعربي", type: "text", required: true },
    { name: "nameEn", label: "الاسم بالإنجليزي", type: "text" },
    { name: "slug", label: "Slug", type: "text", required: true },
    { name: "bodyType", label: "النوع", type: "text" },
    { name: "engine", label: "المحرك", type: "text" },
    {
      name: "availability",
      label: "الحالة في مصر",
      type: "select",
      options: [
        { value: "available", label: "متوفر" },
        { value: "unavailable", label: "غير متوفر" },
        { value: "upcoming", label: "قادم" },
      ],
    },
    { name: "notes", label: "ملاحظات", type: "textarea" },
    { name: "evidenceRefs", label: "شواهد", type: "text" },
  ];

  const columns: ColumnConfig<CarModelRow>[] = [
    { key: "makeName", label: "الماركة" },
    { key: "nameAr", label: "الاسم بالعربي" },
    { key: "bodyType", label: "النوع" },
    { key: "engine", label: "المحرك" },
    { key: "availability", label: "الحالة في مصر", valueLabels: AVAILABILITY_LABELS },
  ];

  return (
    <EntityCrud<CarModelRow>
      title="موديلات السيارات"
      rows={models}
      columns={columns}
      fields={fields}
      createAction={createCarModelAction}
      updateAction={updateCarModelAction}
      deleteAction={deleteCarModelAction}
    />
  );
}
