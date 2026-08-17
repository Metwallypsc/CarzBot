import * as fs from "node:fs";
import XLSX from "xlsx";
import { db } from "../index";
import { chatQa, curatedRecommendations } from "../schema";

const SOURCE_PATH = process.argv[2];
if (!SOURCE_PATH) {
  throw new Error("Usage: tsx import-vgv-chat-qa.ts <path-to-xlsx>");
}

const BATCH_SIZE = 300;

const BIDI_MARKS = /[‎‏]/g;
function clean(s: unknown): string {
  return typeof s === "string" ? s.replace(BIDI_MARKS, "").trim() : "";
}

function parseDate(value: unknown): Date | null {
  if (typeof value === "number") {
    const utcMs = Math.round((value - 25569) * 86400 * 1000);
    const d = new Date(utcMs);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  if (typeof value === "string" && value.trim()) {
    const d = new Date(value.trim());
    return Number.isNaN(d.getTime()) ? null : d;
  }
  return null;
}

// The exported answer column joins consecutive replies with this arrow.
// Kept as a readable separator rather than collapsed, so a multi-person
// discussion still reads as distinct replies.
const REPLY_SEPARATOR = /\s*⟵\s*/g;

// Media placeholders carry no answer content once the file itself is gone.
const MEDIA_PLACEHOLDER = /\S+\.(jpg|jpeg|png|opus|mp4|webp|pdf|m4a)\s*\(file attached\)/gi;

function cleanAnswer(raw: string): string {
  return raw
    .replace(MEDIA_PLACEHOLDER, "")
    .replace(REPLY_SEPARATOR, " — ")
    .replace(/\s*—\s*(—\s*)+/g, " — ")
    .replace(/^\s*—\s*|\s*—\s*$/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

type QaRow = typeof chatQa.$inferInsert;

function readQaSheet(
  wb: XLSX.WorkBook,
  sheetName: string,
  isUseful: boolean
): { rows: QaRow[]; skipped: number } {
  const sheet = wb.Sheets[sheetName];
  if (!sheet) throw new Error(`Sheet "${sheetName}" not found`);

  const raw: unknown[][] = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: null });
  const rows: QaRow[] = [];
  let skipped = 0;

  // Row 3 is the header; data starts at row 4.
  for (let i = 4; i < raw.length; i++) {
    const r = raw[i];
    if (!r) continue;

    const questionText = clean(r[2]);
    const answerText = cleanAnswer(clean(r[3]));

    // A pair with no real answer left after stripping media placeholders
    // teaches the chatbot nothing — skip rather than store an empty answer.
    if (!questionText || !answerText) {
      skipped++;
      continue;
    }

    rows.push({
      questionRef: typeof r[6] === "number" ? r[6] : null,
      category: clean(r[1]) || null,
      questionText,
      answerText,
      askedAt: parseDate(r[0]),
      isUseful,
    });
  }

  return { rows, skipped };
}

async function main() {
  const buf = fs.readFileSync(SOURCE_PATH);
  const wb = XLSX.read(buf, { type: "buffer" });
  console.log("Sheets:", wb.SheetNames.join(", "));

  const useful = readQaSheet(wb, "أسئلة وأجوبة مفيدة", true);
  const all = readQaSheet(wb, "كل الأسئلة المُجابة", false);

  // The "useful" sheet is a curated subset of the "all" sheet, so the same
  // Q&A appears in both. Dedupe on questionRef (the source message number),
  // keeping the useful-flagged copy so the ranking signal isn't lost.
  const byRef = new Map<string, QaRow>();
  for (const row of [...all.rows, ...useful.rows]) {
    const key = row.questionRef !== null ? `ref:${row.questionRef}` : `txt:${row.questionText}`;
    byRef.set(key, row);
  }
  const qaRows = [...byRef.values()];

  console.log(
    `Q&A: ${useful.rows.length} useful + ${all.rows.length} all -> ${qaRows.length} unique ` +
      `(skipped ${useful.skipped + all.skipped} with no usable answer)`
  );

  let inserted = 0;
  for (let i = 0; i < qaRows.length; i += BATCH_SIZE) {
    const batch = qaRows.slice(i, i + BATCH_SIZE);
    await db.insert(chatQa).values(batch);
    inserted += batch.length;
    console.log(`  Inserted ${inserted}/${qaRows.length} Q&A rows`);
  }

  const recSheet = wb.Sheets["أبرز الترشيحات والأماكن"];
  if (recSheet) {
    const raw: unknown[][] = XLSX.utils.sheet_to_json(recSheet, { header: 1, defval: null });
    const recRows: (typeof curatedRecommendations.$inferInsert)[] = [];

    for (let i = 4; i < raw.length; i++) {
      const r = raw[i];
      if (!r) continue;
      const need = clean(r[0]);
      const recommendation = clean(r[1]);
      if (!need || !recommendation) continue;

      recRows.push({
        need,
        recommendation,
        details: clean(r[2]) || null,
        messageRef: typeof r[3] === "number" ? r[3] : Number(clean(r[3])) || null,
      });
    }

    if (recRows.length > 0) {
      await db.insert(curatedRecommendations).values(recRows);
    }
    console.log(`Curated recommendations inserted: ${recRows.length}`);
  }

  console.log("Import complete.");
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
