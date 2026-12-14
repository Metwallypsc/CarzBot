import {requireStaff} from "@/lib/auth-guard";
import { db } from "@/db";
import { suppliers } from "@/db/schema";
import { EntityCrud, type ColumnConfig, type FieldConfig } from "@/components/admin/entity-crud";
import {
  createSupplierAction,
  updateSupplierAction,
  deleteSupplierAction,
} from "@/lib/actions/suppliers";

type SupplierRow = {
  id: number;
  name: string;
  phone: string | null;
  whatsapp: string | null;
  address: string | null;
  area: string | null;
  notes: string | null;
};

const fields: FieldConfig[] = [
  { name: "name", label: "اسم المورد", type: "text", required: true },
  { name: "phone", label: "التليفون", type: "text" },
  { name: "whatsapp", label: "واتساب", type: "text" },
  { name: "area", label: "المنطقة", type: "text" },
  { name: "address", label: "العنوان", type: "textarea" },
  { name: "notes", label: "ملاحظات", type: "textarea" },
];

const columns: ColumnConfig<SupplierRow>[] = [
  { key: "name", label: "اسم المورد" },
  { key: "phone", label: "التليفون" },
  { key: "whatsapp", label: "واتساب" },
  { key: "area", label: "المنطقة" },
];

export default async function SuppliersPage() {
  await requireStaff();
  const rows = await db.select().from(suppliers);

  return (
    <EntityCrud<SupplierRow>
      title="الموردين"
      rows={rows}
      columns={columns}
      fields={fields}
      createAction={createSupplierAction}
      updateAction={updateSupplierAction}
      deleteAction={deleteSupplierAction}
    />
  );
}
