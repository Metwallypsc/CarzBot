import "server-only";
import { sql } from "drizzle-orm";
import { db } from "@/db";
import { chatKnowledge } from "@/db/schema";
import { stripStopwords } from "./stopwords";

// Widened for the Groq re-ranker (lib/chatbot/rerank.ts): this function now
// generates a broad CANDIDATE pool for a downstream semantic judge, not the
// final answer by itself — recall matters more than precision here, since
// the judge (not ts_rank position) decides what actually answers the
// question. requiredMatches dropping to 1 is what closes the vocabulary-gap
// failure mode pure keyword-position couldn't (see rerank.ts for why).
const MAX_RESULTS = 15;
const MIN_QUERY_LENGTH = 3;
// Excludes context-free one-word fragments ("القاهرة" on its own, likely
// a reply to something earlier in the thread we don't have) from ever
// being picked as "the answer".
const MIN_MESSAGE_LENGTH = 10;

// tsquery syntax reserves & | ! ( ) : * ' — strip them so a stray character
// in free-form user input can't produce a malformed query. Also strips
// trailing punctuation (?/؟) so "اية؟" becomes the clean word "اية".
const TSQUERY_UNSAFE = /[&|!():*'?؟]/g;

// Matching a candidate message on shared words isn't enough — this corpus
// is a group chat, so a message that shares 2+ words with the query can
// just as easily be someone ELSE asking the same thing as it can be an
// answer (verified against real data: "هل في حد بيصلح في القاهرة" matched
// a message that shares "مركز الصيانة" + "القاهرة" but is itself someone
// asking for a mechanic recommendation, not giving one). Candidates
// phrased as a request/question for help are excluded outright rather than
// ranked lower, since presenting a question as if it were an answer is
// exactly the kind of confident-looking wrong answer this chatbot must
// never produce. Calibrated against a random 400-message sample: 9.5%
// excluded, and every excluded message was genuinely a question while
// every kept one was a statement.
// Not exhaustive by construction — Arabic has many ways to phrase a
// question, and this list grows as new ones are found in testing/real
// usage (most recently: "من كام لكام", which has no explicit question
// marker but is unambiguously a question). Treat this as a living list,
// not a solved problem: rule-based question-detection on free text has a
// real ceiling, and closing every gap this way has diminishing returns.
const REQUEST_PATTERN_SQL =
  "يفيدني|يفيدنى|ياريت|حد يعرف|حد جرب|حد عنده خبرة|حد مر بال|ممكن حد|" +
  "ازاي اقدر|إزاي اقدر|حد يقولي|حد يقولى|محتاج حد|عايز حد|ينصحني|ينصحنى|" +
  "مين يعرف|حد له خبرة|من كام لكام|من كام ل كام|امتى بيفتح|إمتى بيفتح|" +
  "رشحولي|رشحولى|رشحلي|رشحلى|ابغى اعرف|عايز اعرف|عاوز اعرف|" +
  "^هل |مواعيد.*كام|[?؟]";

export type KnowledgeMatch = {
  messageRef: number;
  category: string | null;
  messageText: string;
};

// Searches the community WhatsApp knowledge base (privacy-stripped — no
// sender identity, see db/schema.ts) and returns a broad CANDIDATE pool.
//
// This used to require 2+ literal word matches and return only the top
// hit directly as "the answer" — precise, but provably too strict: it
// couldn't bridge vocabulary gaps ("يصلح" vs "ظبط الزوايا" for the same
// repair) no matter how the threshold was tuned, since the matching words
// are genuinely different. Recall is intentionally widened to 1+ match now
// that `lib/chatbot/rerank.ts` does the actual "is this really an answer"
// judgment over these candidates — this function's job is just to not miss
// anything plausible, not to be the final word. The cheap SQL-side filters
// (message length, request-pattern exclusion) stay, since they cut obvious
// noise before it ever reaches the model, keeping prompts small. Fuzzy/typo
// tolerance stays on searchParts(), where the corpus is small and narrow
// enough for it to be safe without a judge downstream.
export async function searchKnowledge(rawQueryInput: string): Promise<KnowledgeMatch[]> {
  const significantQuery = stripStopwords(rawQueryInput.trim());
  if (significantQuery.length < MIN_QUERY_LENGTH) return [];

  const words = significantQuery
    .split(/\s+/)
    .map((w) => w.replace(TSQUERY_UNSAFE, ""))
    .filter((w) => w.length > 0);
  if (words.length === 0) return [];

  const requiredMatches = Math.min(1, words.length);
  const matchCountExpr = sql.join(
    words.map(
      (w) =>
        sql`(CASE WHEN ${chatKnowledge.searchVector} @@ to_tsquery('simple', normalize_arabic(${w})) THEN 1 ELSE 0 END)`
    ),
    sql` + `
  );
  const orTsQuery = words.join(" | ");

  const rows = await db
    .select({
      messageRef: chatKnowledge.messageRef,
      category: chatKnowledge.category,
      messageText: chatKnowledge.messageText,
    })
    .from(chatKnowledge)
    .where(
      sql`(${matchCountExpr}) >= ${requiredMatches}
        AND length(${chatKnowledge.messageText}) >= ${MIN_MESSAGE_LENGTH}
        AND ${chatKnowledge.messageText} !~ ${REQUEST_PATTERN_SQL}`
    )
    // Normalization option 1 (ts_rank(..., 1)) divides the score by
    // 1+log(document length) — without it, a long message that merely
    // repeats the matched words several times outranks a short message
    // that states the answer once and cleanly (verified against real
    // data: an unrelated multi-paragraph complaint letter that happens to
    // repeat "مركز صيانة"/"القاهرة" several times outranked a message that
    // just says "مركز صيانه القطاميه" — exactly backwards for what should
    // count as a good answer).
    .orderBy(
      sql`ts_rank(${chatKnowledge.searchVector}, to_tsquery('simple', normalize_arabic(${orTsQuery})), 1) DESC`
    )
    .limit(MAX_RESULTS);

  return rows;
}
