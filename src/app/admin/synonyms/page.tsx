import {requireStaff} from "@/lib/auth-guard";
import { checkEditor } from "@/lib/admin-modules";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { partSynonyms, parts } from "@/db/schema";
import { EntityCrud, type ColumnConfig, type FieldConfig } from "@/components/admin/entity-crud";
import {
  createSynonymAction,
  updateSynonymAction,
  deleteSynonymAction,
} from "@/lib/actions/synonyms";

type SynonymRow = {
  id: number;
  canonicalTerm: string;
  variantTerm: string;
  canonicalPartId: number | null;
  linkedPartName: string | null;
};

export default async function SynonymsPage() {
  await requireStaff();
  await checkEditor('/admin/synonyms');
  const allParts = await db.select({ id: parts.id, nameAr: parts.nameAr }).from(parts);
  const rows = await db
    .select({
      id: partSynonyms.id,
      canonicalTerm: partSynonyms.canonicalTerm,
      variantTerm: partSynonyms.variantTerm,
      canonicalPartId: partSynonyms.canonicalPartId,
      linkedPartName: parts.nameAr,
    })
    .from(partSynonyms)
    .leftJoin(parts, eq(partSynonyms.canonicalPartId, parts.id));

  const fields: FieldConfig[] = [
    { name: "canonicalTerm", label: "الاسم القياسي (الرسمي)", type: "text", required: true },
    { name: "variantTerm", label: "الاسم البديل / العامي", type: "text", required: true },
    {
      name: "canonicalPartId",
      label: "ربط بقطعة (اختياري)",
      type: "select",
      options: allParts.map((p) => ({ value: String(p.id), label: p.nameAr })),
    },
  ];

  const columns: ColumnConfig<SynonymRow>[] = [
    { key: "canonicalTerm", label: "الاسم القياسي" },
    { key: "variantTerm", label: "الاسم البديل" },
    { key: "linkedPartName", label: "القطعة المرتبطة" },
  ];

  return (
    <EntityCrud<SynonymRow>
      title="مرادفات البحث (الأسماء العامية)"
      rows={rows}
      columns={columns}
      fields={fields}
      createAction={createSynonymAction}
      updateAction={updateSynonymAction}
      deleteAction={deleteSynonymAction}
    />
  );
}
