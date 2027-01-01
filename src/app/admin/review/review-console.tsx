"use client";
import { useState } from "react";
import { CheckCircle2, ExternalLink, Pin, RefreshCw, ShieldAlert, Sparkles, TrendingUp, XCircle } from "lucide-react";

export type ExtractionRow = {
  id: number;
  source_name: string;
  source_ref: string;
  raw_snippet: string;
  extracted_json: Record<string, unknown>;
  model_id: string;
  confidence_score: number;
  safety_sensitive: boolean;
  status: string;
  reviewed_by: string;
  created_at: string;
};

export type OverrideRow = {
  id: number;
  part_group_id: string;
  override_type: string;
  payload: Record<string, unknown>;
  reason: string;
  author_email: string;
  active: boolean;
  name_ar?: string | null;
  name_en?: string | null;
};

export type DemandRow = {
  id: number;
  kind: "no_results" | "suspected_mismatch";
  query_or_part: string;
  hit_count: number;
  last_seen_at: string;
  status: "open" | "in_progress" | "resolved";
  notes: string;
};

export type V2Stats = {
  vehicles: number;
  part_groups: number;
  quarantined_part_groups?: number;
  part_numbers: number;
  fitments: number;
  pending_extractions: number;
};

import { useStaging } from '../environment';

export function ReviewConsole({
  initialStats,
  initialExtractions,
  initialOverrides,
  initialDemand = [],
  typesense,
}: {
  initialStats: V2Stats;
  initialExtractions: ExtractionRow[];
  initialOverrides: OverrideRow[];
  initialDemand?: DemandRow[];
  typesense: { ok: boolean; collection?: string; numDocuments?: number };
}) {
  const [extractions, setExtractions] = useState(initialExtractions);
  const [overrides, setOverrides] = useState(initialOverrides);
  const [demand, setDemand] = useState(initialDemand);
  const [stats, setStats] = useState(initialStats);
  const [busyId, setBusyId] = useState<number | null>(null);
  const staging = useStaging();
  const [syncingSearch, setSyncingSearch] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  // New curated override form state
  const [partGroupId, setPartGroupId] = useState("");
  const [overrideType, setOverrideType] = useState<"pin_top" | "suppress" | "edit_arabic">("pin_top");
  const [customArabic, setCustomArabic] = useState("");
  const [reason, setReason] = useState("");
  const [savingOverride, setSavingOverride] = useState(false);

  async function refreshAll() {
    const res = await fetch("/api/admin/review", { cache: "no-store" });
    if (!res.ok) return;
    const data = await res.json();
    setStats(data.stats);
    setExtractions(data.extractions ?? []);
    setOverrides(data.overrides ?? []);
    setDemand(data.demand ?? []);
  }

  async function handleExtraction(id: number, action: "approve_extraction" | "reject_extraction") {
    setBusyId(id);
    setNotice(null);
    try {
      const res = await fetch("/api/admin/review", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, id }),
      });
      if (!res.ok) {
        setNotice("تعذر تنفيذ العملية — تأكد من الصلاحية والاتصال.");
      } else {
        setNotice(action === "approve_extraction" ? "حُفظ المقترح في قائمة المراجعة غير النشطة دون نشر." : "تم رفض المقترح.");
        await refreshAll();
      }
    } finally {
      setBusyId(null);
    }
  }

  async function handleCreateOverride(e: React.FormEvent) {
    e.preventDefault();
    if (!partGroupId.trim()) return;
    setSavingOverride(true);
    setNotice(null);
    try {
      const res = await fetch("/api/admin/review", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "create_override",
          partGroupId: partGroupId.trim(),
          overrideType,
          nameAr: overrideType === "edit_arabic" ? customArabic.trim() : undefined,
          reason: reason.trim(),
        }),
      });
      if (res.ok) {
        setPartGroupId("");
        setCustomArabic("");
        setReason("");
        setNotice("تم حفظ القاعدة اليدوية (محمية من الكتابة فوقها في المزامنة الليلية).");
        await refreshAll();
      } else {
        setNotice("تأكد من صحة رقم معرّف القطعة (part_group_id).");
      }
    } finally {
      setSavingOverride(false);
    }
  }

  async function handleToggleOverride(id: number, active: boolean) {
    await fetch("/api/admin/review", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "toggle_override", id, active }),
    });
    await refreshAll();
  }

  async function handleSyncSearchNow() {
    setSyncingSearch(true);
    setNotice(null);
    try {
      const res = await fetch("/api/admin/sync-search", { method: "POST" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setNotice(data.error || "تعذر تشغيل المزامنة الفورية.");
      } else {
        setNotice(data.message || "تم بدء مزامنة Typesense — ستتحدث النتائج خلال ~15 ثانية.");
      }
    } finally {
      setSyncingSearch(false);
    }
  }

  async function handleDemandStatus(id: number, status: "open" | "resolved") {
    await fetch("/api/admin/review", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "resolve_demand", id, status }),
    });
    await refreshAll();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black text-slate-950">مركز مراجعة الذكاء الاصطناعي والترتيب (CarzBot 2.0)</h1>
          <p className="mt-1 text-sm text-slate-600">
            مراجعة مخرجات AWS Bedrock Nova Lite قبل نشرها، وإدارة قواعد التثبيت والحجب المحمية عبر المزامنة الليلية.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={staging || syncingSearch}
            onClick={() => void handleSyncSearchNow()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-3.5 py-2 text-xs font-bold text-white shadow-xs hover:bg-emerald-800 disabled:opacity-60"
          >
            <RefreshCw size={13} className={syncingSearch ? "animate-spin" : ""} />
            <span>{syncingSearch ? "جاري المزامنة..." : "مزامنة البحث الآن (Typesense)"}</span>
          </button>
          {!staging && <a
            href="https://ops.207-211-186-51.sslip.io"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-xl border border-teal-700 bg-teal-900 px-3.5 py-2 text-xs font-bold text-white hover:bg-teal-800"
          >
            <span>لوحة Prefect 3 للتشغيل والجدولة</span>
            <ExternalLink size={13} />
          </a>}
        </div>
      </div>

      {notice && (
        <div className="rounded-xl border border-teal-200 bg-teal-50 px-4 py-2.5 text-sm font-bold text-teal-900">
          {notice}
        </div>
      )}

      {/* KPI Row */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <div className="rounded-2xl border bg-white p-4">
          <p className="text-xs font-bold text-slate-500">سيارات مصر</p>
          <p className="mt-1 text-2xl font-black text-slate-950">{stats.vehicles ?? 0}</p>
        </div>
        <div className="rounded-2xl border bg-white p-4">
          <p className="text-xs font-bold text-slate-500">مجموعات القطع النشطة</p>
          <p className="mt-1 text-2xl font-black text-slate-950">{(stats.part_groups ?? 0).toLocaleString()}</p>
          {typeof stats.quarantined_part_groups === "number" && stats.quarantined_part_groups > 0 && (
            <p className="mt-0.5 text-[11px] font-semibold text-amber-800">
              معزولة (Quarantined): {stats.quarantined_part_groups.toLocaleString()}
            </p>
          )}
        </div>
        <div className="rounded-2xl border bg-white p-4">
          <p className="text-xs font-bold text-slate-500">أرقام OEM وبدائل</p>
          <p className="mt-1 text-2xl font-black text-slate-950">{(stats.part_numbers ?? 0).toLocaleString()}</p>
        </div>
        <div className="rounded-2xl border bg-white p-4">
          <p className="text-xs font-bold text-slate-500">تطبيقات مصر</p>
          <p className="mt-1 text-2xl font-black text-slate-950">{(stats.fitments ?? 0).toLocaleString()}</p>
        </div>
        <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4">
          <p className="text-xs font-bold text-amber-900">بانتظار المراجعة</p>
          <p className="mt-1 text-2xl font-black text-amber-950">{stats.pending_extractions ?? 0}</p>
        </div>
        <div className={`rounded-2xl border p-4 ${staging ? "border-slate-200 bg-slate-50" : typesense.ok ? "border-emerald-200 bg-emerald-50/70" : "border-rose-200 bg-rose-50"}`}>
          <p className="text-xs font-bold text-slate-700">محرك Typesense</p>
          <p className="mt-1 text-xl font-black text-emerald-950">
            {staging ? "معطّل في هذه البيئة" : typesense.ok ? `${(typesense.numDocuments ?? 0).toLocaleString()} قطعة` : "غير متصل"}
          </p>
        </div>
      </div>

      {/* Section 1: AI Extraction Queue */}
      <section className="rounded-2xl border bg-white p-5">
        <div className="mb-4 flex items-center gap-2">
          <Sparkles size={18} className="text-teal-700" />
          <h2 className="text-lg font-black text-slate-950">قائمة استخراجات الذكاء الاصطناعي (AWS Bedrock Nova Lite)</h2>
        </div>
        {extractions.length === 0 ? (
          <p className="text-sm text-slate-500">لا توجد عناصر في قائمة الانتظار حالياً.</p>
        ) : (
          <div className="space-y-3">
            {extractions.map((row) => {
              const ext = row.extracted_json || {};
              const pending = row.status === "pending";
              return (
                <div
                  key={row.id}
                  className={`rounded-2xl border p-4 ${pending ? "border-slate-200 bg-slate-50/50" : "border-slate-100 bg-white opacity-75"}`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full bg-slate-900 px-2.5 py-0.5 font-mono text-xs font-bold text-white">
                        #{row.id}
                      </span>
                      <span className="rounded-full bg-teal-50 px-2.5 py-0.5 text-xs font-bold text-teal-900">
                        ثقة {Math.round((row.confidence_score ?? 0) * 100)}%
                      </span>
                      {row.safety_sensitive && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2.5 py-0.5 text-xs font-bold text-rose-900">
                          <ShieldAlert size={12} />
                          قطعة أمان (مراجعة إلزامية)
                        </span>
                      )}
                      <span className="rounded-full bg-slate-200 px-2.5 py-0.5 text-xs font-bold text-slate-800">
                        {row.status === "pending" ? "قيد المراجعة" : row.status === "approved" ? "معتمد" : "مرفوض"}
                      </span>
                    </div>

                    {pending && (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={busyId === row.id}
                          onClick={() => handleExtraction(row.id, "approve_extraction")}
                          className="inline-flex items-center gap-1 rounded-xl bg-emerald-700 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-800 disabled:opacity-50"
                        >
                          <CheckCircle2 size={14} />
                          إحالة للتحقق
                        </button>
                        <button
                          type="button"
                          disabled={busyId === row.id}
                          onClick={() => handleExtraction(row.id, "reject_extraction")}
                          className="inline-flex items-center gap-1 rounded-xl border border-rose-300 bg-white px-3 py-1.5 text-xs font-bold text-rose-700 hover:bg-rose-50 disabled:opacity-50"
                        >
                          <XCircle size={14} />
                          رفض
                        </button>
                      </div>
                    )}
                  </div>

                  <p className="mt-2.5 text-sm font-bold text-slate-900">
                    {String(ext.summary_ar || row.raw_snippet)}
                  </p>
                  <div className="mt-2 flex flex-wrap gap-3 text-xs text-slate-600" dir="ltr">
                    <span><strong>Vehicle:</strong> {String(ext.target_vehicle || "—")}</span>
                    <span><strong>Category:</strong> {String(ext.part_category || "—")}</span>
                    <span><strong>Replacement:</strong> {String(ext.replacement_brand || "—")} {String(ext.replacement_model || "")}</span>
                    {Boolean(ext.part_number) && <span><strong>Part No:</strong> {String(ext.part_number)}</span>}
                  </div>
                  <p className="mt-2 rounded-lg bg-white px-3 py-2 text-xs text-slate-500 border border-slate-100">
                    <strong>النص الأصلي ({row.source_name}):</strong> {row.raw_snippet}
                  </p>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Section 2: Curated Overrides */}
      <section className="rounded-2xl border bg-white p-5">
        <div className="mb-4 flex items-center gap-2">
          <Pin size={18} className="text-teal-700" />
          <h2 className="text-lg font-black text-slate-950">قواعد التثبيت والحجب اليدوي (Curated Overrides)</h2>
        </div>

        <form onSubmit={handleCreateOverride} className="mb-5 grid gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-4 sm:grid-cols-2 lg:grid-cols-5">
          <input
            value={partGroupId}
            onChange={(e) => setPartGroupId(e.target.value)}
            placeholder="معرّف القطعة مثل hyundai-kia:oil-filter-spinon-26300-35504"
            className="rounded-xl border bg-white px-3 py-2 text-xs lg:col-span-2"
            dir="ltr"
            required
          />
          <select
            value={overrideType}
            onChange={(e) => setOverrideType(e.target.value as "pin_top" | "suppress" | "edit_arabic")}
            className="rounded-xl border bg-white px-3 py-2 text-xs font-bold"
          >
            <option value="pin_top">تثبيت في الصدارة (Pin Top)</option>
            <option value="suppress">إخفاء من البحث (Suppress)</option>
            <option value="edit_arabic">تعديل الاسم العربي (Edit Arabic)</option>
          </select>
          <input
            value={overrideType === "edit_arabic" ? customArabic : reason}
            onChange={(e) => (overrideType === "edit_arabic" ? setCustomArabic(e.target.value) : setReason(e.target.value))}
            placeholder={overrideType === "edit_arabic" ? "الاسم العربي المعتمد الجديد" : "السبب / ملاحظة للفريق"}
            className="rounded-xl border bg-white px-3 py-2 text-xs"
          />
          <button
            type="submit"
            disabled={savingOverride}
            className="rounded-xl bg-teal-900 px-4 py-2 text-xs font-bold text-white hover:bg-teal-800 disabled:opacity-50"
          >
            {savingOverride ? "جاري الحفظ..." : "إضافة قاعدة"}
          </button>
        </form>

        {overrides.length === 0 ? (
          <p className="text-sm text-slate-500">لا توجد قواعد يدوية مفعّلة بعد.</p>
        ) : (
          <div className="space-y-2">
            {overrides.map((ov) => (
              <div key={ov.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-xs">
                <div>
                  <span className="font-mono font-bold text-slate-900" dir="ltr">{ov.part_group_id}</span>
                  <span className="mx-2 rounded-full bg-teal-50 px-2 py-0.5 font-bold text-teal-900">{ov.override_type}</span>
                  {ov.name_ar && <span className="text-slate-600">{ov.name_ar}</span>}
                  {ov.reason && <span className="ms-2 text-slate-400">({ov.reason})</span>}
                </div>
                <button
                  type="button"
                  onClick={() => handleToggleOverride(ov.id, !ov.active)}
                  className={`rounded-lg px-2.5 py-1 font-bold ${ov.active ? "bg-emerald-100 text-emerald-900" : "bg-slate-200 text-slate-600"}`}
                >
                  {ov.active ? "مفعّلة" : "معطّلة"}
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Section 3: Demand & Feedback Flywheel (Agent 7) */}
      <section className="rounded-2xl border bg-white p-5">
        <div className="mb-4 flex items-center gap-2">
          <TrendingUp size={18} className="text-teal-700" />
          <h2 className="text-lg font-black text-slate-950">الطلبات المفقودة وتنبيهات المستخدمين (Demand Flywheel)</h2>
        </div>
        {demand.length === 0 ? (
          <p className="text-sm text-slate-500">لا توجد عمليات بحث غير مجابة أو تنبيهات مطابقة حالياً.</p>
        ) : (
          <div className="space-y-2">
            {demand.map((d) => (
              <div key={d.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-xs">
                <div className="flex flex-wrap items-center gap-2">
                  <span className={`rounded-full px-2.5 py-0.5 font-bold ${d.kind === "suspected_mismatch" ? "bg-rose-100 text-rose-900" : "bg-amber-100 text-amber-900"}`}>
                    {d.kind === "suspected_mismatch" ? "تنبيه عدم تطابق" : "بحث بلا نتائج"}
                  </span>
                  <span className="font-bold text-slate-900">{d.query_or_part}</span>
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 font-mono font-bold text-slate-700">
                    ×{d.hit_count}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => handleDemandStatus(d.id, d.status === "resolved" ? "open" : "resolved")}
                  className={`rounded-lg px-2.5 py-1 font-bold ${d.status === "resolved" ? "bg-emerald-100 text-emerald-900" : "bg-slate-900 text-white hover:bg-slate-700"}`}
                >
                  {d.status === "resolved" ? "تمت المعالجة ✓" : "تحديد كـ تمت المعالجة"}
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
