import "server-only";
import { sql } from "drizzle-orm";
import { db } from "@/db";
import { chatQa } from "@/db/schema";
import { stripStopwords } from "./stopwords";

// Wide candidate pool — the Groq re-ranker decides which (if any) actually
// answers the question. Recall matters more than precision here for the
// same reason as chat_knowledge (see lib/search/knowledge.ts).
const MAX_RESULTS = 15;
const MIN_QUERY_LENGTH = 3;
const TSQUERY_UNSAFE = /[&|!():*'?؟]/g;

export type QaMatch = {
  questionText: string;
  answerText: string;
  category: string | null;
};

// Searches question/answer pairs mined from the group chat.
//
// Two structural advantages over raw chat_knowledge search: the match runs
// against the QUESTION (which is what a user's phrasing actually
// resembles), and what gets returned is the ANSWER — so the "is this
// candidate itself a question" failure mode is impossible by construction,
// no request-pattern regex needed.
//
// The answers are still noisy: the source workbook captured "the replies
// that followed the question", which in a busy group chat sometimes means
// replies to something else entirely. That is what the re-ranker filters,
// so this function deliberately does not try to judge answer quality.
export async function searchQa(rawQueryInput: string): Promise<QaMatch[]> {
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
      questionText: chatQa.questionText,
      answerText: chatQa.answerText,
      category: chatQa.category,
    })
    .from(chatQa)
    .where(sql`${chatQa.searchVector} @@ to_tsquery('simple', normalize_arabic(${orTsQuery}))`)
    // Hand-picked ("useful") pairs first, then keyword relevance.
    .orderBy(
      sql`${chatQa.isUseful} DESC,
          ts_rank(${chatQa.searchVector}, to_tsquery('simple', normalize_arabic(${orTsQuery})), 1) DESC`
    )
    .limit(MAX_RESULTS);
}
