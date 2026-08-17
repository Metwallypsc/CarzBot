import "server-only";
import { eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { carModels, carModelSpecs } from "@/db/schema";

const MAX_RESULTS = 5;
// Calibrated against real data: "الشركة الأم" vs an unrelated query about
// "الشرقية" (Sharqia) scored 0.4 purely from the shared "ال"+2-letter
// prefix trigrams Arabic words collide on constantly — a false positive
// that leaked a company-info spec into an answer for a mechanic-location
// question. A genuine match ("مقاس الإطارات" vs a tire-size question)
// scored 0.625. 0.5 sits safely between the two with margin on both sides.
const WORD_SIMILARITY_THRESHOLD = 0.5;

export type SpecMatch = {
  modelName: string;
  section: string | null;
  specKey: string;
  specValue: string;
  source: string | null;
};

// Model-spec queries are usually a full sentence containing a short spec
// label ("مقاس الإطارات") and/or a model name ("U70 Pro") as substrings,
// not the other way round — so matching uses word_similarity() (pg_trgm's
// "does this short string appear as a good match somewhere in the longer
// text" measure) plus a direct containment check, rather than plain
// similarity() which penalizes the length mismatch.
export async function searchModelSpecs(rawQueryInput: string): Promise<SpecMatch[]> {
  const rawQuery = rawQueryInput.trim();
  if (!rawQuery) return [];

  const rows = await db
    .select({
      modelName: carModels.nameAr,
      section: carModelSpecs.section,
      specKey: carModelSpecs.specKey,
      specValue: carModelSpecs.specValue,
      source: carModelSpecs.source,
    })
    .from(carModelSpecs)
    .innerJoin(carModels, eq(carModelSpecs.modelId, carModels.id))
    .where(
      sql`word_similarity(${carModelSpecs.specKey}, ${rawQuery}) > ${WORD_SIMILARITY_THRESHOLD}
        OR ${rawQuery} ILIKE '%' || ${carModelSpecs.specKey} || '%'
        OR ${rawQuery} ILIKE '%' || replace(${carModels.nameAr}, 'VGV ', '') || '%'
        OR ${rawQuery} ILIKE '%' || ${carModels.nameAr} || '%'`
    )
    .orderBy(sql`word_similarity(${carModelSpecs.specKey}, ${rawQuery}) DESC`)
    .limit(MAX_RESULTS);

  return rows;
}
