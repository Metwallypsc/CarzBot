import "server-only";
import Groq from "groq-sdk";
import type { KnowledgeMatch } from "@/lib/search/knowledge";

const MODEL = "llama-3.3-70b-versatile";
// Selecting an index needs a handful of tokens; anything more means the
// model is writing prose it was told not to write.
const MAX_TOKENS = 100;
// Keep a slow/hanging call from holding a serverless request open — on
// timeout we degrade to "no answer", same as any other failure.
const TIMEOUT_MS = 8000;
// Long chat messages are truncated in the prompt only (never in what the
// user is shown) to keep the request small and fast.
const MAX_CANDIDATE_CHARS = 400;

const SYSTEM_PROMPT = `أنت مساعد لموقع قطع غيار سيارات VGV. مهمتك الوحيدة هي اختيار العنصر الذي يجيب فعليًا على سؤال المستخدم، من قائمة مأخوذة من جروب واتساب لملاك السيارات.

قواعد صارمة:
- لا تكتب إجابة من عندك أبدًا. اختر رقم عنصر من القائمة فقط.
- العنصر الصحيح يجب أن يجيب على سؤال المستخدم إجابة مباشرة وواضحة ومفيدة.
- إذا كان العنصر نفسه سؤالًا أو طلبًا للمساعدة (وليس إجابة) فهو غير صالح.
- إذا كان العنصر يتحدث عن موضوع مختلف، أو يذكر نفس الكلمات بمعنى مختلف، فهو غير صالح.
- بعض العناصر معروضة كـ (سؤال + الرد الذي تلاه). إذا كان الرد لا يجيب على ذلك السؤال فعليًا — لأنه رد على كلام آخر في الجروب — فالعنصر غير صالح.
- إذا لم يوجد عنصر يجيب على السؤال إجابة حقيقية، اختر null. الرد بـ null أفضل بكثير من اختيار عنصر غير مناسب.

أجب بصيغة JSON فقط بهذا الشكل: {"index": رقم_العنصر} أو {"index": null}`;

function getClient(): Groq | null {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) return null;
  return new Groq({ apiKey, timeout: TIMEOUT_MS, maxRetries: 1 });
}

/**
 * Picks the candidate that genuinely answers the question, or null.
 *
 * The model is deliberately constrained to returning an INDEX into
 * candidates we already retrieved from our own database — it never
 * generates answer text. That keeps the product rule ("only answer from
 * our data, never guess") true by construction rather than by trusting
 * the model to behave.
 *
 * Any failure (missing key, rate limit, timeout, malformed response,
 * out-of-range index) returns null, which the caller surfaces as "answer
 * not available" — never as a lower-confidence guess.
 */
export async function rerankKnowledge(
  question: string,
  candidates: KnowledgeMatch[]
): Promise<KnowledgeMatch | null> {
  return pickBest(question, candidates, (c) => c.messageText);
}

/**
 * Same constrained selection over Q&A pairs.
 *
 * Both the question and the answer are shown to the model: the source
 * workbook captured "whatever replies followed the question", which in a
 * busy group chat is sometimes a reply to something else entirely. Seeing
 * the pair together is what lets the model reject those mismatches instead
 * of trusting that a reply following a question must answer it.
 */
export async function rerankQa<T extends { questionText: string; answerText: string }>(
  question: string,
  candidates: T[]
): Promise<T | null> {
  return pickBest(
    question,
    candidates,
    (c) => `سؤال: ${c.questionText}\nالرد: ${c.answerText}`
  );
}

async function pickBest<T>(
  question: string,
  candidates: T[],
  render: (candidate: T) => string
): Promise<T | null> {
  if (candidates.length === 0) return null;

  const client = getClient();
  if (!client) return null;

  const candidateList = candidates
    .map((c, i) => `[${i}] ${render(c).slice(0, MAX_CANDIDATE_CHARS)}`)
    .join("\n\n");

  try {
    const completion = await client.chat.completions.create({
      model: MODEL,
      max_tokens: MAX_TOKENS,
      temperature: 0,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        { role: "user", content: `السؤال: ${question}\n\nالرسائل:\n${candidateList}` },
      ],
    });

    const raw = completion.choices[0]?.message?.content;
    if (!raw) return null;

    const parsed: unknown = JSON.parse(raw);
    const index = (parsed as { index?: unknown })?.index;
    if (typeof index !== "number" || !Number.isInteger(index)) return null;
    if (index < 0 || index >= candidates.length) return null;

    return candidates[index];
  } catch {
    return null;
  }
}
