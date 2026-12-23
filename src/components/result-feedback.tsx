"use client";
import { useState } from "react";
import { AlertTriangle, CheckCircle2, ThumbsDown, ThumbsUp } from "lucide-react";
import { useEnglish, useText } from "@/components/language";

export type Vote = "helpful" | "not_helpful" | "suspected_mismatch";

type OptionConfig = {
  vote: Vote;
  label: string;
  hint: string;
  idleClasses: string;
  activeClasses: string;
};

const OPTIONS: OptionConfig[] = [
  {
    vote: "helpful",
    label: "مفيدة",
    hint: "النتيجة دي كانت مفيدة",
    idleClasses:
      "border-emerald-300 bg-emerald-50 text-emerald-800 hover:border-emerald-500 hover:bg-emerald-600 hover:text-white",
    activeClasses:
      "border-emerald-600 bg-emerald-600 text-white shadow-sm ring-2 ring-emerald-300/80",
  },
  {
    vote: "not_helpful",
    label: "مش مفيدة",
    hint: "النتيجة دي مش مفيدة",
    idleClasses:
      "border-rose-300 bg-rose-50 text-rose-800 hover:border-rose-500 hover:bg-rose-600 hover:text-white",
    activeClasses:
      "border-rose-600 bg-rose-600 text-white shadow-sm ring-2 ring-rose-300/80",
  },
  {
    vote: "suspected_mismatch",
    label: "مش مطابقة؟",
    hint: "أشك إن النتيجة دي مش مطابقة لعربيتي",
    idleClasses:
      "border-amber-300 bg-amber-50 text-amber-900 hover:border-amber-500 hover:bg-amber-500 hover:text-white",
    activeClasses:
      "border-amber-500 bg-amber-500 text-white shadow-sm ring-2 ring-amber-300/80",
  },
];

function VoteIcon({ vote }: { vote: Vote }) {
  if (vote === "helpful") return <ThumbsUp size={14} strokeWidth={2.4} aria-hidden />;
  if (vote === "not_helpful") return <ThumbsDown size={14} strokeWidth={2.4} aria-hidden />;
  return <AlertTriangle size={14} strokeWidth={2.4} aria-hidden />;
}

/**
 * High-visibility per-result feedback bar. Records usefulness or a suspected mismatch
 * into the CarzBot review & demand flywheel without altering verification status.
 */
export function ResultFeedback({
  eventId,
  resultId,
  initialVote,
}: {
  eventId: string;
  resultId: string;
  initialVote?: Vote;
}) {
  const t = useText();
  const en = useEnglish();

  const [vote, setVote] = useState<Vote | null>(initialVote ?? null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function submit(next: Vote) {
    if (busy || next === vote) return;
    setBusy(true);
    setMessage("");
    try {
      const res = await fetch("/api/search-feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ eventId, resultId, vote: next }),
      });
      if (res.status === 429) {
        setMessage(t("حاول بعد شوية."));
        return;
      }
      if (res.status === 401 || res.status === 404) {
        setMessage(t("انتهت جلسة البحث دي. ابحث تاني لو عايز تقيّم."));
        return;
      }
      if (!res.ok) throw new Error("feedback failed");
      setVote(next);
      setMessage(
        next === "suspected_mismatch"
          ? t("شكرًا، هنراجع النتيجة دي. ده مش بيغيّر حالة التوثيق.")
          : t("شكرًا، سجلنا تقييمك."),
      );
    } catch {
      setMessage(t("التقييم متحفظش. جرّب تاني."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      role="group"
      aria-label={t("تقييم النتيجة")}
      className="mt-3.5 flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-teal-200/80 bg-gradient-to-l from-emerald-50/80 via-white to-amber-50/70 px-3.5 py-2.5 shadow-2xs"
    >
      <span className="text-xs font-extrabold text-slate-800">
        {en ? "Was this result helpful?" : "هل النتيجة دي ساعدتك؟"}
      </span>
      <div className="flex flex-wrap items-center gap-2">
        {OPTIONS.map((o) => {
          const active = vote === o.vote;
          return (
            <button
              key={o.vote}
              type="button"
              title={t(o.hint)}
              aria-pressed={active}
              disabled={busy}
              onClick={() => void submit(o.vote)}
              className={`inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-extrabold transition duration-150 hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 disabled:pointer-events-none disabled:opacity-55 ${
                active ? o.activeClasses : o.idleClasses
              }`}
            >
              <VoteIcon vote={o.vote} />
              <span>{t(o.label)}</span>
            </button>
          );
        })}
      </div>
      {message && (
        <span
          role="status"
          aria-live="polite"
          className="inline-flex w-full items-center gap-1.5 text-xs font-bold text-teal-900"
        >
          <CheckCircle2 size={14} className="shrink-0 text-emerald-600" aria-hidden />
          <span>{t(message)}</span>
        </span>
      )}
    </div>
  );
}
