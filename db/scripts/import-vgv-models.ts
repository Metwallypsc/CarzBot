import * as fs from "node:fs";
import { eq, and } from "drizzle-orm";
import XLSX from "xlsx";
import { db } from "../index";
import { carMakes, carModels, carModelSpecs } from "../schema";

const SOURCE_PATH = process.argv[2];
if (!SOURCE_PATH) {
  throw new Error("Usage: tsx import-vgv-models.ts <path-to-xlsx>");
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

function mapAvailability(raw: string): (typeof carModels.$inferInsert)["availability"] {
  if (raw.includes("غير متوفر")) return "unavailable";
  if (raw.includes("مُرتقب") || raw.includes("مرتقب") || raw.includes("قادم")) return "upcoming";
  if (raw.includes("متوفر")) return "available";
  return null;
}

async function findOrCreateMake(nameAr: string, slug: string): Promise<number> {
  const [bySlug] = await db.select({ id: carMakes.id }).from(carMakes).where(eq(carMakes.slug, slug)).limit(1);
  if (bySlug) return bySlug.id;

  const [created] = await db.insert(carMakes).values({ nameAr, slug }).returning({ id: carMakes.id });
  return created.id;
}

async function findOrCreateModel(
  makeId: number,
  nameAr: string,
  data: {
    bodyType: string | null;
    engine: string | null;
    availability: (typeof carModels.$inferInsert)["availability"];
    notes: string | null;
    evidenceRefs: string | null;
  }
): Promise<number> {
  const [existing] = await db
    .select({ id: carModels.id })
    .from(carModels)
    .where(and(eq(carModels.makeId, makeId), eq(carModels.nameAr, nameAr)))
    .limit(1);
  if (existing) return existing.id;

  const [created] = await db
    .insert(carModels)
    .values({
      makeId,
      nameAr,
      slug: slugify(nameAr, "model"),
      bodyType: data.bodyType,
      engine: data.engine,
      availability: data.availability,
      notes: data.notes,
      evidenceRefs: data.evidenceRefs,
    })
    .returning({ id: carModels.id });
  return created.id;
}

async function main() {
  const buf = fs.readFileSync(SOURCE_PATH);
  const wb = XLSX.read(buf, { type: "buffer" });

  const makeId = await findOrCreateMake("VGV", "vgv");

  const modelsSheet = wb.Sheets[wb.SheetNames[0]];
  const modelRows: unknown[][] = XLSX.utils.sheet_to_json(modelsSheet, { header: 1, defval: null });

  const modelIdByName = new Map<string, number>();
  let modelsCreated = 0;

  // Data starts at row index 4 (0-3 are title/source/blank/header rows).
  for (let i = 4; i < modelRows.length; i++) {
    const row = modelRows[i];
    if (!row || !row[1]) continue;

    const nameAr = clean(row[1]);
    const bodyType = clean(row[2]) || null;
    const engine = clean(row[3]);
    const availabilityRaw = clean(row[4]);
    const notes = clean(row[5]) || null;
    const evidenceRefs = clean(row[6]) || null;

    const before = modelIdByName.size;
    const modelId = await findOrCreateModel(makeId, nameAr, {
      bodyType,
      engine: engine === "—" ? null : engine || null,
      availability: mapAvailability(availabilityRaw),
      notes,
      evidenceRefs,
    });
    modelIdByName.set(nameAr, modelId);
    if (modelIdByName.size > before) modelsCreated++;
  }

  let specsCreated = 0;
  let specsSkipped = 0;

  if (wb.SheetNames.length > 1) {
    const specSheetName = wb.SheetNames[1];
    // The spec sheet is scoped to one specific model, named in its title
    // (e.g. "مواصفات U70 Pro") — match it against the models we just
    // imported/found. Must compare the FULL suffix after "مواصفات ", not a
    // substring check: "U70" is a substring of "U70 Pro", so a naive
    // `.includes()` matches the wrong (shorter-named) model first.
    const specTarget = specSheetName.replace(/^مواصفات\s*/, "").trim();
    const targetModelName = [...modelIdByName.keys()].find(
      (name) => name.replace("VGV ", "").trim() === specTarget
    );

    if (targetModelName) {
      const targetModelId = modelIdByName.get(targetModelName)!;
      const specSheet = wb.Sheets[specSheetName];
      const specRows: unknown[][] = XLSX.utils.sheet_to_json(specSheet, { header: 1, defval: null });

      for (let i = 4; i < specRows.length; i++) {
        const row = specRows[i];
        if (!row || !row[0] || !row[1]) continue;

        const specKey = clean(row[0]);
        const specValue = clean(row[1]);
        const evidenceRefs = clean(row[2]) || null;

        const [existing] = await db
          .select({ id: carModelSpecs.id })
          .from(carModelSpecs)
          .where(and(eq(carModelSpecs.modelId, targetModelId), eq(carModelSpecs.specKey, specKey)))
          .limit(1);
        if (existing) {
          specsSkipped++;
          continue;
        }

        await db.insert(carModelSpecs).values({
          modelId: targetModelId,
          specKey,
          specValue,
          evidenceRefs,
        });
        specsCreated++;
      }
    } else {
      console.log(`Warning: could not match spec sheet "${specSheetName}" to an imported model.`);
    }
  }

  console.log("Import complete:");
  console.log(`  Models created/reused: ${modelsCreated} (of ${modelIdByName.size} total referenced)`);
  console.log(`  Spec rows created: ${specsCreated}, already existed: ${specsSkipped}`);
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
