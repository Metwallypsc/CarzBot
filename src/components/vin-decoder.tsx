'use client';
import { useState } from 'react';
import Link from 'next/link';
import {
  CheckCircle2,
  Droplets,
  FileSearch,
  Layers,
  Search,
  ShieldCheck,
  Sparkles,
  Wrench,
  AlertCircle,
} from 'lucide-react';
import { useEnglish } from '@/components/language';
import type { EpcFigureDetail, VinLookupResult } from '@/lib/search/automotive-dataset-types';

const SAMPLE_VINS = [
  { vin: '4T1B11HK0JU623819', labelAr: 'تويوتا كامري 2018 (EPC مدعوم)', labelEn: 'Toyota Camry 2018 (EPC ready)' },
  { vin: 'KMHD84LF9HU123456', labelAr: 'هيونداي 2017 (EPC مدعوم)', labelEn: 'Hyundai 2017 (EPC ready)' },
  { vin: 'LZZ5ELNB0PN000001', labelAr: 'VGV صيني 2023 (عائلة CarzBot)', labelEn: 'VGV China 2023 (CarzBot Family)' },
] as const;

export function VinDecoder() {
  const en = useEnglish();
  const [vin, setVin] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<VinLookupResult | null>(null);
  const [selectedFigure, setSelectedFigure] = useState<EpcFigureDetail | null>(null);
  const [loadingFigure, setLoadingFigure] = useState(false);

  const cleaned = vin.trim().toUpperCase().replace(/\s+/g, '');

  async function submit(targetVin?: string) {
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
          {en ? 'VIN Decoder & OEM Parts Lookup' : 'فك رقم الشاسيه (VIN) والبحث بأرقام المصنع'}
        </span>
        <h1 className="mt-4 text-3xl font-black tracking-tight text-slate-950 sm:text-4xl">
          {en ? 'Identify your exact car by VIN' : 'اعرف مواصفات عربيتك وقطعها برقم الشاسيه'}
        </h1>
        <p className="mx-auto mt-3 max-w-2xl text-sm leading-6 text-slate-600 sm:text-base">
          {en
            ? 'Enter the 17-character VIN from your license or windshield. CarzBot identifies the manufacturer, model year, OEM catalogue coverage, and jumps straight to compatible replacement parts.'
            : 'اكتب رقم الشاسيه (17 خانة من رخصة العربية أو الزجاج الأمامي) عشان تعرف المصنع وسنة الصنع وتغطية كتالوج OEM وتدور على البدائل في CarzBot بضغطة واحدة.'}
        </p>
      </div>

      <form
        onSubmit={e => {
          e.preventDefault();
          void submit();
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
              placeholder="4T1B11HK5JU623819"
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
              onClick={() => void submit(sample.vin)}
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
          {/* Primary Vehicle Identity Card */}
          <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p dir="ltr" className="font-mono text-xs font-bold tracking-widest text-teal-800">
                  {result.vin}
                </p>
                <h2 className="mt-1 text-2xl font-black text-slate-950">
                  {[result.vehicle.make, result.vehicle.model, result.vehicle.year].filter(Boolean).join(' ') ||
                    (en ? 'Vehicle identified by WMI' : 'تم التعرف على رقم الشاسيه')}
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
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-700">
                    <ShieldCheck size={13} aria-hidden />
                    {en ? 'ISO 3779 WMI Decode' : 'فك قياسي ISO 3779'}
                  </span>
                )}
                {result.checkDigitValid !== null && (
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-bold ${
                      result.checkDigitValid
                        ? 'bg-teal-50 text-teal-900 ring-1 ring-teal-200'
                        : 'bg-amber-50 text-amber-900 ring-1 ring-amber-200'
                    }`}
                  >
                    <CheckCircle2 size={13} aria-hidden />
                    {result.checkDigitValid
                      ? en
                        ? 'Check Digit Verified'
                        : 'رقم التحقق صحيح'
                      : en
                        ? 'Non-NA Format (GCC/EU/CN)'
                        : 'صيغة غير أمريكية (خليجي/أوروبي/صيني)'}
                  </span>
                )}
              </div>
            </div>

            <dl className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[
                { label: en ? 'Make' : 'الماركة', value: result.vehicle.make },
                { label: en ? 'Model' : 'الموديل', value: result.vehicle.model },
                { label: en ? 'Model Year' : 'سنة الموديل', value: result.vehicle.year ? String(result.vehicle.year) : null },
                { label: en ? 'Origin' : 'بلد التصنيع', value: result.vehicle.originCountry },
                { label: en ? 'Engine' : 'المحرك', value: result.vehicle.engine ?? result.vehicle.displacement },
                { label: en ? 'Fuel' : 'الوقود', value: result.vehicle.fuelType },
                { label: en ? 'Transmission' : 'الفتيس', value: result.vehicle.transmission },
                { label: en ? 'Drive' : 'الجر', value: result.vehicle.driveType },
              ]
                .filter(row => row.value)
                .map(row => (
                  <div key={row.label} className="rounded-2xl border border-slate-100 bg-slate-50/70 p-3">
                    <dt className="text-[11px] font-bold text-slate-500">{row.label}</dt>
                    <dd className="mt-0.5 text-sm font-extrabold text-slate-900">{row.value}</dd>
                  </div>
                ))}
            </dl>

            {/* Action buttons into CarzBot Search & Families */}
            <div className="mt-5 flex flex-wrap gap-2.5">
              {result.carzbotSearchQuery && (
                <Link
                  href={`/search?q=${encodeURIComponent(result.carzbotSearchQuery)}`}
                  className="inline-flex items-center gap-2 rounded-2xl bg-[#103f39] px-5 py-3 text-sm font-extrabold text-white transition hover:bg-teal-800"
                >
                  <Search size={16} aria-hidden />
                  {en
                    ? `Search replacement parts for ${result.carzbotSearchQuery}`
                    : `ابحث عن قطع وبدائل ${result.carzbotSearchQuery}`}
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
                  ? 'This brand is supported in the AutomotiveDataset OEM EPC catalog (exploded diagrams, genuine OEM part numbers, fluid capacities & maintenance schedules). Enable the live server connector to unlock full factory build records.'
                  : 'الماركة دي مدعومة في كتالوج AutomotiveDataset OEM EPC (المخططات المفككة وأرقام المصنع وسعات السوائل وجدول الصيانة). فعّل الربط الحي من إعدادات السيرفر لعرض بيانات المصنع الكاملة.'}
              </p>
            )}
          </section>

          {/* Live OEM EPC Figures (when AutomotiveDataset API key is active) */}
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
                            <th className="py-2 text-end">{en ? 'Find Equivalents' : 'بدائل CarzBot'}</th>
                          </tr>
                        </thead>
                        <tbody>
                          {selectedFigure.parts.slice(0, 25).map(part => (
                            <tr key={`${part.callout ?? ''}-${part.partNumber}`} className="border-b border-slate-100">
                              <td className="py-2 font-semibold text-slate-900">{part.name}</td>
                              <td dir="ltr" className="py-2 font-mono text-xs font-bold text-slate-800">
                                {part.partNumber}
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
                                <Link
                                  href={`/search?q=${encodeURIComponent(part.partNumber)}`}
                                  className="text-xs font-extrabold text-teal-800 underline"
                                >
                                  {en ? 'Search' : 'ابحث عن بديل'}
                                </Link>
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

          {/* Live Fluids & Capacities */}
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

          {/* Live Maintenance Schedule */}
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
    </div>
  );
}
