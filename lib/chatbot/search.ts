import "server-only";
import { searchParts, type SearchedPart } from "@/lib/search/query";
import { searchKnowledge, type KnowledgeMatch } from "@/lib/search/knowledge";
import { searchModelSpecs, type SpecMatch } from "@/lib/search/model-specs";
import { searchCurated, type CuratedMatch } from "@/lib/search/curated";
import { searchQa, type QaMatch } from "@/lib/search/qa";
import { cleanQuery } from "./understand";
import { rerankKnowledge, rerankQa } from "./rerank";

export type ChatAnswer =
  | { type: "curated"; recommendation: CuratedMatch }
  | { type: "part"; part: SearchedPart }
  | { type: "spec"; spec: SpecMatch }
  | { type: "qa"; qa: QaMatch }
  | { type: "knowledge"; entry: KnowledgeMatch }
  | null;

// Questions about who repairs/services the car, or where, are structurally
// different from part/spec lookups — there's no dedicated mechanics table
// yet, but the curated shortlist and community knowledge cover exactly
// this. Checked against the raw message (before filler-stripping) since
// these are often short, keyword-led questions.
const SERVICE_INTENT_PATTERN =
  /يصلح|إصلاح|اصلاح|ميكانيك|صيان|مركز|توكيل|ورش|كهربائي|كهربائى|سمكري|سمكرى|فني|فنى|محل|مكان|فين/;

// Both community sources feed the same constrained LLM judge: it either
// picks a candidate we retrieved from our own DB, or returns null. Any
// failure (missing key, rate limit, timeout) also returns null, so the
// caller shows "answer not available" rather than a keyword-ranked guess.
async function findQaAnswer(originalMessage: string, query: string): Promise<ChatAnswer> {
  const candidates = await searchQa(query);
  if (candidates.length === 0) return null;

  const chosen = await rerankQa(originalMessage, candidates);
  return chosen ? { type: "qa", qa: chosen } : null;
}

async function findKnowledgeAnswer(
  originalMessage: string,
  query: string
): Promise<ChatAnswer> {
  const candidates = await searchKnowledge(query);
  if (candidates.length === 0) return null;

  const chosen = await rerankKnowledge(originalMessage, candidates);
  return chosen ? { type: "knowledge", entry: chosen } : null;
}

// Tries each source in descending order of trust and stops at the first
// hit:
//   1. curated recommendations — hand-verified, with real addresses/phones
//   2. parts / model specs     — structured catalog data
//   3. Q&A pairs               — question and answer already separated
//   4. raw chat messages       — last resort, weakest signal
//
// Service/location questions check the curated shortlist and Q&A first,
// because parts/spec search has no business answering "who fixes cars in
// X" and, in testing, produced irrelevant matches there instead of ever
// reaching the community answer that actually existed.
//
// Returns null when nothing qualifies, which the caller must treat as
// "no answer available" rather than falling back to any generated text.
export async function findAnswer(rawMessage: string): Promise<ChatAnswer> {
  const query = cleanQuery(rawMessage);
  if (!query) return null;

  const curated = await searchCurated(query);
  if (curated.length > 0) {
    return { type: "curated", recommendation: curated[0] };
  }

  if (SERVICE_INTENT_PATTERN.test(rawMessage)) {
    const qaAnswer = await findQaAnswer(rawMessage, query);
    if (qaAnswer) return qaAnswer;

    const knowledgeAnswer = await findKnowledgeAnswer(rawMessage, query);
    if (knowledgeAnswer) return knowledgeAnswer;
  }

  const parts = await searchParts(query);
  if (parts.length > 0) {
    return { type: "part", part: parts[0] };
  }

  const specs = await searchModelSpecs(query);
  if (specs.length > 0) {
    return { type: "spec", spec: specs[0] };
  }

  const qaAnswer = await findQaAnswer(rawMessage, query);
  if (qaAnswer) return qaAnswer;

  return findKnowledgeAnswer(rawMessage, query);
}
