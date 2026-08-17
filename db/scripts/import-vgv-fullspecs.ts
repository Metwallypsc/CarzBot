import * as fs from "node:fs";
import { eq, and } from "drizzle-orm";
import XLSX from "xlsx";
import { db } from "../index";
import { carMakes, carModels, carModelSpecs } from "../schema";

const SOURCE_PATH = process.argv[2];
if (!SOURCE_PATH) {
  throw new Error("Usage: tsx import-vgv-fullspecs.ts <path-to-xlsx>");
}

const BIDI_MARKS = /[‎‏]/g;
function clean(s: unknown): string {
  return typeof s === "string" ? s.replace(BIDI_MARKS, "").trim() : "";
}

function slugify(name: string, fallbackPrefix: string): string {
  const base = name
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/(^-|-$)/g, "");
  return `${base || fallbackPrefix}-${Math.random().toString(36).slice(2, 7)}`;
}

async function findOrCreateModel(makeId: number, nameAr: string): Promise<number> {
  const [existing] = await db
    .select({ id: carModels.id })
    .from(carModels)
    .where(and(eq(carModels.makeId, makeId), eq(carModels.nameAr, nameAr)))
    .limit(1);
  if (existing) return existing.id;

  const [created] = await db
    .insert(carModels)
    .values({ makeId, nameAr, slug: slugify(nameAr, "model") })
    .returning({ id: carModels.id });
  console.log(`  Created new model: ${nameAr}`);
  return created.id;
}

async function main() {
  const buf = fs.readFileSync(SOURCE_PATH);
  const wb = XLSX.read(buf, { type: "buffer" });
  const sheet = wb.Sheets[wb.SheetNames[0]];
  const rows: unknown[][] = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: null });

  const [make] = await db.select({ id: carMakes.id }).from(carMakes).where(eq(carMakes.slug, "vgv")).limit(1);
  if (!make) throw new Error('car_makes row with slug "vgv" not found — run the models import first.');

  // Header row (index 3): البند, Parameter, then one column per model.
  const headerRow = rows[3];
  const modelColumns: { colIndex: number; nameAr: string }[] = [];
  for (let col = 2; col < headerRow.length; col++) {
    const label = clean(headerRow[col]);
    if (label) modelColumns.push({ colIndex: col, nameAr: `VGV ${label}` });
  }

  const modelIdByColumn = new Map<number, number>();
  for (const { colIndex, nameAr } of modelColumns) {
    const id = await findOrCreateModel(make.id, nameAr);
    modelIdByColumn.set(colIndex, id);
  }

  let currentSection: string | null = null;
  let specsCreated = 0;
  let specsSkipped = 0;
  let sourceUrlsSet = 0;

  for (let i = 4; i < rows.length; i++) {
    const row = rows[i];
    if (!row) continue;

    const col0 = clean(row[0]);
    if (!col0) continue;

    // Source-URL rows: "ModelLabel: https://..."
    const sourceMatch = col0.match(/^(.+?):\s*(https?:\/\/\S+)$/);
    if (sourceMatch) {
      const [, label, url] = sourceMatch;
      const nameAr = `VGV ${label.trim()}`;
      const [model] = await db
        .select({ id: carModels.id })
        .from(carModels)
        .where(and(eq(carModels.makeId, make.id), eq(carModels.nameAr, nameAr)))
        .limit(1);
      if (model) {
        await db.update(carModels).set({ sourceUrl: url }).where(eq(carModels.id, model.id));
        sourceUrlsSet++;
      }
      continue;
    }
    if (col0 === "المصادر:") continue;

    const hasAnyValue = modelColumns.some(({ colIndex }) => clean(row[colIndex]));
    if (!hasAnyValue) {
      // Section header row (e.g. "البيانات الأساسية / Basic").
      currentSection = col0;
      continue;
    }

    const specKeyAr = col0;
    const specKeyEn = clean(row[1]) || null;

    for (const { colIndex } of modelColumns) {
      const value = clean(row[colIndex]);
      if (!value || value === "—") {
        specsSkipped++;
        continue;
      }

      const modelId = modelIdByColumn.get(colIndex)!;
      const [existing] = await db
        .select({ id: carModelSpecs.id })
        .from(carModelSpecs)
        .where(
          and(
            eq(carModelSpecs.modelId, modelId),
            eq(carModelSpecs.specKey, specKeyAr),
            eq(carModelSpecs.source, "official_vgvksa")
          )
        )
        .limit(1);
      if (existing) {
        specsSkipped++;
        continue;
      }

      await db.insert(carModelSpecs).values({
        modelId,
        section: currentSection,
        specKey: specKeyAr,
        specKeyEn,
        specValue: value,
        source: "official_vgvksa",
      });
      specsCreated++;
    }
  }

  console.log("Import complete:");
  console.log(`  Models referenced: ${modelColumns.map((m) => m.nameAr).join(", ")}`);
  console.log(`  Spec rows created: ${specsCreated}`);
  console.log(`  Spec cells skipped (empty/—/duplicate): ${specsSkipped}`);
  console.log(`  Source URLs set: ${sourceUrlsSet}`);
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
