'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  Bot,
  CheckCircle2,
  Database,
  Play,
  PlusCircle,
  RefreshCw,
  Upload,
  XCircle,
} from 'lucide-react';

type Counts = {
  families?: number;
  vehicles?: number;
  egypt_sold_vehicles?: number;
  aliases?: number;
  part_groups?: number;
  part_numbers?: number;
  fitments?: number;
  overrides?: number;
  pending_extractions?: number;
  diagnostic_rules?: number;
  open_demand?: number;
  data_sources?: number;
  total_runs?: number;
};

type DataSourceRow = {
  slug: string;
  name: string;
  agent_name: string;
  source_type: string;
  target_uri: string;
  schedule_cron: string;
  trust_tier: string;
  enabled: boolean;
  last_run_at: string | null;
  last_status: string;
  last_records_count: number;
  notes: string;
};

type RunRow = {
  id: number;
  agent_name: string;
  source_slug: string | null;
  flow_run_id: string;
  trigger_kind: string;
  status: string;
  started_at: string;
  finished_at: string | null;
  duration_ms: number;
  records_read: number;
  records_written: number;
  records_quarantined: number;
  error_message: string;
};

type AgentsPayload = {
  counts: Counts;
  sources: DataSourceRow[];
  runs: RunRow[];
  typesense: { ok?: boolean; collection?: string; numDocuments?: number };
};

const ORACLE_AGENTS = [
  {
    id: 'nightly-egypt-sync',
    title: 'وكيل 1: مزامنة البرونز ← نيون ← تايب سنس',
    schedule: 'يومياً 3:00 ص القاهرة (0 1 * * *)',
    desc: 'يسحب بيانات S3 Bronze، يطبّق بوابة السوق المصري، يدمج المرادفات الديناميكية وتعديلات المشرف، يمر ببوابة الجودة (7/7)، ويبدّل فهرس البحث Typesense بدون توقف.',
  },
  {
    id: 'daily-flywheel-and-backup',
    title: 'وكيل 2: عجلة الطلبات والنسخ الاحتياطي',
    schedule: 'يومياً 8:00 ص القاهرة (0 6 * * *)',
    desc: 'يجمع عمليات البحث بدون نتائج وتبليغات المستخدمين داخل demand_backlog ويأخذ نسخة احتياطية يومية لكل أكواد الوكلاء في S3.',
  },
  {
    id: 'inbox-ai-extractor',
    title: 'وكيل 3: مستخرج صندوق الوارد الذكي (S3 Inbox + Bedrock)',
    schedule: 'كل 6 ساعات (0 */6 * * *) + فوري عند الرفع',
    desc: 'يراقب مجلد S3 inbox/ لأي محادثات واتساب أو ملفات CSV للموردين، يحذف الأرقام الشخصية، ويستخرج البدائل عبر AWS Bedrock Nova Lite للمراجعة البشرية.',
  },
  {
    id: 'weekly-public-harvester',
    title: 'وكيل 4: جامع البيانات العامة (NHTSA vPIC + OpenEV)',
    schedule: 'أسبوعياً الأحد 4:00 ص القاهرة (0 2 * * 0)',
    desc: 'يحدّث مواصفات موديلات مصر والسيارات الكهربائية/الهايبرد من المصادر الرسمية المفتوحة ويؤرشفها في S3 Bronze وقاعدة carzbot_v2.',
  },
  {
    id: 'egypt-web-harvester',
    title: 'وكيل 5: جامع المنتديات والمواقع المصرية (NileMotors + ContactCars + 4 RSS)',
    schedule: 'كل يومين 5:00 ص القاهرة (0 3 */2 * *)',
    desc: 'يجمع الموديلات الجديدة في مصر من ContactCars وموضوعات الصيانة وقطع الغيار والأعطال من 18+ قسم بمنتدى نايل موتورز و4 نشرات سيارات مصرية (عالم السيارات · EgyptAutomotive · ArabGT · NileMotors).',
  },
  {
    id: 'ai-enrichment-agent',
    title: 'وكيل 6: الذكاء الاصطناعي للترجمة والربط التبادلي وإغلاق النواقص',
    schedule: 'يومياً 4:30 ص القاهرة (30 2 * * *)',
    desc: 'يملأ أي قطعة ناقصها ترجمة مصرية عبر Bedrock ويخزنها للأبد في S3، يكتشف التوافقات التبادلية المشتركة عبر العائلات الـ 18 تلقائياً، ويغلق النواقص التي تمت تغطيتها.',
  },
] as const;

type CreatorTab = 'family' | 'vehicle' | 'part' | 'alias' | 'diagnostic';

export function AgentsConsole() {
  const [data, setData] = useState<AgentsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyAgent, setBusyAgent] = useState<string | null>(null);
  const [toast, setToast] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  // S3 Inbox Upload state
  const [inboxFile, setInboxFile] = useState('egypt-mechanic-notes.txt');
  const [inboxContent, setInboxContent] = useState('');
  const [uploadingInbox, setUploadingInbox] = useState(false);

  // Zero-Code Dynamic Creator state
  const [tab, setTab] = useState<CreatorTab>('family');
  const [savingDynamic, setSavingDynamic] = useState(false);

  const [famForm, setFamForm] = useState({
    slug: '',
    nameEn: '',
    nameAr: '',
    parentCompany: '',
    brands: '',
    modelsPreview: '',
  });
  const [vehForm, setVehForm] = useState({
    familySlug: 'hyundai-kia',
    brandEn: '',
    modelEn: '',
    modelAr: '',
    yearsLabel: '2020–2026',
    engineCode: '',
    powertrain: 'ice' as 'ice' | 'hybrid' | 'phev' | 'ev',
    egyptPopularity: 88,
  });
  const [partForm, setPartForm] = useState({
    familySlug: 'hyundai-kia',
    category: 'oil_filter',
    nameAr: '',
    nameEn: '',
    oemNumber: '',
    aftermarketBrand: 'MANN-FILTER',
    aftermarketMpn: '',
    vehicleBrand: '',
    vehicleModel: '',
    yearsLabel: '2020–2026',
    specs: '',
    safetySensitive: false,
  });
  const [aliasForm, setAliasForm] = useState({
    aliasKind: 'model' as 'brand' | 'model' | 'synonym_group',
    canonicalKey: '',
    aliasValue: '',
    familySlug: '',
  });
  const [diagForm, setDiagForm] = useState({
    id: '',
    pattern: '',
    symptomAr: '',
    symptomEn: '',
    causeCategory: 'brake_pad',
    causeTitleAr: '',
    causeWhyAr: '',
    tipAr: '',
  });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/agents', { cache: 'no-store' });
      if (res.ok) {
        setData((await res.json()) as AgentsPayload);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetch('/api/admin/agents', { cache: 'no-store' })
      .then((res) => (res.ok ? (res.json() as Promise<AgentsPayload>) : null))
      .then((json) => {
        if (active && json) setData(json);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function triggerAgent(agentId: string) {
    setBusyAgent(agentId);
    setToast(null);
    try {
      const res = await fetch('/api/admin/agents', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'trigger_agent', agent: agentId }),
      });
      const out = (await res.json().catch(() => ({}))) as { ok?: boolean; status?: string; error?: string };
      if (!res.ok || !out.ok) {
        setToast({ kind: 'err', text: out.error || 'تعذر تشغيل الوكيل' });
      } else {
        setToast({
          kind: 'ok',
          text:
            out.status === 'already_running'
              ? `الوكيل (${agentId}) قيد التشغيل بالفعل — حدّث الصفحة بعد ثوانٍ.`
              : `تم جدولة تشغيل الوكيل (${agentId}) على خادم Oracle بنجاح!`,
        });
        setTimeout(() => void load(), 4500);
      }
    } finally {
      setBusyAgent(null);
    }
  }

  async function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 400_000) {
      setToast({ kind: 'err', text: 'حجم الملف كبير جداً — يفضل ملف حتى 400KB (أو قسم الشات لجزأين).' });
      return;
    }
    const text = await file.text();
    setInboxFile(file.name);
    setInboxContent(text.slice(0, 78_000));
    setToast({ kind: 'ok', text: `تم تحميل الملف (${file.name}) جاهز للرفع والاستخراج الذكي!` });
  }

  async function handleInboxUpload(e: React.FormEvent) {
    e.preventDefault();
    if (!inboxContent.trim()) return;
    setUploadingInbox(true);
    setToast(null);
    try {
      const res = await fetch('/api/admin/agents', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'upload_inbox',
          filename: inboxFile.trim() || 'notes.txt',
          content: inboxContent.trim(),
          triggerNow: true,
        }),
      });
      const out = (await res.json().catch(() => ({}))) as { ok?: boolean; s3Key?: string; error?: string };
      if (!res.ok || !out.ok) {
        setToast({ kind: 'err', text: out.error || 'فشل الرفع إلى S3 Inbox' });
      } else {
        setToast({
          kind: 'ok',
          text: `تم رفع الملف إلى AWS S3 (${out.s3Key}) وتشغيل وكيل الذكاء الاصطناعي فوراً! ستظهر المقترحات في صفحة مراجعة AI.`,
        });
        setInboxContent('');
        setTimeout(() => void load(), 5000);
      }
    } finally {
      setUploadingInbox(false);
    }
  }

  async function submitDynamic(payload: Record<string, unknown>, successMsg: string) {
    setSavingDynamic(true);
    setToast(null);
    try {
      const res = await fetch('/api/admin/v2-catalog', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const out = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!res.ok || !out.ok) {
        setToast({ kind: 'err', text: out.error || 'تعذر الحفظ في قاعدة البيانات الديناميكية' });
      } else {
        setToast({ kind: 'ok', text: successMsg });
        await load();
      }
    } finally {
      setSavingDynamic(false);
    }
  }

  const c = data?.counts ?? {};

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black text-slate-900">
            قاعدة البيانات الديناميكية (12 جدول) + وكلاء Oracle السحابي
          </h1>
          <p className="text-sm text-muted-foreground">
            إدارة كاملة بدون كود للعائلات والموديلات والقطع والمرادفات والأعطال — مع تشغيل ومراقبة وكلاء الجمع والاستخراج على Oracle VPS وAWS.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void load()}
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-xl border bg-white px-4 py-2 text-xs font-bold hover:bg-slate-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          تحديث الحالة الحية
        </button>
      </div>

      {toast && (
        <div
          className={`flex items-center gap-2 rounded-2xl border px-4 py-3 text-sm font-semibold ${
            toast.kind === 'ok'
              ? 'border-emerald-300 bg-emerald-50 text-emerald-900'
              : 'border-rose-300 bg-rose-50 text-rose-900'
          }`}
        >
          {toast.kind === 'ok' ? <CheckCircle2 className="h-4 w-4 shrink-0" /> : <XCircle className="h-4 w-4 shrink-0" />}
          <span>{toast.text}</span>
        </div>
      )}

      {/* 12-Table Live Dynamic DB Telemetry Strip */}
      <div className="rounded-2xl border bg-white p-4 shadow-xs">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 font-bold text-slate-900">
            <Database className="h-4 w-4 text-teal-700" />
            <span>حالة جداول Neon `carzbot_v2` الديناميكية</span>
          </div>
          <span
            className={`rounded-full px-3 py-1 text-xs font-bold ${
              data?.typesense?.ok ? 'bg-emerald-100 text-emerald-900' : 'bg-amber-100 text-amber-900'
            }`}
          >
            Typesense: {data?.typesense?.ok ? `${data.typesense.numDocuments ?? 0} وثيقة حيّة` : 'غير متصل'}
          </span>
        </div>
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:grid-cols-6">
          {[
            ['families (العائلات)', c.families],
            ['egypt_vehicles (السيارات)', c.vehicles],
            ['vehicle_aliases (المرادفات)', c.aliases],
            ['part_groups (القطع)', c.part_groups],
            ['part_numbers (الأرقام)', c.part_numbers],
            ['vehicle_fitments (التوافقات)', c.fitments],
            ['diagnostic_rules (الأعطال)', c.diagnostic_rules],
            ['curated_overrides (تعديلاتنا)', c.overrides],
            ['llm_extractions (مراجعة AI)', c.pending_extractions],
            ['demand_backlog (طلبات ناقصة)', c.open_demand],
            ['data_sources (المصادر)', c.data_sources],
            ['ingestion_runs (سجل التشغيل)', c.total_runs],
          ].map(([label, val]) => (
            <div key={String(label)} className="rounded-xl border bg-slate-50/80 p-3">
              <p className="text-[11px] font-semibold text-slate-500">{label}</p>
              <p className="mt-1 text-xl font-black text-slate-900">{Number(val ?? 0).toLocaleString('en-US')}</p>
            </div>
          ))}
        </div>
      </div>

      {/* 4 Active Oracle VPS Agents */}
      <div className="space-y-3">
        <h2 className="flex items-center gap-2 text-lg font-extrabold text-slate-900">
          <Bot className="h-5 w-5 text-teal-700" />
          وكلاء البيانات النشطين على خادم Oracle VPS (6 وكلاء — Prefect 3)
        </h2>
        <div className="grid gap-3 md:grid-cols-2">
          {ORACLE_AGENTS.map((ag) => (
            <div key={ag.id} className="flex flex-col justify-between rounded-2xl border bg-white p-4 shadow-xs">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <h3 className="text-sm font-extrabold text-slate-900">{ag.title}</h3>
                  <span className="shrink-0 rounded-full bg-teal-50 px-2.5 py-0.5 text-[11px] font-bold text-teal-800">
                    {ag.schedule}
                  </span>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-slate-600">{ag.desc}</p>
              </div>
              <div className="mt-4 flex items-center justify-between border-t pt-3">
                <code className="text-[11px] text-slate-500">{ag.id}</code>
                <button
                  type="button"
                  onClick={() => void triggerAgent(ag.id)}
                  disabled={busyAgent !== null}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#103f39] px-3.5 py-1.5 text-xs font-bold text-white hover:bg-[#145049] disabled:opacity-50"
                >
                  <Play className="h-3.5 w-3.5" />
                  {busyAgent === ag.id ? 'جاري الإرسال...' : 'تشغيل الآن'}
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* S3 Bronze Inbox Live Uploader (WhatsApp / Mechanic Notes / CSV) */}
      <form onSubmit={handleInboxUpload} className="rounded-2xl border bg-white p-5 shadow-xs space-y-3">
        <div className="flex items-center gap-2 font-extrabold text-slate-900">
          <Upload className="h-4 w-4 text-teal-700" />
          <span>إرسال محادثة واتساب أو ملف CSV موردين إلى AWS S3 Bronze Inbox (استخراج تلقائي عبر Bedrock)</span>
        </div>
        <p className="text-xs text-slate-600">
          الصق أي ملاحظات ملاك أو جدول بدائل CSV — سيحفظه النظام في `s3://carzbot-bronze-lake/inbox/`، ثم يشغّل وكيل Oracle فوراً لحذف أي أرقام شخصية واستخراج البدائل عبر AWS Bedrock لتظهر في صفحة المراجعة.
        </p>
        <div className="grid gap-3 md:grid-cols-3">
          <input
            value={inboxFile}
            onChange={(e) => setInboxFile(e.target.value)}
            placeholder="اسم الملف (مثال: jetour-group.txt أو supplier.csv)"
            className="rounded-xl border px-3 py-2 text-xs"
          />
          <label className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-teal-400 bg-teal-50/50 px-3 py-2 text-xs font-bold text-teal-900 hover:bg-teal-50">
            <Upload className="h-3.5 w-3.5" />
            <span>اختار ملف واتساب (.txt) أو شيت (.csv) من جهازك</span>
            <input type="file" accept=".txt,.csv,.json,.md" onChange={handleFileSelect} className="hidden" />
          </label>
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={uploadingInbox || inboxContent.trim().length < 12}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-800 disabled:opacity-50"
            >
              <Upload className="h-3.5 w-3.5" />
              {uploadingInbox ? 'جاري الرفع والتشغيل...' : 'رفع إلى S3 + تشغيل الاستخراج الذكي فوراً'}
            </button>
          </div>
        </div>
        <textarea
          rows={4}
          value={inboxContent}
          onChange={(e) => setInboxContent(e.target.value)}
          placeholder="مثال: بوجيهات جيتور X70 Plus بتركب عليها NGK LZKR6B-10E أو الصق منشور جروب فيسبوك / واتساب هنا..."
          className="w-full rounded-xl border p-3 text-xs"
        />
        <div className="rounded-xl border border-sky-200 bg-sky-50/70 p-3 text-xs text-sky-950">
          <strong>قناة جروبات فيسبوك/واتساب الرسمية عبر Telegram Bot (جاهزة على Oracle):</strong>{' '}
          أنشئ بوت مجاني عبر <code>@BotFather</code> واضبط Webhook على{' '}
          <code dir="ltr">https://207-211-186-51.sslip.io/internal/telegram-webhook</code> ليحوّل أي ميكانيكي أو أدمن جروب رسائل البدائل مباشرةً إلى الذكاء الاصطناعي للمراجعة بأمان وبدون حظر.
        </div>
      </form>

      {/* Zero-Code Dynamic Database Creator */}
      <div className="rounded-2xl border bg-white p-5 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-base font-extrabold text-slate-900">
            <PlusCircle className="h-4 w-4 text-teal-700" />
            إضافة مباشرة إلى قاعدة البيانات الديناميكية (بدون تعديل كود أو Deploy!)
          </h2>
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                ['family', '+ عائلة جديدة'],
                ['vehicle', '+ سيارة جديدة'],
                ['part', '+ قطعة وبديل'],
                ['alias', '+ مرادف / اسم دارج'],
                ['diagnostic', '+ قاعدة تشخيص عطل'],
              ] as const
            ).map(([k, lbl]) => (
              <button
                key={k}
                type="button"
                onClick={() => setTab(k)}
                className={`rounded-lg px-3 py-1.5 text-xs font-bold ${
                  tab === k ? 'bg-[#103f39] text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>
        </div>

        {tab === 'family' && (
          <div className="grid gap-3 md:grid-cols-3">
            <input className="rounded-xl border px-3 py-2 text-xs" placeholder="Slug إنجليزي (مثال: bmw-mini)" value={famForm.slug} onChange={e => setFamForm({ ...famForm, slug: e.target.value })} />
            <input className="rounded-xl border px-3 py-2 text-xs" placeholder="الاسم بالعربي (مثال: عائلة BMW وميني)" value={famForm.nameAr} onChange={e => setFamForm({ ...famForm, nameAr: e.target.value })} />
            <input className="rounded-xl border px-3 py-2 text-xs" placeholder="الاسم بالإنجليزي (مثال: BMW & MINI Egypt)" value={famForm.nameEn} onChange={e => setFamForm({ ...famForm, nameEn: e.target.value })} />
            <input className="rounded-xl border px-3 py-2 text-xs" placeholder="الشركة الأم / الوكيل" value={famForm.parentCompany} onChange={e => setFamForm({ ...famForm, parentCompany: e.target.value })} />
            <input className="rounded-xl border px-3 py-2 text-xs" placeholder="الماركات مفصولة بفاصلة (BMW, MINI)" value={famForm.brands} onChange={e => setFamForm({ ...famForm, brands: e.target.value })} />
            <input className="rounded-xl border px-3 py-2 text-xs" placeholder="أشهر الموديلات (318i · 320i · X1 · X3)" value={famForm.modelsPreview} onChange={e => setFamForm({ ...famForm, modelsPreview: e.target.value })} />
            <div className="md:col-span-3">
              <button
                type="button"
                disabled={savingDynamic}
                onClick={() =>
                  void submitDynamic(
                    {
                      action: 'create_family',
                      slug: famForm.slug.trim().toLowerCase(),
                      nameAr: famForm.nameAr.trim(),
                      nameEn: famForm.nameEn.trim(),
                      parentCompany: famForm.parentCompany.trim(),
                      brands: famForm.brands.split(',').map(s => s.trim()).filter(Boolean),
                      modelsPreview: famForm.modelsPreview.trim(),
                    },
                    'تم إضافة العائلة مباشرةً إلى Neon — تظهر الآن فوراً في صفحة /families!',
                  )
                }
                className="rounded-xl bg-[#103f39] px-5 py-2 text-xs font-bold text-white hover:bg-[#145049]"
              >
                حفظ العائلة في `carzbot_v2.families`
              </button>
            </div>
          </div>
        )}

        {tab === 'vehicle' && (
          <div className="grid gap-3 md:grid-cols-3">
            <input className="rounded-xl border px-3 py-2 text-xs" placeholder="Family Slug (مثال: hyundai-kia)" value={vehForm.familySlug} onChange={e => setVehForm({ ...vehForm, familySlug: e.target.value })} />
            <input className="rounded-xl border px-3 py-2 text-xs" placeholder="الماركة بالإنجليزي (Hyundai)" value={vehForm.brandEn} onChange={e => setVehForm({ ...vehForm, brandEn: e.target.value })} />
            <input className="rounded-xl border px-3 py-2 text-xs" placeholder="الموديل بالإنجليزي (Elantra CN7)" value={vehForm.modelEn} onChange={e => setVehForm({ ...vehForm, modelEn: e.target.value })} />
            <input className="rounded-xl border px-3 py-2 text-xs" placeholder="الموديل بالعربي (النترا CN7)" value={vehForm.modelAr} onChange={e => setVehForm({ ...vehForm, modelAr: e.target.value })} />
            <input className="rounded-xl border px-3 py-2 text-xs" placeholder="سنوات الموديل (2021–2026)" value={vehForm.yearsLabel} onChange={e => setVehForm({ ...vehForm, yearsLabel: e.target.value })} />
            <select className="rounded-xl border px-3 py-2 text-xs" value={vehForm.powertrain} onChange={e => setVehForm({ ...vehForm, powertrain: e.target.value as typeof vehForm.powertrain })}>
              <option value="ice">بنزين (ICE)</option>
              <option value="hybrid">هايبرد (Hybrid)</option>
              <option value="phev">بلج-إن هايبرد (PHEV)</option>
              <option value="ev">كهرباء (EV)</option>
            </select>
            <div className="md:col-span-3">
              <button
                type="button"
                disabled={savingDynamic}
                onClick={() =>
                  void submitDynamic(
                    { action: 'create_vehicle', ...vehForm, soldInEgypt: true },
                    'تم حفظ السيارة في `carzbot_v2.egypt_vehicles` — اضغط تشغيل وكيل 1 لمزامنتها في البحث!',
                  )
                }
                className="rounded-xl bg-[#103f39] px-5 py-2 text-xs font-bold text-white hover:bg-[#145049]"
              >
                حفظ السيارة في `carzbot_v2.egypt_vehicles`
              </button>
            </div>
          </div>
        )}

        {tab === 'part' && (
          <div className="grid gap-3 md:grid-cols-3">
            <input className="rounded-xl border px-3 py-2 text-xs" placeholder="Family Slug (مثال: vgv)" value={partForm.familySlug} onChange={e => setPartForm({ ...partForm, familySlug: e.target.value })} />
            <input className="rounded-xl border px-3 py-2 text-xs" placeholder="الفئة (oil_filter / brake_pad / spark_plug)" value={partForm.category} onChange={e => setPartForm({ ...partForm, category: e.target.value })} />
            <input className="rounded-xl border px-3 py-2 text-xs" placeholder="اسم القطعة بالعربي" value={partForm.nameAr} onChange={e => setPartForm({ ...partForm, nameAr: e.target.value })} />
            <input className="rounded-xl border px-3 py-2 text-xs" placeholder="اسم القطعة بالإنجليزي" value={partForm.nameEn} onChange={e => setPartForm({ ...partForm, nameEn: e.target.value })} />
            <input className="rounded-xl border px-3 py-2 text-xs" placeholder="رقم OEM الأصلي (اختياري)" value={partForm.oemNumber} onChange={e => setPartForm({ ...partForm, oemNumber: e.target.value })} />
            <input className="rounded-xl border px-3 py-2 text-xs" placeholder="ماركة البديل (MANN-FILTER)" value={partForm.aftermarketBrand} onChange={e => setPartForm({ ...partForm, aftermarketBrand: e.target.value })} />
            <input className="rounded-xl border px-3 py-2 text-xs" placeholder="رقم البديل (W 811/80)" value={partForm.aftermarketMpn} onChange={e => setPartForm({ ...partForm, aftermarketMpn: e.target.value })} />
            <input className="rounded-xl border px-3 py-2 text-xs" placeholder="ماركة العربية (Hyundai)" value={partForm.vehicleBrand} onChange={e => setPartForm({ ...partForm, vehicleBrand: e.target.value })} />
            <input className="rounded-xl border px-3 py-2 text-xs" placeholder="موديل العربية (Elantra AD)" value={partForm.vehicleModel} onChange={e => setPartForm({ ...partForm, vehicleModel: e.target.value })} />
            <div className="md:col-span-3 flex items-center gap-4">
              <label className="flex items-center gap-2 text-xs font-semibold">
                <input type="checkbox" checked={partForm.safetySensitive} onChange={e => setPartForm({ ...partForm, safetySensitive: e.target.checked })} />
                قطعة أمان (فرامل / عفشة / توجيه)
              </label>
              <button
                type="button"
                disabled={savingDynamic}
                onClick={() =>
                  void submitDynamic(
                    { action: 'create_part', ...partForm },
                    'تم إضافة القطعة وربطها بالسيارة في Neon! اضغط تشغيل وكيل 1 لتظهر في البحث خلال 15 ثانية.',
                  )
                }
                className="rounded-xl bg-[#103f39] px-5 py-2 text-xs font-bold text-white hover:bg-[#145049]"
              >
                حفظ القطعة والبديل في `carzbot_v2`
              </button>
            </div>
          </div>
        )}

        {tab === 'alias' && (
          <div className="grid gap-3 md:grid-cols-4">
            <select className="rounded-xl border px-3 py-2 text-xs" value={aliasForm.aliasKind} onChange={e => setAliasForm({ ...aliasForm, aliasKind: e.target.value as typeof aliasForm.aliasKind })}>
              <option value="model">اسم دارج لموديل (Model Alias)</option>
              <option value="brand">اسم ماركة (Brand Alias)</option>
              <option value="synonym_group">مجموعة مرادفات Typesense</option>
            </select>
            <input className="rounded-xl border px-3 py-2 text-xs" placeholder="المفتاح القياسي (مثال: lancer أو syn_oil_filter)" value={aliasForm.canonicalKey} onChange={e => setAliasForm({ ...aliasForm, canonicalKey: e.target.value })} />
            <input className="rounded-xl border px-3 py-2 text-xs" placeholder="الاسم المصري الدارج (مثال: كريستالة أو بومة)" value={aliasForm.aliasValue} onChange={e => setAliasForm({ ...aliasForm, aliasValue: e.target.value })} />
            <input className="rounded-xl border px-3 py-2 text-xs" placeholder="Family Slug (اختياري)" value={aliasForm.familySlug} onChange={e => setAliasForm({ ...aliasForm, familySlug: e.target.value })} />
            <div className="md:col-span-4">
              <button
                type="button"
                disabled={savingDynamic}
                onClick={() =>
                  void submitDynamic(
                    { action: 'create_alias', ...aliasForm },
                    'تم حفظ المرادف في `carzbot_v2.vehicle_aliases` — سيدمج تلقائياً في Typesense مع أقرب مزامنة!',
                  )
                }
                className="rounded-xl bg-[#103f39] px-5 py-2 text-xs font-bold text-white hover:bg-[#145049]"
              >
                حفظ المرادف
              </button>
            </div>
          </div>
        )}

        {tab === 'diagnostic' && (
          <div className="grid gap-3 md:grid-cols-3">
            <input className="rounded-xl border px-3 py-2 text-xs" placeholder="معرّف القاعدة (مثال: ac_fan_noise)" value={diagForm.id} onChange={e => setDiagForm({ ...diagForm, id: e.target.value })} />
            <input className="rounded-xl border px-3 py-2 text-xs" placeholder="كلمات البحث / Regex (مثال: صوت.*مروح[ةه].*تكييف)" value={diagForm.pattern} onChange={e => setDiagForm({ ...diagForm, pattern: e.target.value })} />
            <input className="rounded-xl border px-3 py-2 text-xs" placeholder="عنوان العطل بالعربي" value={diagForm.symptomAr} onChange={e => setDiagForm({ ...diagForm, symptomAr: e.target.value })} />
            <input className="rounded-xl border px-3 py-2 text-xs" placeholder="عنوان العطل بالإنجليزي" value={diagForm.symptomEn} onChange={e => setDiagForm({ ...diagForm, symptomEn: e.target.value })} />
            <input className="rounded-xl border px-3 py-2 text-xs" placeholder="فئة القطعة المحتملة (cabin_filter / brake_pad)" value={diagForm.causeCategory} onChange={e => setDiagForm({ ...diagForm, causeCategory: e.target.value })} />
            <input className="rounded-xl border px-3 py-2 text-xs" placeholder="اسم السبب بالعربي (مثال: بلاور التكييف)" value={diagForm.causeTitleAr} onChange={e => setDiagForm({ ...diagForm, causeTitleAr: e.target.value })} />
            <input className="rounded-xl border px-3 py-2 text-xs md:col-span-2" placeholder="الشرح المختصر للسبب" value={diagForm.causeWhyAr} onChange={e => setDiagForm({ ...diagForm, causeWhyAr: e.target.value })} />
            <input className="rounded-xl border px-3 py-2 text-xs" placeholder="نصيحة عملية سريعة" value={diagForm.tipAr} onChange={e => setDiagForm({ ...diagForm, tipAr: e.target.value })} />
            <div className="md:col-span-3">
              <button
                type="button"
                disabled={savingDynamic}
                onClick={() =>
                  void submitDynamic(
                    { action: 'create_diagnostic', ...diagForm },
                    'تم حفظ قاعدة التشخيص في `carzbot_v2.diagnostic_rules` — تعمل الآن مباشرةً في البحث الذكي خلال دقيقة!',
                  )
                }
                className="rounded-xl bg-[#103f39] px-5 py-2 text-xs font-bold text-white hover:bg-[#145049]"
              >
                حفظ قاعدة التشخيص
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Data Sources Registry */}
      <div className="rounded-2xl border bg-white p-4 shadow-xs overflow-x-auto">
        <h2 className="mb-3 text-base font-extrabold text-slate-900">سجل مصادر البيانات النشطة (`carzbot_v2.data_sources`)</h2>
        <table className="w-full text-right text-xs">
          <thead>
            <tr className="border-b text-slate-500">
              <th className="py-2 ps-2">المصدر</th>
              <th className="py-2">الوكيل</th>
              <th className="py-2">الجدول الزمني</th>
              <th className="py-2">آخر حالة</th>
              <th className="py-2">عدد السجلات</th>
              <th className="py-2">المسار / الوجهة</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {(data?.sources ?? []).map((s) => (
              <tr key={s.slug} className="hover:bg-slate-50/70">
                <td className="py-2.5 ps-2 font-bold text-slate-900">{s.name}</td>
                <td className="py-2.5"><code>{s.agent_name}</code></td>
                <td className="py-2.5 font-mono text-[11px]">{s.schedule_cron}</td>
                <td className="py-2.5">
                  <span
                    className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                      s.last_status === 'succeeded'
                        ? 'bg-emerald-100 text-emerald-900'
                        : s.last_status === 'failed'
                          ? 'bg-rose-100 text-rose-900'
                          : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    {s.last_status}
                  </span>
                </td>
                <td className="py-2.5 font-bold">{Number(s.last_records_count).toLocaleString('en-US')}</td>
                <td className="py-2.5 max-w-[260px] truncate font-mono text-[11px] text-slate-500" title={s.target_uri}>
                  {s.target_uri}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Live Oracle Agent Execution History */}
      <div className="rounded-2xl border bg-white p-4 shadow-xs overflow-x-auto">
        <h2 className="mb-3 flex items-center gap-2 text-base font-extrabold text-slate-900">
          <Activity className="h-4 w-4 text-teal-700" />
          آخر عمليات تشغيل وكلاء Oracle (`carzbot_v2.ingestion_runs`)
        </h2>
        <table className="w-full text-right text-xs">
          <thead>
            <tr className="border-b text-slate-500">
              <th className="py-2 ps-2">#</th>
              <th className="py-2">الوكيل</th>
              <th className="py-2">التشغيل</th>
              <th className="py-2">الحالة</th>
              <th className="py-2">المدة</th>
              <th className="py-2">مقروء / مكتوب / مراجعة</th>
              <th className="py-2">وقت البدء</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {(data?.runs ?? []).map((r) => (
              <tr key={r.id} className="hover:bg-slate-50/70">
                <td className="py-2 ps-2 font-mono">{r.id}</td>
                <td className="py-2 font-bold">{r.agent_name}</td>
                <td className="py-2">{r.trigger_kind}</td>
                <td className="py-2">
                  <span
                    className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                      r.status === 'succeeded'
                        ? 'bg-emerald-100 text-emerald-900'
                        : r.status === 'failed'
                          ? 'bg-rose-100 text-rose-900'
                          : 'bg-amber-100 text-amber-900'
                    }`}
                  >
                    {r.status}
                  </span>
                </td>
                <td className="py-2 font-mono">{(r.duration_ms / 1000).toFixed(1)}s</td>
                <td className="py-2 font-mono">
                  {r.records_read} / {r.records_written} / {r.records_quarantined}
                </td>
                <td className="py-2 text-slate-500">
                  {new Date(r.started_at).toLocaleString('ar-EG')}
                  {r.error_message ? <p className="text-[11px] text-rose-700 truncate max-w-[260px]">{r.error_message}</p> : null}
                </td>
              </tr>
            ))}
            {!(data?.runs?.length) && (
              <tr>
                <td colSpan={7} className="py-6 text-center text-slate-400">
                  لا توجد عمليات مسجلة بعد — اضغط تشغيل الآن على أي وكيل بالأعلى.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
