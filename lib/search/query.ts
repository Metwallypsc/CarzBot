import "server-only";
import { eq, inArray, sql } from "drizzle-orm";
import { db } from "@/db";
import { parts, partCategories, partAlternatives, supplierParts, suppliers, partSynonyms, partCompatibility } from "@/db/schema";
import { normalizeArabic } from "./normalize";
import { stripStopwords } from "./stopwords";

// Trigram similarity threshold (0-1). pg_trgm's own default is 0.3; we go
// slightly looser because Arabic part names are short, so a couple of
// differing characters swings the score more than in longer English text.
const TRIGRAM_THRESHOLD = 0.25;
// plain similarity() penalizes length mismatch, so a short part name
// against a long natural-language question scores low even when the part
// name is clearly present — verified against real data: "الكاوتش" vs
// "كاوتش العربية افضل حاجة اية؟" scored 0.22 (below TRIGRAM_THRESHOLD) on
// similarity() but 0.75 on word_similarity(), which checks for a good
// match anywhere in the longer string instead of comparing the whole
// thing. Added alongside similarity() rather than replacing it, since
// short-query-vs-short-name is already well covered and tested.
const WORD_SIMILARITY_THRESHOLD = 0.5;
const MAX_RESULTS = 20;

export type SearchedPart = {
  id: number;
  slug: string;
  nameAr: string;
  nameEn: string | null;
  oemNumber: string | null;
  description: string | null;
  categoryName: string | null;
  alternatives: {
    id: number;
    slug: string;
    nameAr: string;
    relationshipType: "oem_aftermarket" | "equivalent" | "cross_reference";
    confidence: string | null;
    evidenceRefs: string | null;
    notes: string | null;
  }[];
  suppliers: {
    id: number;
    name: string;
    phone: string | null;
    whatsapp: string | null;
    price: string | null;
    currency: string;
    stockStatus: "in_stock" | "out_of_stock" | "unknown";
  }[];
};

// The synonyms table is small (curated colloquial-name mappings, not user
// content), so fetching it whole and matching in JS stays simplest here.
// Note the full-text path now normalizes DB-side via normalize_arabic()
// instead — normalizeArabic() below and that SQL function are deliberate
// twins and must be kept in sync (see db/sql/pre/0002_normalize_arabic.sql).
async function findMatchingSynonyms(normalizedQuery: string) {
  if (!normalizedQuery) return [];
  const allSynonyms = await db.select().from(partSynonyms);
  return allSynonyms.filter((s) => {
    const normalizedVariant = normalizeArabic(s.variantTerm);
    if (!normalizedVariant) return false;
    return normalizedQuery.includes(normalizedVariant) || normalizedVariant.includes(normalizedQuery);
  });
}

async function findCandidatePartIds(
  rawQuery: string,
  synonymTerms: string[],
  synonymPartIds: number[],
  modelId?: number
): Promise<number[]> {
  const orConditions = [
    sql`${parts.searchVector} @@ websearch_to_tsquery('simple', normalize_arabic(${rawQuery}))`,
    sql`similarity(${parts.nameAr}, ${rawQuery}) > ${TRIGRAM_THRESHOLD}`,
    sql`word_similarity(${parts.nameAr}, ${rawQuery}) > ${WORD_SIMILARITY_THRESHOLD}`,
    sql`nullif(upper(regexp_replace(coalesce(${parts.oemNumber}, ''), '[[:space:]-]+', '', 'g')), '') = ${rawQuery.replace(/[\s-]+/g, "").toUpperCase()}`,
    sql`strpos(lower(coalesce(${parts.oemNumber}, '')), lower(${rawQuery})) > 0`,
  ];

  // websearch_to_tsquery above is AND-based, so a natural-language question
  // ("لو انا عاوز اركب لمبة ليد في الكشاف الامامي اركب اية؟") matches
  // nothing — every word must appear in the part row. Add an OR pass over
  // just the significant words, restricted to the NAME weight (A) via the
  // {D,C,B,A} rank mask, so a word that only appears in a description can't
  // drag in an unrelated part.
  const significantWords = stripStopwords(rawQuery)
    .split(/\s+/)
    .map((w) => w.replace(/[^\p{L}\p{N}]/gu, ""))
    .filter((w) => w.length > 1);
  if (significantWords.length > 0) {
    orConditions.push(
      sql`ts_rank(ARRAY[0,0,0,1]::float4[], ${parts.searchVector},
            websearch_to_tsquery('simple', normalize_arabic(${significantWords.join(' OR ')})), 1) > 0`
    );
  }
  for (const term of synonymTerms) {
    orConditions.push(sql`${parts.searchVector} @@ websearch_to_tsquery('simple', normalize_arabic(${term}))`);
    orConditions.push(sql`similarity(${parts.nameAr}, ${term}) > ${TRIGRAM_THRESHOLD}`);
  }
  if (synonymPartIds.length > 0) {
    orConditions.push(inArray(parts.id, synonymPartIds));
  }

  const rankExpr = sql`ts_rank(${parts.searchVector}, websearch_to_tsquery('simple', normalize_arabic(${rawQuery})))`;

  const rows = await db
    .select({ id: parts.id })
    .from(parts)
    .where(sql`${parts.status} = 'active' AND (${sql.join(orConditions, sql` OR `)}) ${modelId ? sql`AND EXISTS (SELECT 1 FROM ${partCompatibility} WHERE ${partCompatibility.partId} = ${parts.id} AND ${partCompatibility.modelId} = ${modelId})` : sql``}`)
    .orderBy(
      sql`(nullif(upper(regexp_replace(coalesce(${parts.oemNumber}, ''), '[[:space:]-]+', '', 'g')), '') = ${rawQuery.replace(/[\s-]+/g, "").toUpperCase()}) DESC, ${rankExpr} DESC, similarity(${parts.nameAr}, ${rawQuery}) DESC,
          word_similarity(${parts.nameAr}, ${rawQuery}) DESC`
    )
    .limit(MAX_RESULTS);

  return rows.map((r) => r.id);
}

export async function searchParts(rawQueryInput: string, modelId?: number): Promise<SearchedPart[]> {
  const rawQuery = rawQueryInput.trim();
  if (!rawQuery) return [];

  const normalizedQuery = normalizeArabic(rawQuery);
  const matchedSynonyms = await findMatchingSynonyms(normalizedQuery);
  const synonymTerms = [...new Set(matchedSynonyms.map((s) => s.canonicalTerm))];
  const synonymPartIds = matchedSynonyms
    .map((s) => s.canonicalPartId)
    .filter((id): id is number => id !== null);

  const partIds = await findCandidatePartIds(rawQuery, synonymTerms, synonymPartIds, modelId);
  if (partIds.length === 0) return [];

  const [rows, altForward, altReverse, supplierRows] = await Promise.all([
    db
      .select({
        id: parts.id,
        slug: parts.slug,
        nameAr: parts.nameAr,
        nameEn: parts.nameEn,
        oemNumber: parts.oemNumber,
        description: parts.description,
        categoryName: partCategories.nameAr,
      })
      .from(parts)
      .leftJoin(partCategories, eq(parts.categoryId, partCategories.id))
      .where(inArray(parts.id, partIds)),
    db
      .select({
        partId: partAlternatives.partId,
        altId: parts.id,
        altSlug: parts.slug,
        altNameAr: parts.nameAr,
        relationshipType: partAlternatives.relationshipType,
        confidence: partAlternatives.confidence,
        evidenceRefs: partAlternatives.evidenceRefs,
        notes: partAlternatives.notes,
      })
      .from(partAlternatives)
      .innerJoin(parts, eq(partAlternatives.alternativePartId, parts.id))
      .where(sql`${inArray(partAlternatives.partId, partIds)} AND ${parts.status} = 'active'`),
    // part_alternatives stores one directional row per pair, so alternatives
    // must be looked up from both sides to appear symmetric to the user.
    db
      .select({
        partId: partAlternatives.alternativePartId,
        altId: parts.id,
        altSlug: parts.slug,
        altNameAr: parts.nameAr,
        relationshipType: partAlternatives.relationshipType,
        confidence: partAlternatives.confidence,
        evidenceRefs: partAlternatives.evidenceRefs,
        notes: partAlternatives.notes,
      })
      .from(partAlternatives)
      .innerJoin(parts, eq(partAlternatives.partId, parts.id))
      .where(sql`${inArray(partAlternatives.alternativePartId, partIds)} AND ${parts.status} = 'active' AND ${partAlternatives.relationshipType} = 'equivalent'`),
    db
      .select({
        partId: supplierParts.partId,
        id: suppliers.id,
        name: suppliers.name,
        phone: suppliers.phone,
        whatsapp: suppliers.whatsapp,
        price: supplierParts.price,
        currency: supplierParts.currency,
        stockStatus: supplierParts.stockStatus,
      })
      .from(supplierParts)
      .innerJoin(suppliers, eq(supplierParts.supplierId, suppliers.id))
      .where(inArray(supplierParts.partId, partIds)),
  ]);

  const orderIndex = new Map(partIds.map((id, i) => [id, i]));
  const alternatives = [...altForward, ...altReverse];

  return rows
    .slice()
    .sort((a, b) => (orderIndex.get(a.id) ?? 0) - (orderIndex.get(b.id) ?? 0))
    .map((part) => ({
      ...part,
      alternatives: alternatives
        .filter((a) => a.partId === part.id)
        .map((a) => ({
          id: a.altId,
          slug: a.altSlug,
          nameAr: a.altNameAr,
          relationshipType: a.relationshipType,
          confidence: a.confidence,
          evidenceRefs: a.evidenceRefs,
          notes: a.notes,
        })),
      suppliers: supplierRows
        .filter((s) => s.partId === part.id)
        .map((s) => ({
          id: s.id,
          name: s.name,
          phone: s.phone,
          whatsapp: s.whatsapp,
          price: s.price,
          currency: s.currency,
          stockStatus: s.stockStatus,
        })),
    }));
}
