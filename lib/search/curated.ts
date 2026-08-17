import "server-only";
import { sql } from "drizzle-orm";
import { db } from "@/db";
import { curatedRecommendations } from "@/db/schema";
import { stripStopwords } from "./stopwords";

const MAX_RESULTS = 5;
const MIN_QUERY_LENGTH = 3;
const TSQUERY_UNSAFE = /[&|!():*'?؟]/g;

export type CuratedMatch = {
  need: string;
  recommendation: string;
  details: string | null;
};

// ts_rank's weight array is {D, C, B, A}. Zeroing D and C restricts what
// can QUALIFY a row to the need (A) and recommendation (B) fields — the
// actual subject of each entry. The free-text details (C) still rank and
// display, but can no longer make a row match on their own.
//
// This is not theoretical: without it, "ايه احسن نوع بطارية" matched the
// paint-protection-film entry, because the generic word "نوع" appears in
// that entry's details ("نوع هيكسيس فرنسي") while "بطارية" matched nothing
// at all — so a battery question returned a nano-ceramic recommendation
// instead of falling through to the battery part in the catalog.
const SUBJECT_FIELDS_ONLY = sql`ARRAY[0,0,1,1]::float4[]`;

// Searches the hand-curated shortlist (10 confirmed recommendations with
// real names, addresses and phone numbers) — the highest-trust source,
// checked before anything else.
export async function searchCurated(rawQueryInput: string): Promise<CuratedMatch[]> {
  const significantQuery = stripStopwords(rawQueryInput.trim());
  if (significantQuery.length < MIN_QUERY_LENGTH) return [];

  const words = significantQuery
    .split(/\s+/)
    .map((w) => w.replace(TSQUERY_UNSAFE, ""))
    .filter((w) => w.length > 0);
  if (words.length === 0) return [];

  const orTsQuery = words.join(" | ");

  return db
    .select({
      need: curatedRecommendations.need,
      recommendation: curatedRecommendations.recommendation,
      details: curatedRecommendations.details,
    })
    .from(curatedRecommendations)
    .where(
      sql`ts_rank(${SUBJECT_FIELDS_ONLY}, ${curatedRecommendations.searchVector},
            to_tsquery('simple', normalize_arabic(${orTsQuery})), 1) > 0`
    )
    .orderBy(
      sql`ts_rank(${SUBJECT_FIELDS_ONLY}, ${curatedRecommendations.searchVector},
            to_tsquery('simple', normalize_arabic(${orTsQuery})), 1) DESC`
    )
    .limit(MAX_RESULTS);
}
