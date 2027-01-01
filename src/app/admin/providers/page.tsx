import {requireStaff} from "@/lib/auth-guard";
import { checkEditor } from "@/lib/admin-modules";
import { db } from "@/db";
import { serviceProviders } from "@/db/schema";
import { EntityCrud, type ColumnConfig, type FieldConfig } from "@/components/admin/entity-crud";
import {
  createProviderAction,
  updateProviderAction,
  deleteProviderAction,
} from "@/lib/actions/providers";

type ProviderRow = {
  id: number;
  name: string;
  type: "formal_center" | "freelance_mechanic";
  phone: string | null;
  whatsapp: string | null;
  address: string | null;
  area: string | null;
  notes: string | null;
};

const TYPE_LABELS: Record<ProviderRow["type"], string> = {
  formal_center: "مركز صيانة",
  freelance_mechanic: "ميكانيكي فردي",
};

const fields: FieldConfig[] = [
  { name: "name", label: "الاسم", type: "text", required: true },
  {
    name: "type",
    label: "النوع",
    type: "select",
    required: true,
    options: [
      { value: "formal_center", label: "مركز صيانة" },
      { value: "freelance_mechanic", label: "ميكانيكي فردي" },
    ],
  },
  { name: "phone", label: "التليفون", type: "text" },
  { name: "whatsapp", label: "واتساب", type: "text" },
  { name: "area", label: "المنطقة", type: "text" },
  { name: "address", label: "العنوان", type: "textarea" },
  { name: "notes", label: "ملاحظات / التخصصات", type: "textarea" },
];

const columns: ColumnConfig<ProviderRow>[] = [
  { key: "name", label: "الاسم" },
  { key: "type", label: "النوع", valueLabels: TYPE_LABELS },
  { key: "phone", label: "التليفون" },
  { key: "area", label: "المنطقة" },
];

export default async function ProvidersPage() {
  await requireStaff();
  await checkEditor('/admin/providers');
  const rows = await db.select().from(serviceProviders);

  return (
    <EntityCrud<ProviderRow>
      title="مراكز الصيانة والميكانيكية"
      rows={rows}
      columns={columns}
      fields={fields}
      createAction={createProviderAction}
      updateAction={updateProviderAction}
      deleteAction={deleteProviderAction}
    />
  );
}
