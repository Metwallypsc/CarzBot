import * as fs from "node:fs";
import { eq, and, isNull } from "drizzle-orm";
import XLSX from "xlsx";
import { db } from "../index";
import { partCategories, parts, partAlternatives } from "../schema";

const SOURCE_PATH = process.argv[2];
if (!SOURCE_PATH) {
  throw new Error("Usage: tsx import-vgv-alternatives.ts <path-to-xlsx>");
}

// Bidi control marks (LRM/RLM) that Excel embeds around numbers in mixed
// Arabic/Latin cells — invisible but break plain-text matching if left in.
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

const CONFIDENCE_MAP: Record<string, (typeof partAlternatives.$inferInsert)["confidence"]> = {
  "مؤكد ومُجرّب": "confirmed",
  "مؤكد": "confirmed",
  "شبه مستقر": "semi_stable",
  "محل جدل": "disputed",
  "مبدئي": "preliminary",
  "توصية": "recommendation",
  "قيد البحث": "under_research",
};

// Status labels carry a base label plus free-form qualifiers in "(...)" or
// after "/" — e.g. "شبه مستقر (أمجراند)" or "مبدئي/قيد التوسّع". Only the
// base label is meaningful for the confidence enum; anything not recognized
// (e.g. "ملاحظة فنية", "إجراء صيانة") means the row is a note, not an
// alternative-part claim, and null correctly signals "skip alternatives."
function mapConfidence(statusRaw: string) {
  const base = statusRaw.split(/[\/(]/)[0].trim();
  return CONFIDENCE_MAP[base] ?? null;
}

const PLACEHOLDER_RE = /^—?\s*\(?(لم يُحسم|لم يحسم|غير محدد|مطروحة ولم تُحسم)/;

function splitAlternativeNames(raw: string): string[] {
  const text = clean(raw);
  if (!text || text === "—" || text === "-" || PLACEHOLDER_RE.test(text)) return [];

  const pieces = text
    .split(/—|\/|،| أو /)
    .map((s) => s.replace(/\([^)]*\)/g, "").trim())
    .map((s) => s.replace(/^(و)?بدائل:\s*/, "").trim())
    .filter((s) => s.length > 0 && !PLACEHOLDER_RE.test(s));

  return [...new Set(pieces)];
}

function extractOriginalOem(specRaw: string): string | null {
  const text = clean(specRaw);
  const match = text.match(/VGV\s*(\d[\d-]*)/);
  return match ? match[1] : null;
}

const categoryCache = new Map<string, number>();
async function findOrCreateCategory(nameAr: string): Promise<number> {
  const cached = categoryCache.get(nameAr);
  if (cached) return cached;

  const [existing] = await db
    .select({ id: partCategories.id })
    .from(partCategories)
    .where(eq(partCategories.nameAr, nameAr))
    .limit(1);
  if (existing) {
    categoryCache.set(nameAr, existing.id);
    return existing.id;
  }

  const [created] = await db
    .insert(partCategories)
    .values({ nameAr, slug: slugify(nameAr, "category") })
    .returning({ id: partCategories.id });
  categoryCache.set(nameAr, created.id);
  return created.id;
}

const partCache = new Map<string, number>();
async function findOrCreatePart(
  nameAr: string,
  categoryId: number,
  opts: { oemNumber?: string | null; description?: string | null; status: "active" | "draft" } = {
    status: "draft",
  }
): Promise<number> {
  const cacheKey = `${categoryId}:${nameAr}`;
  const cached = partCache.get(cacheKey);
  if (cached) return cached;

  const [existing] = await db
    .select({ id: parts.id })
    .from(parts)
    .where(and(eq(parts.nameAr, nameAr), eq(parts.categoryId, categoryId)))
    .limit(1);
  if (existing) {
    partCache.set(cacheKey, existing.id);
    return existing.id;
  }

  const [created] = await db
    .insert(parts)
    .values({
      nameAr,
      categoryId,
      oemNumber: opts.oemNumber ?? null,
      description: opts.description ?? null,
      status: opts.status,
      slug: slugify(nameAr, "part"),
    })
    .returning({ id: parts.id });
  partCache.set(cacheKey, created.id);
  return created.id;
}

async function main() {
  const buf = fs.readFileSync(SOURCE_PATH);
  const wb = XLSX.read(buf, { type: "buffer" });
  const sheet = wb.Sheets[wb.SheetNames[0]];
  const rows: unknown[][] = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: null });

  let originalPartsCreated = 0;
  let altPartsCreated = 0;
  let alternativesLinked = 0;
  let notesOnlyRows = 0;
  const skippedForReview: string[] = [];

  // Data starts at row index 5 (0-4 are title/source/warning/blank/header rows).
  for (let i = 5; i < rows.length; i++) {
    const row = rows[i];
    if (!row || !row[2]) continue;

    const systemRaw = clean(row[1]);
    const partNameRaw = clean(row[2]);
    const altTextRaw = clean(row[3]);
    const specRaw = clean(row[4]);
    const notesRaw = clean(row[5]);
    const statusRaw = clean(row[6]);
    const evidenceRaw = clean(row[7]);

    const categoryId = await findOrCreateCategory(systemRaw || "غير مصنف");
    const originalOem = extractOriginalOem(specRaw);
    const confidence = mapConfidence(statusRaw);

    // Column C is a single part name in all but one source row, which lists
    // several under a shared "قيد البحث" placeholder category.
    const originalNames = partNameRaw.includes("/")
      ? partNameRaw.split("/").map((s) => s.trim()).filter(Boolean)
      : [partNameRaw];

    for (const originalName of originalNames) {
      const beforeSize = partCache.size;
      const originalPartId = await findOrCreatePart(originalName, categoryId, {
        oemNumber: originalNames.length === 1 ? originalOem : null,
        status: "active",
      });
      if (partCache.size > beforeSize) originalPartsCreated++;

      const altNames = confidence ? splitAlternativeNames(altTextRaw) : [];

      if (altNames.length === 0) {
        // No structured alternative claim on this row — preserve the raw
        // text as context on the original part rather than inventing a
        // fake alternative from a maintenance note or open question.
        const note = [altTextRaw, notesRaw].filter((s) => s && s !== "—").join(" — ");
        if (note) {
          await db
            .update(parts)
            .set({ description: note })
            .where(and(eq(parts.id, originalPartId), isNull(parts.description)));
        }
        notesOnlyRows++;
        skippedForReview.push(`#${row[0]} ${originalName}: "${altTextRaw}" (status: ${statusRaw})`);
        continue;
      }

      const relationshipType = confidence === "recommendation" ? "cross_reference" : "equivalent";

      for (const altName of altNames) {
        const beforeAltSize = partCache.size;
        const altPartId = await findOrCreatePart(altName, categoryId, { status: "draft" });
        if (partCache.size > beforeAltSize) altPartsCreated++;

        const [existingLink] = await db
          .select({ id: partAlternatives.id })
          .from(partAlternatives)
          .where(
            and(
              eq(partAlternatives.partId, originalPartId),
              eq(partAlternatives.alternativePartId, altPartId)
            )
          )
          .limit(1);
        if (existingLink) continue;

        await db.insert(partAlternatives).values({
          partId: originalPartId,
          alternativePartId: altPartId,
          relationshipType,
          confidence,
          evidenceRefs: evidenceRaw || null,
          notes: `[من النص الأصلي: "${altTextRaw}"]${notesRaw ? " " + notesRaw : ""}`,
        });
        alternativesLinked++;
      }
    }
  }

  console.log("Import complete:");
  console.log(`  Original parts created/reused: ${originalPartsCreated}`);
  console.log(`  Alternative parts created/reused: ${altPartsCreated}`);
  console.log(`  Alternative links created: ${alternativesLinked}`);
  console.log(`  Rows with no structured alternative (notes attached instead): ${notesOnlyRows}`);
  if (skippedForReview.length > 0) {
    console.log("\nRows worth manual review (no alternative was auto-created for these):");
    for (const line of skippedForReview) console.log(`  - ${line}`);
  }
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
