"use client";
import {useText} from "@/components/language";
import { useState } from 'react';

export type Vote = 'helpful' | 'not_helpful' | 'suspected_mismatch';
const OPTIONS: { vote: Vote; label: string; hint: string }[] = [
  { vote: 'helpful', label: 'مفيدة', hint: 'النتيجة دي كانت مفيدة' },
  { vote: 'not_helpful', label: 'مش مفيدة', hint: 'النتيجة دي مش مفيدة' },
  { vote: 'suspected_mismatch', label: 'مش مطابقة؟', hint: 'أشك إن النتيجة دي مش مطابقة لعربيتي' },
];

/**
 * Unobtrusive per-result feedback. It records usefulness or a suspected mismatch for review only;
 * it is not a compatibility rating and never changes verification status.
 */
export function ResultFeedback({ eventId, resultId, initialVote }: { eventId: string; resultId: string; initialVote?: Vote }) {
  const t=useText();

  const [vote, setVote] = useState<Vote | null>(initialVote ?? null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  async function submit(next: Vote) {
    if (busy || next === vote) return;
    setBusy(true);
    setMessage('');
    try {
      const res = await fetch('/api/search-feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ eventId, resultId, vote: next }),
      });
      if (res.status === 429) { setMessage(t("حاول بعد شوية.")); return; }
      if (res.status === 401 || res.status === 404) { setMessage(t("انتهت جلسة البحث دي. ابحث تاني لو عايز تقيّم.")); return; }
      if (!res.ok) throw new Error('feedback failed');
      setVote(next);
      setMessage(next === 'suspected_mismatch' ? t("شكرًا، هنراجع النتيجة دي. ده مش بيغيّر حالة التوثيق.") : t("شكرًا، سجلنا تقييمك."));
    } catch {
      setMessage(t("التقييم متحفظش. جرّب تاني."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div role="group" aria-label={t("تقييم النتيجة")} className="mt-4 flex flex-wrap items-center gap-1 border-t border-slate-100 pt-3 text-xs text-slate-600">
      <span className="me-1 hidden sm:inline">{t("النتيجة دي:")}</span>
      {OPTIONS.map(o => (
        <button
          key={o.vote}
          type="button"
          title={t(o.hint)}
          aria-pressed={vote === o.vote}
          disabled={busy}
          onClick={() => void submit(o.vote)}
          className={`min-h-10 rounded-md px-2.5 transition focus-visible:outline-2 focus-visible:outline-teal-700 disabled:opacity-50 ${vote === o.vote ? 'bg-teal-50 font-bold text-teal-800' : 'hover:bg-slate-100'}`}
        >
          {t(o.label)}
        </button>
      ))}
      <span role="status" aria-live="polite" className="ms-1">{t(message)}</span>
    </div>
  );
}
