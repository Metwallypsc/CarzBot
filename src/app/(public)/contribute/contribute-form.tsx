"use client";
import { useState } from "react";
import Link from "next/link";
import { CheckCircle2, ShieldCheck, Sparkles, Wrench } from "lucide-react";
import { useEnglish } from "@/components/language";

export function ContributeForm() {
  const en = useEnglish();
  const [vehicle, setVehicle] = useState("");
  const [partName, setPartName] = useState("");
  const [contributorRole, setContributorRole] = useState<"owner" | "mechanic" | "club_admin" | "supplier">("owner");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<{ id?: number; summaryAr?: string; safety?: boolean } | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/contribute", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ vehicle, partName, note, contributorRole }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || (en ? "Could not submit right now." : "تعذر الإرسال حالياً."));
      } else {
        setDone({ id: data.extractionId, summaryAr: data.summaryAr, safety: data.safetySensitive });
        setVehicle("");
        setPartName("");
        setNote("");
      }
    } catch {
      setError(en ? "Network error. Please try again." : "مشكلة في الاتصال، حاول تاني.");
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    return (
      <div className="rounded-3xl border border-emerald-200 bg-emerald-50/70 p-6 text-center">
        <CheckCircle2 size={36} className="mx-auto text-emerald-700" />
        <h2 className="mt-3 text-xl font-black text-emerald-950">
          {en ? "Thank you! Sent to CarzBot Technical Review" : "شكراً لمساهمتك! وصلت لفريق المراجعة الفنية"}
        </h2>
        {done.summaryAr && (
          <p className="mx-auto mt-2 max-w-xl rounded-2xl bg-white p-3 text-sm font-semibold text-slate-800 border border-emerald-100">
            {done.summaryAr}
          </p>
        )}
        <p className="mt-2 text-xs text-emerald-900">
          {done.safety
            ? en
              ? "Flagged as safety-sensitive — our team will verify dimensions before publishing."
              : "تم تمييزها كقطعة أمان — فريقنا هيراجع المقاسات بدقة قبل النشر."
            : en
              ? "Personal info is automatically scrubbed before entering our review queue."
              : "تمت مراجعة النص وحذف أي بيانات شخصية تلقائياً قبل إضافته لقائمة الاعتماد."}
        </p>
        <div className="mt-5 flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={() => setDone(null)}
            className="rounded-xl bg-[#103f39] px-4 py-2 text-sm font-bold text-white hover:bg-teal-900"
          >
            {en ? "Submit another tip" : "إضافة بديل تاني"}
          </button>
          <Link
            href="/"
            className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-bold text-slate-800 hover:bg-slate-50"
          >
            {en ? "Back to search" : "العودة للبحث"}
          </Link>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4 rounded-3xl border border-slate-200 bg-white p-6 shadow-xs">
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="mb-1.5 block text-xs font-extrabold text-slate-700">
            {en ? "Car Make, Model & Year *" : "نوع العربية والموديل والسنة *"}
          </label>
          <input
            value={vehicle}
            onChange={(e) => setVehicle(e.target.value)}
            placeholder={en ? "e.g. VGV U70 Pro 2024 or Chery Tiggo 7" : "مثال: VGV U70 Pro 2024 أو شيري تيجو 7"}
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-teal-700 focus:outline-none"
            required
          />
        </div>
        <div>
          <label className="mb-1.5 block text-xs font-extrabold text-slate-700">
            {en ? "Part Type (optional)" : "اسم القطعة (اختياري)"}
          </label>
          <input
            value={partName}
            onChange={(e) => setPartName(e.target.value)}
            placeholder={en ? "e.g. Spark plugs, brake pads, oil filter" : "مثال: بوجيهات، تيل فرامل، فلتر تكييف"}
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-teal-700 focus:outline-none"
          />
        </div>
      </div>

      <div>
        <label className="mb-1.5 block text-xs font-extrabold text-slate-700">
          {en ? "Your Role" : "صفتك"}
        </label>
        <div className="flex flex-wrap gap-2">
          {(
            [
              ["owner", "مالك عربية", "Car Owner"],
              ["mechanic", "فني / ميكانيكي", "Mechanic"],
              ["club_admin", "أدمن جروب سيارات", "Car Club Admin"],
              ["supplier", "تاجر قطع غيار", "Parts Supplier"],
            ] as const
          ).map(([val, ar, eng]) => (
            <button
              key={val}
              type="button"
              onClick={() => setContributorRole(val)}
              className={`rounded-xl border px-3 py-1.5 text-xs font-bold transition ${
                contributorRole === val
                  ? "border-[#103f39] bg-[#103f39] text-white"
                  : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
              }`}
            >
              {en ? eng : ar}
            </button>
          ))}
        </div>
      </div>

      <div>
        <label className="mb-1.5 block text-xs font-extrabold text-slate-700">
          {en ? "Tested Replacement Details *" : "تفاصيل البديل المجرّب (الماركة، الرقم، أو العربية البديلة) *"}
        </label>
        <textarea
          value={note}
          onChange={(e) => setNote(e.target.value)}
          rows={4}
          placeholder={
            en
              ? "Example: Installed NGK Double Iridium Lancer Shark plugs on VGV U70 Pro 1.5T — exact 14x28mm fit, smooth idle."
              : "مثال: ركّبت بوجيهات NGK دبل إيريديوم بتاعة لانسر شارك على VGV U70 Pro 1.5T نفس المقاس بالظبط 14×28 مم والسحب فرق جداً."
          }
          className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-teal-700 focus:outline-none"
          required
          minLength={8}
        />
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-bold text-rose-800">
          {error}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <p className="inline-flex items-center gap-1.5 text-xs text-slate-500">
          <ShieldCheck size={14} className="text-teal-700" />
          {en
            ? "Auto PII-scrubbed + AI structured + Human verified before publishing."
            : "يُحذف أي رقم تليفون تلقائياً ويُراجع فنياً قبل النشر."}
        </p>
        <button
          type="submit"
          disabled={busy}
          className="inline-flex items-center gap-2 rounded-2xl bg-[#103f39] px-5 py-2.5 text-sm font-black text-white transition hover:bg-teal-900 disabled:opacity-50"
        >
          {busy ? <Sparkles size={16} className="animate-spin" /> : <Wrench size={16} />}
          <span>{busy ? (en ? "Analyzing..." : "جاري التحليل...") : en ? "Submit for Review" : "إرسال للمراجعة"}</span>
        </button>
      </div>
    </form>
  );
}
