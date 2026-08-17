import * as fs from "node:fs";
import { and, eq, sql } from "drizzle-orm";
import XLSX from "xlsx";
import { db } from "../index";
import { parts } from "../schema";

/**
 * Recovers the "رقم القطعة / مواصفة" (spec) column from the alternatives
 * workbook, which the original import discarded whenever it did not match
 * the VGV OEM-number pattern.
 *
 * That dropped real answers on the floor — e.g. the headlight row's spec
 * "H7 55W / شبورة H8-H11 35W" is the only place the FOG-light bulb code
 * appears anywhere in the data, so "والفوجات؟" had nothing to find.
 *
 * Append-only by design: it never clears or replaces an existing
 * description, and skips any part whose description already contains the
 * spec text, so re-running it is safe.
 */

const SOURCE_PATH = process.argv[2];
if (!SOURCE_PATH) {
  throw new Error("Usage: tsx backfill-part-specs-from-xlsx.ts <path-to-xlsx>");
}

const BIDI_MARKS = /[‎‏]/g;
function clean(s: unknown): string {
  return typeof s === "string" ? s.replace(BIDI_MARKS, "").trim() : "";
}

async function main() {
  const buf = fs.readFileSync(SOURCE_PATH);
  const wb = XLSX.read(buf, { type: "buffer" });
  const sheet = wb.Sheets[wb.SheetNames[0]];
  const rows: unknown[][] = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: null });

  let updated = 0;
  let alreadyHad = 0;
  let noSpec = 0;
  let notFound = 0;

  // Data starts at row index 5 (0-4 are title/source/warning/blank/header).
  for (let i = 5; i < rows.length; i++) {
    const row = rows[i];
    if (!row || !row[2]) continue;

    const partNameRaw = clean(row[2]);
    const specRaw = clean(row[4]);

    if (!specRaw || specRaw === "—") {
      noSpec++;
      continue;
    }

    // Column C holds a single part name except for one row that lists
    // several under a shared placeholder category — same split the
    // original import used, so names line up with what was created.
    const names = partNameRaw.includes("/")
      ? partNameRaw.split("/").map((s) => s.trim()).filter(Boolean)
      : [partNameRaw];

    for (const name of names) {
      const [existing] = await db
        .select({ id: parts.id, description: parts.description })
        .from(parts)
        .where(eq(parts.nameAr, name))
        .limit(1);

      if (!existing) {
        notFound++;
        continue;
      }

      const current = existing.description ?? "";
      if (current.includes(specRaw)) {
        alreadyHad++;
        continue;
      }

      const merged = current ? `${current} — ${specRaw}` : specRaw;
      await db
        .update(parts)
        .set({ description: merged })
        .where(and(eq(parts.id, existing.id), sql`true`));
      updated++;
      console.log(`  + ${name}: ${specRaw.slice(0, 80)}`);
    }
  }

  console.log(
    `\nBackfill complete: ${updated} updated, ${alreadyHad} already had it, ` +
      `${noSpec} rows had no spec, ${notFound} part names not found.`
  );
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
