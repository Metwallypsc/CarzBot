import {requireStaff} from "@/lib/auth-guard";
import { checkEditor } from "@/lib/admin-modules";
import { eq } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { db } from "@/db";
import { partAlternatives, parts } from "@/db/schema";
import { EntityCrud, type ColumnConfig, type FieldConfig } from "@/components/admin/entity-crud";
import {
  createAlternativeAction,
  updateAlternativeAction,
  deleteAlternativeAction,
} from "@/lib/actions/alternatives";

type AlternativeRow = {
  id: number;
  partId: number;
  alternativePartId: number;
  relationshipType: "oem_aftermarket" | "equivalent" | "cross_reference";
  confidence:
    | "confirmed"
    | "semi_stable"
    | "disputed"
    | "preliminary"
    | "recommendation"
    | "under_research"
    | null;
  evidenceRefs: string | null;
  notes: string | null;
  originalName: string;
  alternativeName: string;
};

const RELATIONSHIP_LABELS: Record<AlternativeRow["relationshipType"], string> = {
  oem_aftermarket: "بديل تجاري",
  equivalent: "معادل",
  cross_reference: "مرجع مطابق",
};

const CONFIDENCE_LABELS: Record<string, string> = {
  confirmed: "مؤكد ومجرّب",
  semi_stable: "شبه مستقر",
  disputed: "محل جدل",
  preliminary: "مبدئي",
  recommendation: "توصية",
  under_research: "قيد البحث",
};

export default async function AlternativesPage() {
  await requireStaff();
  await checkEditor('/admin/alternatives');
  const altParts = alias(parts, "alt_parts");

  const [allParts, rows] = await Promise.all([
    db.select({ id: parts.id, nameAr: parts.nameAr }).from(parts),
    db
      .select({
        id: partAlternatives.id,
        partId: partAlternatives.partId,
        alternativePartId: partAlternatives.alternativePartId,
        relationshipType: partAlternatives.relationshipType,
        confidence: partAlternatives.confidence,
        evidenceRefs: partAlternatives.evidenceRefs,
        notes: partAlternatives.notes,
        originalName: parts.nameAr,
        alternativeName: altParts.nameAr,
      })
      .from(partAlternatives)
      .innerJoin(parts, eq(partAlternatives.partId, parts.id))
      .innerJoin(altParts, eq(partAlternatives.alternativePartId, altParts.id)),
  ]);

  const partOptions = allParts.map((p) => ({ value: String(p.id), label: p.nameAr }));

  const fields: FieldConfig[] = [
    { name: "partId", label: "القطعة الأصلية", type: "select", required: true, options: partOptions },
    {
      name: "alternativePartId",
      label: "القطعة البديلة",
      type: "select",
      required: true,
      options: partOptions,
    },
    {
      name: "relationshipType",
      label: "نوع العلاقة",
      type: "select",
      required: true,
      options: [
        { value: "equivalent", label: "معادل" },
        { value: "oem_aftermarket", label: "بديل تجاري" },
        { value: "cross_reference", label: "مرجع مطابق" },
      ],
    },
    {
      name: "confidence",
      label: "مستوى الثقة",
      type: "select",
      options: Object.entries(CONFIDENCE_LABELS).map(([value, label]) => ({ value, label })),
    },
    { name: "evidenceRefs", label: "شواهد (أرقام رسائل)", type: "text" },
    { name: "notes", label: "ملاحظات", type: "textarea" },
  ];

  const columns: ColumnConfig<AlternativeRow>[] = [
    { key: "originalName", label: "القطعة الأصلية" },
    { key: "alternativeName", label: "القطعة البديلة" },
    { key: "relationshipType", label: "نوع العلاقة", valueLabels: RELATIONSHIP_LABELS },
    { key: "confidence", label: "مستوى الثقة", valueLabels: CONFIDENCE_LABELS },
    { key: "evidenceRefs", label: "شواهد" },
  ];

  return (
    <EntityCrud<AlternativeRow>
      title="بدائل قطع الغيار"
      rows={rows}
      columns={columns}
      fields={fields}
      createAction={createAlternativeAction}
      updateAction={updateAlternativeAction}
      deleteAction={deleteAlternativeAction}
    />
  );
}
