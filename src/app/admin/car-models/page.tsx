import {missingDirectory} from '@/lib/search/directory-schema';
import {requireStaff} from "@/lib/auth-guard";
import { eq } from "drizzle-orm";
import { db, sqlClient } from "@/db";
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
  await requireStaff();
  const [makes,sources] = await Promise.all([
    db.select().from(carMakes),
    sqlClient`SELECT s.provider, s.synced_at,
        count(DISTINCT (o.make_key,o.model_key)) FILTER (WHERE o.model_key IS NOT NULL) AS models
      FROM carzbot_catalog.vehicle_sources s LEFT JOIN carzbot_catalog.vehicle_observations o USING(provider)
      GROUP BY s.provider ORDER BY s.provider`.catch(missingDirectory)
  ]);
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
    <div className="space-y-5">
      <section className="space-y-2 rounded-xl border p-4">
        <h2 className="font-bold">مصادر الموديلات في البحث</h2>
        <p className="text-sm">الموديل ممكن يظهر في أكتر من مصدر. الأعداد بتوضح تغطية الأسماء بس، والتوافق له مراجعة منفصلة. تقدر تضيف أو تعدّل الموديلات المحلية في الجدول أدناه.</p>
        {!sources.length&&<p>لم يتم استيراد موديلات بعد.</p>}
        <ul className="flex flex-wrap gap-3">{sources.map(s=><li key={String(s.provider)} className="rounded-lg bg-slate-50 p-3 text-sm">
          <bdi>{s.provider==='mg_egypt'?'MG Egypt':s.provider==='vehiclesdb'?'VehiclesDB':s.provider==='vpic'?'NHTSA vPIC':s.provider==='mann_filter'?'MANN-FILTER':String(s.provider)}</bdi>
          <p>{String(s.models)} موديل</p>
          <p>آخر تغيير <bdi>{new Date(String(s.synced_at)).toISOString().slice(0,10)}</bdi></p>
        </li>)}</ul>
      </section>
    <EntityCrud<CarModelRow>
      title="موديلات السيارات"
      rows={models}
      columns={columns}
      fields={fields}
      createAction={createCarModelAction}
      updateAction={updateCarModelAction}
      deleteAction={deleteCarModelAction}
    />
    </div>
  );
}
