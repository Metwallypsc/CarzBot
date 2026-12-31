'use client';
import { useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  Barcode,
  CheckCircle2,
  Droplets,
  FileSearch,
  Layers,
  PackageCheck,
  Ruler,
  Search,
  ShieldCheck,
  Sparkles,
  Wrench,
} from 'lucide-react';
import { useEnglish } from '@/components/language';
import { AlternativesTable } from '@/components/alternatives-table';
import type {
  EpcFigureDetail,
  OemCompatiblesResponse,
  VinLookupResult,
} from '@/lib/search/automotive-dataset-types';

const SAMPLE_VINS = [
  { vin: '4T1B11HK0JU623819', labelAr: 'تويوتا كامري 2018 (فك حي مجاني)', labelEn: 'Toyota Camry 2018 (Free Live)' },
  { vin: 'KMHD84LF9HU123456', labelAr: 'هيونداي إلنترا 2017 (فك حي مجاني)', labelEn: 'Hyundai Elantra 2017 (Free Live)' },
  { vin: 'LZZ5ELNB0PN000001', labelAr: 'VGV صيني 2023 (عائلة CarzBot)', labelEn: 'VGV China 2023 (CarzBot Family)' },
] as const;

const SAMPLE_OEMS = [
  { num: '26300-35504', labelAr: 'فلتر زيت هيونداي/كيا/VGV', labelEn: 'Hyundai/Kia/VGV Oil Filter' },
  { num: '5Q0 819 669', labelAr: 'فلتر تكييف VW/سكودا/أودي', labelEn: 'VW/Skoda/Audi Cabin Filter' },
  { num: 'W 811/80', labelAr: 'MANN W 811/80', labelEn: 'MANN W 811/80' },
  { num: '20009413', labelAr: 'فلتر بنزين VGV', labelEn: 'VGV Fuel Filter' },
] as const;

export function VinDecoder({
  initialTab = 'vin',
  initialPart = '',
  initialOemResult = null,
}: {
  initialTab?: 'vin' | 'oem';
  initialPart?: string;
  initialOemResult?: OemCompatiblesResponse | null;
}) {
  const en = useEnglish();
  const [tab, setTab] = useState<'vin' | 'oem'>(initialTab);

  // Tab 1: VIN Decoder state
  const [vin, setVin] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<VinLookupResult | null>(null);
  const [selectedFigure, setSelectedFigure] = useState<EpcFigureDetail | null>(null);
  const [loadingFigure, setLoadingFigure] = useState(false);

  // Tab 2: AutoWiz-style OEM Cross-Reference & Store Inventory Filter state
  const [oemInput, setOemInput] = useState(initialPart);
  const [showInventoryBox, setShowInventoryBox] = useState(false);
  const [inventoryText, setInventoryText] = useState('');
  const [oemLoading, setOemLoading] = useState(false);
  const [oemError, setOemError] = useState('');
  const [oemResult, setOemResult] = useState<OemCompatiblesResponse | null>(initialOemResult);

  const cleaned = vin.trim().toUpperCase().replace(/\s+/g, '');

  async function submitVin(targetVin?: string) {
    const value = (targetVin ?? vin).trim().toUpperCase().replace(/\s+/g, '');
    if (value.length < 5) {
      setError(en ? 'Enter a valid 17-character VIN or Japanese chassis frame.' : 'أدخل رقم شاسيه صحيح (17 حرفًا ورقمًا).');
      return;
    }
    setVin(value);
    setLoading(true);
    setError('');
    setSelectedFigure(null);
    try {
      const res = await fetch('/api/vin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          vin: value,
          lang: en ? 'en' : 'ar',
          includeFluids: true,
          includeMaintenance: true,
        }),
      });
      const data = (await res.json()) as VinLookupResult & { error?: string };
      if (!res.ok) {
        setResult(null);
        setError(data.error ?? (en ? 'Could not decode this VIN.' : 'تعذر قراءة رقم الشاسيه ده.'));
        return;
      }
      setResult(data);
    } catch {
      setError(en ? 'Network error. Please try again.' : 'تعذّر الاتصال. حاول مرة أخرى.');
    } finally {
      setLoading(false);
    }
  }

  async function submitOem(targetNum?: string) {
    const value = (targetNum ?? oemInput).trim();
    if (value.length < 4) {
      setOemError(en ? 'Enter a valid OEM or aftermarket part number.' : 'أدخل رقم قطعة صحيح (4 خانات على الأقل).');
      return;
    }
    setOemInput(value);
    setOemLoading(true);
    setOemError('');
    const inventorySkus = inventoryText
      .split(/[\n,;]+/)
      .map(s => s.trim())
      .filter(s => s.length >= 2);
    try {
      const res = await fetch('/api/v1/compatibles', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          partNumber: value,
          ...(inventorySkus.length ? { inventorySkus } : {}),
        }),
      });
      const data = (await res.json()) as OemCompatiblesResponse & { error?: string };
      if (!res.ok) {
        setOemResult(null);
        setOemError(data.error ?? (en ? 'Lookup failed.' : 'تعذر فحص الرقم ده.'));
        return;
      }
      setOemResult(data);
    } catch {
      setOemError(en ? 'Network error. Please try again.' : 'تعذّر الاتصال. حاول مرة أخرى.');
    } finally {
      setOemLoading(false);
    }
  }

  async function openFigure(figureNumber: string) {
    if (!result?.epc.catalogueRegion || !result.epc.catalogueGroupCode) return;
    setLoadingFigure(true);
    try {
      const res = await fetch('/api/vin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          vin: result.vin,
          lang: en ? 'en' : 'ar',
          epcFigure: {
            region: result.epc.catalogueRegion,
            groupCode: result.epc.catalogueGroupCode,
            figureNumber,
          },
        }),
      });
      if (!res.ok) return;
      const data = (await res.json()) as { figure?: EpcFigureDetail };
      if (data.figure) setSelectedFigure(data.figure);
    } finally {
      setLoadingFigure(false);
    }
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 sm:py-12">
      <div className="text-center">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-teal-200 bg-teal-50 px-3.5 py-1 text-xs font-extrabold text-teal-900">
          <FileSearch size={14} aria-hidden />
          {en ? 'VIN Decoder & OEM Cross-Reference' : 'فك رقم الشاسيه (VIN) وفحص بدائل أرقام المصنع (OEM)'}
        </span>
        <h1 className="mt-4 text-3xl font-black tracking-tight text-slate-950 sm:text-4xl">
          {tab === 'vin'
            ? en
              ? 'Identify your exact car by VIN'
              : 'اعرف مواصفات عربيتك وقطعها برقم الشاسيه'
            : en
              ? 'Instant OEM Cross-Reference & Stock Match'
              : 'ابحث برقم القطعة (OEM) واعرف كل البدائل فوراً'}
        </h1>
        <p className="mx-auto mt-3 max-w-2xl text-sm leading-6 text-slate-600 sm:text-base">
          {tab === 'vin'
            ? en
              ? 'Decode any 17-character VIN for free using official vehicle specifications, inspect OEM catalog coverage, and jump straight to verified replacement parts.'
              : 'اكتب رقم الشاسيه (17 خانة من الرخصة أو الزجاج) لفك مواصفات عربيتك والمحرك مجاناً والدخول مباشرة على البدائل المعتمدة.'
            : en
              ? 'Enter any OEM or aftermarket part number (spaces and dashes are ignored) to get verified cross-references, dimensions, compatible cars, and optional retailer stock matching.'
              : 'اكتب أي رقم مصنع (OEM) أو رقم قطعة بديلة بدون قلق من الشرط والمسافات — هيطلع لك كل البدائل المعتمدة والمقاسات والعربيات المتوافقة في ثواني.'}
        </p>

        {/* Clean 2-Mode Switcher */}
        <div
          className="mt-6 inline-flex rounded-2xl border border-slate-200 bg-slate-100/80 p-1"
          role="tablist"
          aria-label={en ? 'Lookup mode' : 'طريقة البحث'}
        >
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'vin'}
            onClick={() => setTab('vin')}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-extrabold transition sm:text-sm ${
              tab === 'vin' ? 'bg-[#103f39] text-white shadow-xs' : 'text-slate-700 hover:text-slate-950'
            }`}
          >
            <FileSearch size={15} aria-hidden />
            {en ? 'VIN Decoder' : 'فك رقم الشاسيه (VIN)'}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'oem'}
            onClick={() => setTab('oem')}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-extrabold transition sm:text-sm ${
              tab === 'oem' ? 'bg-[#103f39] text-white shadow-xs' : 'text-slate-700 hover:text-slate-950'
            }`}
          >
            <Barcode size={15} aria-hidden />
            {en ? 'OEM Cross-Reference' : 'بدائل رقم القطعة (OEM)'}
          </button>
        </div>
      </div>

      {/* TAB 1: VIN DECODER */}
      {tab === 'vin' && (
        <>
          <form
            onSubmit={e => {
              e.preventDefault();
              void submitVin();
            }}
            className="mt-7 rounded-3xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6"
          >
            <div className="flex flex-col gap-3 sm:flex-row">
              <div className="relative flex-1">
                <input
                  dir="ltr"
                  value={vin}
                  onChange={e => setVin(e.target.value.toUpperCase())}
                  maxLength={40}
                  placeholder="4T1B11HK0JU623819"
                  aria-label={en ? '17-character VIN' : 'رقم الشاسيه 17 خانة'}
                  className="h-14 w-full rounded-2xl border border-slate-200 bg-slate-50/70 px-4 font-mono text-base font-bold tracking-wider text-slate-950 outline-none transition focus:border-teal-700 focus:bg-white"
                />
                <span
                  dir="ltr"
                  className={`pointer-events-none absolute end-3 top-1/2 -translate-y-1/2 rounded-full px-2 py-0.5 text-xs font-bold ${
                    cleaned.length === 17 ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200/80 text-slate-600'
                  }`}
                >
                  {cleaned.length}/17
                </span>
              </div>
              <button
                type="submit"
                disabled={loading || cleaned.length < 5}
                className="inline-flex h-14 shrink-0 items-center justify-center gap-2 rounded-2xl bg-[#103f39] px-7 text-sm font-extrabold text-white transition hover:bg-teal-800 disabled:opacity-60"
              >
                <Search size={17} aria-hidden />
                {loading ? (en ? 'Decoding…' : 'جاري الفحص…') : en ? 'Decode VIN' : 'فحص الشاسيه'}
              </button>
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-2 text-xs">
              <span className="font-bold text-slate-500">{en ? 'Try sample:' : 'جرّب مثال:'}</span>
              {SAMPLE_VINS.map(sample => (
                <button
                  key={sample.vin}
                  type="button"
                  onClick={() => void submitVin(sample.vin)}
                  className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 font-semibold text-slate-700 transition hover:border-teal-600 hover:bg-teal-50 hover:text-teal-950"
                >
                  {en ? sample.labelEn : sample.labelAr}
                </button>
              ))}
            </div>
          </form>

          {error && (
            <div
              role="alert"
              className="mt-5 flex items-center gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-800"
            >
              <AlertCircle size={18} className="shrink-0" aria-hidden />
              <span>{error}</span>
            </div>
          )}

          {result && (
            <div className="mt-6 space-y-5">
              <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="font-mono text-xs font-bold tracking-widest text-teal-800">
                      <bdi dir="ltr" className="font-mono">{result.vin}</bdi>
                    </p>
                    <h2 className="mt-1 text-2xl font-black text-slate-950">
                      <bdi dir="ltr" className="font-mono">
                        {[result.vehicle.make, result.vehicle.model, result.vehicle.year].filter(Boolean).join(' ') ||
                          (en ? 'Vehicle identified by WMI' : 'تم التعرف على رقم الشاسيه')}
                      </bdi>
                    </h2>
                    {result.vehicle.trim && (
                      <p className="mt-0.5 text-sm font-semibold text-slate-600">{result.vehicle.trim}</p>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {result.source === 'automotive_dataset' ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-1 text-xs font-extrabold text-emerald-800 ring-1 ring-emerald-200">
                        <Sparkles size={13} aria-hidden />
                        {en ? 'Live OEM Data (AutomotiveDataset)' : 'بيانات مصنع حية (AutomotiveDataset)'}
                      </span>
                    ) : result.source === 'nhtsa_vpic' ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-1 text-xs font-extrabold text-emerald-900 ring-1 ring-emerald-200">
                        <CheckCircle2 size={13} aria-hidden />
                        {en ? 'Free Live Spec Decode (NHTSA vPIC)' : 'فك مواصفات حي مجاني (NHTSA vPIC)'}
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-700">
                        <ShieldCheck size={13} aria-hidden />
                        {en ? 'ISO 3779 WMI Decode' : 'فك قياسي ISO 3779'}
                      </span>
                    )}
                    {result.checkDigitValid !== null && (() => {
                      const isNorthAmericanWmi = /^[123457]/.test(result.vin);
                      return (
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-bold ${
                            result.checkDigitValid
                              ? 'bg-teal-50 text-teal-900 ring-1 ring-teal-200'
                              : isNorthAmericanWmi
                                ? 'bg-amber-50 text-amber-900 ring-1 ring-amber-200'
                                : 'bg-slate-100 text-slate-700 ring-1 ring-slate-200'
                          }`}
                        >
                          <CheckCircle2 size={13} aria-hidden />
                          {result.checkDigitValid
                            ? en
                              ? 'Check Digit Verified'
                              : 'رقم التحقق صحيح'
                            : isNorthAmericanWmi
                              ? en
                                ? 'Check Digit Mismatch (Verify VIN)'
                                : 'رقم التحقق غير مطابق — راجع خانات الشاسيه'
                              : en
                                ? 'Non-NA Format (GCC/EU/CN)'
                                : 'صيغة غير أمريكية (خليجي/أوروبي/صيني)'}
                        </span>
                      );
                    })()}
                  </div>
                </div>

                {(() => {
                  const specRows = [
                    { label: en ? 'Make' : 'الماركة', value: result.vehicle.make, ltr: true },
                    { label: en ? 'Model' : 'الموديل', value: result.vehicle.model, ltr: true },
                    { label: en ? 'Model Year' : 'سنة الموديل', value: result.vehicle.year ? String(result.vehicle.year) : null, ltr: true },
                    { label: en ? 'Origin' : 'بلد التصنيع', value: result.vehicle.plantCity ? `${result.vehicle.plantCity}, ${result.vehicle.originCountry ?? ''}` : result.vehicle.originCountry, ltr: false },
                    { label: en ? 'Engine Code' : 'كود المحرك', value: result.vehicle.engine, ltr: true, mono: true },
                    { label: en ? 'Displacement' : 'سعة المحرك', value: result.vehicle.displacement, ltr: true },
                    { label: en ? 'Fuel' : 'الوقود', value: result.vehicle.fuelType, ltr: false },
                    { label: en ? 'Transmission' : 'الفتيس', value: result.vehicle.transmission, ltr: false },
                    { label: en ? 'Drive' : 'الجر', value: result.vehicle.driveType, ltr: true },
                    { label: en ? 'Body Style' : 'النمط', value: result.vehicle.bodyStyle, ltr: false },
                  ].filter((row): row is { label: string; value: string; ltr: boolean; mono?: boolean } => Boolean(row.value));
                  const colsClass =
                    specRows.length === 9 || specRows.length === 6 || specRows.length === 3
                      ? 'sm:grid-cols-3'
                      : 'sm:grid-cols-4';
                  return (
                    <dl className={`mt-5 grid grid-cols-2 gap-3 ${colsClass}`}>
                      {specRows.map(row => (
                        <div key={row.label} className="rounded-2xl border border-slate-100 bg-slate-50/70 p-3">
                          <dt className="text-[11px] font-bold text-slate-500">{row.label}</dt>
                          <dd className={`mt-0.5 text-sm font-extrabold text-slate-900 ${row.mono ? 'font-mono' : ''}`}>
                            {row.ltr ? <bdi dir="ltr" className="font-mono">{row.value}</bdi> : row.value}
                          </dd>
                        </div>
                      ))}
                    </dl>
                  );
                })()}

                <div className="mt-5 flex flex-wrap gap-2.5">
                  {result.carzbotSearchQuery && (
                    <Link
                      href={`/search?q=${encodeURIComponent(result.carzbotSearchQuery)}`}
                      className="inline-flex items-center gap-2 rounded-2xl bg-[#103f39] px-5 py-3 text-sm font-extrabold text-white transition hover:bg-teal-800"
                    >
                      <Search size={16} aria-hidden />
                      {en ? (
                        <>Search replacement parts for <bdi dir="ltr" className="font-mono">{result.carzbotSearchQuery}</bdi></>
                      ) : (
                        <>ابحث عن قطع وبدائل <bdi dir="ltr" className="font-mono">{result.carzbotSearchQuery}</bdi></>
                      )}
                    </Link>
                  )}
                  {result.carzbotFamilySlug && (
                    <Link
                      href={`/families/${result.carzbotFamilySlug}`}
                      className="inline-flex items-center gap-2 rounded-2xl border border-teal-700/30 bg-teal-50 px-5 py-3 text-sm font-extrabold text-teal-950 transition hover:bg-teal-100"
                    >
                      <Layers size={16} aria-hidden />
                      {en ? 'Open CarzBot Family Catalog' : 'افتح كتالوج العائلة الكامل في CarzBot'}
                    </Link>
                  )}
                </div>

                {!result.liveApiConfigured && result.epc.supported && (
                  <p className="mt-4 rounded-2xl border border-teal-200 bg-teal-50/60 px-4 py-3 text-xs leading-5 text-teal-950">
                    {en
                      ? 'This brand is also supported in the AutomotiveDataset OEM EPC catalog (exploded diagrams, genuine OEM part numbers, fluid capacities & maintenance schedules). Enable the live server connector to unlock full OEM diagrams.'
                      : 'الماركة دي مدعومة كمان في كتالوج AutomotiveDataset OEM EPC (المخططات المفككة وأرقام المصنع وسعات السوائل وجدول الصيانة). فعّل الربط الحي من إعدادات السيرفر لعرض المخططات الكاملة.'}
                  </p>
                )}
              </section>

              {result.epc.figures.length > 0 && (
                <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
                  <h3 className="flex items-center gap-2 text-lg font-black text-slate-950">
                    <Wrench size={18} className="text-teal-800" aria-hidden />
                    {en ? 'OEM Exploded Diagrams (EPC)' : 'المخططات الهندسية للمصنع (OEM EPC)'}
                  </h3>
                  <div className="mt-3 grid gap-2 sm:grid-cols-2">
                    {result.epc.figures.slice(0, 16).map(fig => (
                      <button
                        key={fig.figureNumber}
                        type="button"
                        onClick={() => void openFigure(fig.figureNumber)}
                        className="flex items-center justify-between rounded-2xl border border-slate-200 px-3.5 py-2.5 text-start text-sm font-semibold text-slate-800 transition hover:border-teal-600 hover:bg-teal-50/60"
                      >
                        <span className="truncate">{fig.title}</span>
                        <span dir="ltr" className="ms-2 shrink-0 font-mono text-xs text-teal-800">
                          #{fig.figureNumber}
                        </span>
                      </button>
                    ))}
                  </div>
                  {loadingFigure && (
                    <p className="mt-3 text-xs font-semibold text-slate-500">
                      {en ? 'Loading OEM diagram & part numbers…' : 'جاري تحميل المخطط وأرقام القطع…'}
                    </p>
                  )}
                  {selectedFigure && (
                    <div className="mt-4 rounded-2xl border border-teal-200 bg-teal-50/40 p-4">
                      <h4 className="font-extrabold text-slate-950">{selectedFigure.title}</h4>
                      {selectedFigure.parts.length > 0 && (
                        <div className="mt-3 overflow-x-auto">
                          <table className="w-full text-sm">
                            <thead>
                              <tr className="border-b border-teal-200 text-xs text-slate-600">
                                <th className="py-2 text-start">{en ? 'Part' : 'القطعة'}</th>
                                <th className="py-2 text-start">{en ? 'OEM Number' : 'رقم المصنع'}</th>
                                <th className="py-2 text-start">{en ? 'Fitment' : 'التطابق'}</th>
                                <th className="py-2 text-end">{en ? 'Cross-Ref' : 'البدائل'}</th>
                              </tr>
                            </thead>
                            <tbody>
                              {selectedFigure.parts.slice(0, 25).map(part => (
                                <tr key={`${part.callout ?? ''}-${part.partNumber}`} className="border-b border-slate-100">
                                  <td className="py-2 font-semibold text-slate-900">{part.name}</td>
                                  <td className="py-2 font-mono text-xs font-bold text-slate-800">
                                    <bdi dir="ltr" className="font-mono">{part.partNumber}</bdi>
                                  </td>
                                  <td className="py-2 text-xs">
                                    <span
                                      className={`rounded-full px-2 py-0.5 font-bold ${
                                        part.fitmentStatus === 'vin-confirmed'
                                          ? 'bg-emerald-100 text-emerald-900'
                                          : 'bg-slate-100 text-slate-700'
                                      }`}
                                    >
                                      {part.fitmentStatus}
                                    </span>
                                  </td>
                                  <td className="py-2 text-end">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setTab('oem');
                                        void submitOem(part.partNumber);
                                      }}
                                      className="text-xs font-extrabold text-teal-800 underline"
                                    >
                                      {en ? 'Find equivalents' : 'هات البدائل'}
                                    </button>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  )}
                </section>
              )}

              {result.fluids.length > 0 && (
                <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
                  <h3 className="flex items-center gap-2 text-lg font-black text-slate-950">
                    <Droplets size={18} className="text-teal-800" aria-hidden />
                    {en ? 'Factory Fluid Capacities & Viscosity' : 'سعات الزيوت والسوائل من المصنع'}
                  </h3>
                  <div className="mt-3 grid gap-3 sm:grid-cols-2">
                    {result.fluids.map(fluid => (
                      <div key={fluid.system} className="rounded-2xl border border-slate-100 bg-slate-50/70 p-3.5">
                        <p className="font-extrabold text-slate-950">{fluid.system}</p>
                        <p className="mt-1 text-xs text-slate-700">
                          {[fluid.viscosity, fluid.spec, fluid.capacityMetric ?? fluid.capacityImperial].filter(Boolean).join(' · ')}
                        </p>
                        {fluid.drainPlugTorque && (
                          <p className="mt-1 text-[11px] font-semibold text-teal-800">
                            {en ? 'Drain plug torque: ' : 'عزم طبة التصريف: '}
                            {fluid.drainPlugTorque}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {result.maintenance.length > 0 && (
                <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
                  <h3 className="text-lg font-black text-slate-950">
                    {en ? 'Factory Maintenance Milestones' : 'جدول الصيانة الدورية من المصنع'}
                  </h3>
                  <div className="mt-3 space-y-2.5">
                    {result.maintenance.slice(0, 6).map((m, idx) => (
                      <div key={idx} className="rounded-2xl border border-slate-100 bg-slate-50/70 p-3.5">
                        <p className="text-xs font-extrabold text-teal-900">
                          {m.mileage ? `${m.mileage.toLocaleString()} ${en ? 'mi / km' : 'كم / ميل'}` : ''}
                          {m.mileage && m.intervalMonths ? ' · ' : ''}
                          {m.intervalMonths ? `${m.intervalMonths} ${en ? 'months' : 'شهر'}` : ''}
                        </p>
                        <ul className="mt-1.5 list-disc space-y-0.5 ps-5 text-xs text-slate-700">
                          {m.items.map(task => (
                            <li key={task}>{task}</li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </div>
                </section>
              )}
            </div>
          )}
        </>
      )}

      {/* TAB 2: AUTOWIZ-STYLE OEM CROSS-REFERENCE & STORE INVENTORY FILTER */}
      {tab === 'oem' && (
        <>
          <form
            onSubmit={e => {
              e.preventDefault();
              void submitOem();
            }}
            className="mt-7 rounded-3xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6"
          >
            <div className="flex flex-col gap-3 sm:flex-row">
              <input
                dir="ltr"
                value={oemInput}
                onChange={e => setOemInput(e.target.value)}
                maxLength={64}
                placeholder="26300-35504 · 5Q0 819 669 · W 811/80"
                aria-label={en ? 'OEM or aftermarket part number' : 'رقم المصنع أو القطعة البديلة'}
                className="h-14 flex-1 rounded-2xl border border-slate-200 bg-slate-50/70 px-4 font-mono text-base font-bold text-slate-950 outline-none transition focus:border-teal-700 focus:bg-white"
              />
              <button
                type="submit"
                disabled={oemLoading || oemInput.trim().length < 4}
                className="inline-flex h-14 shrink-0 items-center justify-center gap-2 rounded-2xl bg-[#103f39] px-7 text-sm font-extrabold text-white transition hover:bg-teal-800 disabled:opacity-60"
              >
                <Search size={17} aria-hidden />
                {oemLoading ? (en ? 'Matching…' : 'جاري الفحص…') : en ? 'Find Compatibles' : 'ابحث عن البدائل'}
              </button>
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-2 text-xs">
              <span className="font-bold text-slate-500">{en ? 'Try OEM:' : 'جرّب رقم:'}</span>
              {SAMPLE_OEMS.map(sample => (
                <button
                  key={sample.num}
                  type="button"
                  onClick={() => void submitOem(sample.num)}
                  className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 font-semibold text-slate-700 transition hover:border-teal-600 hover:bg-teal-50 hover:text-teal-950"
                >
                  <bdi dir="ltr" className="font-mono font-bold">
                    {sample.num}
                  </bdi>{' '}
                  · {en ? sample.labelEn : sample.labelAr}
                </button>
              ))}
            </div>

            {/* AutoWiz-inspired Retailer Inventory Filter (B2B Stock Matching) */}
            <div className="mt-4 border-t border-slate-100 pt-3">
              <button
                type="button"
                onClick={() => setShowInventoryBox(!showInventoryBox)}
                className="inline-flex items-center gap-1.5 text-xs font-extrabold text-teal-800 hover:text-teal-950"
              >
                <PackageCheck size={14} aria-hidden />
                {showInventoryBox
                  ? en
                    ? 'Hide store inventory stock filter'
                    : 'إخفاء فلتر مخزون المحل (للتجار)'
                  : en
                    ? 'Retailer / Workshop mode: Match against your own shelf stock SKUs'
                    : 'وضع التجار والورش: طابق البدائل مع أرقام مخزون محلك'}
              </button>
              {showInventoryBox && (
                <div className="mt-2.5">
                  <textarea
                    dir="ltr"
                    rows={2}
                    value={inventoryText}
                    onChange={e => setInventoryText(e.target.value)}
                    placeholder="W 811/80, 51334, CUK 26 009, 20009413"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 font-mono text-xs text-slate-900 outline-none focus:border-teal-700 focus:bg-white"
                  />
                  <p className="mt-1 text-[11px] text-slate-500">
                    {en
                      ? 'Paste your stocked SKUs (comma or line separated). CarzBot highlights which equivalent numbers you already carry in stock.'
                      : 'اكتب أو الصق أرقام القطع المتوفرة عندك في المخزن (مفصولة بفاصلة أو سطر) عشان نحددلك فوراً القطع الموجودة على الرف.'}
                  </p>
                </div>
              )}
            </div>
          </form>

          {oemError && (
            <div
              role="alert"
              className="mt-5 flex items-center gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-800"
            >
              <AlertCircle size={18} className="shrink-0" aria-hidden />
              <span>{oemError}</span>
            </div>
          )}

          {oemResult && (
            <div className="mt-6 space-y-5">
              {!oemResult.found ? (
                <div className="rounded-3xl border border-slate-200 bg-white p-8 text-center">
                  <p className="text-base font-extrabold text-slate-900">
                    {en ? (
                      <>No verified cross-reference found yet for &ldquo;<bdi dir="ltr" className="font-mono">{oemResult.query}</bdi>&rdquo;.</>
                    ) : (
                      <>لم نجد بديل موثّق للرقم &laquo;<bdi dir="ltr" className="font-mono">{oemResult.query}</bdi>&raquo; حتى الآن.</>
                    )}
                  </p>
                  <p className="mt-1.5 text-xs text-slate-600">
                    {en
                      ? 'Try searching by car brand & model on the home page instead — you do not need an OEM number to use CarzBot.'
                      : 'تقدر تبحث باسم العربية والقطعة من الصفحة الرئيسية مباشرة — في CarzBot مش لازم تحفظ رقم المصنع.'}
                  </p>
                  <Link
                    href={`/search?q=${encodeURIComponent(oemResult.query)}`}
                    className="mt-4 inline-flex items-center gap-2 rounded-2xl bg-[#103f39] px-5 py-2.5 text-xs font-extrabold text-white"
                  >
                    <Search size={14} aria-hidden />
                    {en ? 'Try Full Search' : 'جرّب البحث الشامل'}
                  </Link>
                </div>
              ) : (
                <>
                  {/* PartWiz-style Structured Part Summary */}
                  <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <p className="font-mono text-xs font-bold text-teal-800">
                          <bdi dir="ltr" className="font-mono">{oemResult.query}</bdi> · <bdi dir="ltr" className="font-mono">{oemResult.responseTimeMs} ms</bdi>
                        </p>
                        <h2 className="mt-1 text-2xl font-black text-slate-950">
                          {en ? oemResult.partNameEn ?? oemResult.query : oemResult.partNameAr ?? oemResult.query}
                        </h2>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {oemResult.dimensionsMm && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-800">
                            <Ruler size={13} aria-hidden />
                            <bdi dir="ltr" className="font-mono">{oemResult.dimensionsMm.join(' × ')} mm</bdi>
                          </span>
                        )}
                        {oemResult.inventoryFilter.active && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-3 py-1 text-xs font-extrabold text-emerald-900">
                            <PackageCheck size={13} aria-hidden />
                            {en
                              ? `${oemResult.inventoryFilter.matchedSkus.length} in your stock`
                              : `${oemResult.inventoryFilter.matchedSkus.length} متوفر في مخزونك`}
                          </span>
                        )}
                      </div>
                    </div>

                    {oemResult.inventoryFilter.active && (
                      <div className="mt-4 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-3.5 text-xs text-emerald-950">
                        {oemResult.inventoryFilter.matchedSkus.length > 0 ? (
                          <>
                            <strong>{en ? 'Matched SKUs in your store inventory: ' : 'القطع المتوفرة حالياً في مخزونك: '}</strong>
                            <span dir="ltr" className="font-mono font-bold">
                              {oemResult.inventoryFilter.matchedSkus.join(' · ')}
                            </span>
                          </>
                        ) : (
                          <span>
                            {en
                              ? `None of your ${oemResult.inventoryFilter.suppliedSkus} entered SKUs match this part (${oemResult.aftermarketEquivalents.length} equivalents available to source).`
                              : `مفيش تطابق في الـ ${oemResult.inventoryFilter.suppliedSkus} قطعة اللي أدخلتها (${oemResult.aftermarketEquivalents.length} بديل معتمد ممكن توفره).`}
                          </span>
                        )}
                      </div>
                    )}

                    {/* Verified Aftermarket Equivalents */}
                    {oemResult.aftermarketEquivalents.length > 0 && (
                      <div className="mt-5">
                        <h3 className="text-sm font-extrabold text-slate-900">
                          {en
                            ? `Verified Aftermarket Equivalents (${oemResult.aftermarketEquivalents.length})`
                            : `البدائل المعتمدة من المصانع (${oemResult.aftermarketEquivalents.length})`}
                        </h3>
                        <div className="mt-2.5 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                          {oemResult.aftermarketEquivalents.map(eq => (
                            <div
                              key={`${eq.brand}-${eq.normalized}`}
                              className={`flex items-center justify-between rounded-2xl border px-3.5 py-2.5 text-xs ${
                                eq.inRetailerStock
                                  ? 'border-emerald-400 bg-emerald-50/70'
                                  : 'border-slate-200 bg-slate-50/60'
                              }`}
                            >
                              <div>
                                <p className="font-bold text-slate-500">
                                  <bdi dir="ltr" className="font-mono">{eq.brand}</bdi>
                                </p>
                                <p className="font-mono text-sm font-black text-slate-950">
                                  <bdi dir="ltr" className="font-mono">{eq.mpn}</bdi>
                                </p>
                              </div>
                              {eq.inRetailerStock && (
                                <span className="rounded-full bg-emerald-600 px-2 py-0.5 text-[10px] font-extrabold text-white">
                                  {en ? 'In stock' : 'في مخزونك'}
                                </span>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* OE-to-OE Cross-References / Supersessions */}
                    {oemResult.oeCrossReferences.length > 0 && (
                      <div className="mt-5">
                        <h3 className="text-sm font-extrabold text-slate-900">
                          {en
                            ? `Linked OEM Numbers & Cross-References (${oemResult.oeCrossReferences.length})`
                            : `أرقام المصنع المرتبطة والمُحدثة (${oemResult.oeCrossReferences.length})`}
                        </h3>
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {oemResult.oeCrossReferences.map(oe => (
                            <span
                              key={`${oe.issuer}-${oe.normalized}`}
                              className="inline-flex items-center gap-1.5 rounded-xl border border-teal-200 bg-teal-50/70 px-2.5 py-1 text-xs font-bold text-teal-950"
                            >
                              <bdi dir="ltr" className="text-[10px] font-extrabold text-teal-700">{oe.issuer}</bdi>
                              <bdi dir="ltr" className="font-mono">{oe.number}</bdi>
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Compatible Vehicles 3-column table (what AutoWiz does NOT have!) */}
                    {oemResult.compatibleVehicles.length > 0 && (
                      <div className="mt-5">
                        <AlternativesTable
                          rows={oemResult.compatibleVehicles.map(v => ({
                            brand: v.brand,
                            model: v.model,
                            year: v.years,
                          }))}
                          initialLimit={10}
                        />
                      </div>
                    )}
                  </section>
                </>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
