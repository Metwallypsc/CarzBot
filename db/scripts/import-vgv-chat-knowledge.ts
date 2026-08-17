import * as fs from "node:fs";
import XLSX from "xlsx";
import { db } from "../index";
import { chatKnowledge } from "../schema";

const SOURCE_PATH = process.argv[2];
if (!SOURCE_PATH) {
  throw new Error("Usage: tsx import-vgv-chat-knowledge.ts <path-to-xlsx>");
}

const BATCH_SIZE = 500;

function excelSerialToDate(serial: unknown): Date | null {
  if (typeof serial !== "number") return null;
  // Excel's epoch is 1899-12-30 (accounting for its leap-year bug).
  const utcMs = Math.round((serial - 25569) * 86400 * 1000);
  const date = new Date(utcMs);
  return Number.isNaN(date.getTime()) ? null : date;
}

async function main() {
  const buf = fs.readFileSync(SOURCE_PATH);
  const wb = XLSX.read(buf, { type: "buffer" });
  const sheet = wb.Sheets["الرسائل"];
  if (!sheet) throw new Error('Sheet "الرسائل" not found in workbook');

  const rows: unknown[][] = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: null });

  type Row = typeof chatKnowledge.$inferInsert;
  const toInsert: Row[] = [];
  let skippedSystem = 0;
  let skippedDeleted = 0;
  let skippedEmpty = 0;

  for (let i = 1; i < rows.length; i++) {
    const row = rows[i];
    if (!row) continue;

    const messageRef = row[0];
    const dateSerial = row[1];
    const senderType = row[7];
    const text = row[8];
    const deleted = row[15];
    const category = row[18];

    if (senderType === "نظام") {
      skippedSystem++;
      continue;
    }
    if (deleted === "نعم") {
      skippedDeleted++;
      continue;
    }
    if (!text || String(text).trim() === "") {
      skippedEmpty++;
      continue;
    }
    if (typeof messageRef !== "number") continue;

    toInsert.push({
      messageRef,
      category: typeof category === "string" ? category : null,
      messageText: String(text).trim(),
      messageDate: excelSerialToDate(dateSerial),
    });
  }

  console.log(
    `Parsed ${rows.length - 1} rows -> ${toInsert.length} usable (skipped: ${skippedSystem} system, ${skippedDeleted} deleted, ${skippedEmpty} empty)`
  );

  let inserted = 0;
  for (let i = 0; i < toInsert.length; i += BATCH_SIZE) {
    const batch = toInsert.slice(i, i + BATCH_SIZE);
    await db.insert(chatKnowledge).values(batch);
    inserted += batch.length;
    console.log(`  Inserted ${inserted}/${toInsert.length}`);
  }

  console.log("Import complete.");
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
