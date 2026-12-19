"use client";
import { useState } from 'react';
import { AlertTriangle, ChevronDown, ChevronUp, ShieldAlert, Users, Wrench } from 'lucide-react';
import { useEnglish } from './language';
import { PartVisual } from './part-visual';
import type { OwnerReport, OwnerReportStatus } from '@/lib/search/families/types';

function statusBadgeClass(status: OwnerReportStatus): string {
  switch (status) {
    case 'reported_install':
      return 'border-emerald-200 bg-emerald-50 text-emerald-900';
    case 'reported_mismatch':
      return 'border-red-300 bg-red-50 text-red-900';
    case 'mixed_feedback':
    case 'conditional':
      return 'border-amber-300 bg-amber-50 text-amber-950';
    default:
      return 'border-slate-200 bg-slate-50 text-slate-700';
  }
}

export function OwnerReportCard({ report }: { report: OwnerReport }) {
  const en = useEnglish();
  const [showDetails, setShowDetails] = useState(false);

  return (
    <article
      id={'owner-' + report.id}
      className="cb-card cb-fade-up min-w-0 rounded-3xl border border-amber-200/90 bg-white p-5 shadow-xs sm:p-6"
    >
      {/* Header: Studio Part Photo + Part Name + Clear Community Badge */}
      <div className="flex flex-col items-center gap-4 text-center sm:flex-row sm:text-start">
        <PartVisual
          category={report.photoCategory}
          label={en ? report.nameEn : report.nameAr}
          size="md"
        />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center justify-center gap-1.5 sm:justify-start">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-[11px] font-bold text-amber-950">
              <Users size={12} aria-hidden />
              {en
                ? 'Egypt Owners Group Report · Unverified by Dealer'
                : 'تجربة ملاك جروب VGV مصر · غير موثّق رسمياً'}
            </span>
            {report.safetySensitive && (
              <span className="inline-flex items-center gap-1 rounded-full bg-red-50 px-2.5 py-1 text-[11px] font-bold text-red-800">
                <ShieldAlert size={12} aria-hidden />
                {en ? 'Safety check required' : 'قطعة أمان · طابق المقاس'}
              </span>
            )}
          </div>
          <h3 className="mt-2 text-lg font-black text-slate-950 sm:text-xl">
            {en ? report.nameEn : report.nameAr}
          </h3>
          <p className="mt-1 text-xs leading-6 text-slate-600">
            {en ? report.summaryEn : report.summaryAr}
          </p>
        </div>
      </div>

      {/* Clean 3-column table: Brand | Model | Owner Experience Status */}
      <div className="mt-4 overflow-hidden rounded-2xl border border-amber-200/80 bg-white">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-start text-sm">
            <thead>
              <tr className="border-b border-amber-100 bg-amber-50/70 text-xs font-extrabold text-amber-950">
                <th scope="col" className="px-4 py-2.5 text-start">
                  {en ? 'Brand' : 'البراند'}
                </th>
                <th scope="col" className="px-4 py-2.5 text-start">
                  {en ? 'Model / Spec' : 'الموديل'}
                </th>
                <th scope="col" className="px-4 py-2.5 text-start">
                  {en ? 'Group Feedback' : 'حالة التجربة في الجروب'}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {report.alternatives.map((alt, i) => (
                <tr
                  key={`${alt.brand}:${alt.model}:${i}`}
                  className={
                    alt.status === 'reported_mismatch'
                      ? 'bg-red-50/40'
                      : 'transition-colors hover:bg-amber-50/30'
                  }
                >
                  <td className="px-4 py-2.5 font-extrabold text-slate-900">
                    <bdi dir="ltr">{alt.brand}</bdi>
                  </td>
                  <td className="px-4 py-2.5 font-semibold text-slate-800">
                    <bdi>{alt.model}</bdi>
                    {alt.years && alt.years !== '—' && (
                      <span className="ms-1.5 text-xs font-normal text-slate-500">
                        (<bdi dir="ltr">{alt.years}</bdi>)
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-2.5">
                    <span
                      className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${statusBadgeClass(alt.status)}`}
                    >
                      {en ? alt.statusEn : alt.statusAr}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Clear Verification Caution */}
      <p
        role="note"
        className="mt-3 flex items-start gap-2 rounded-2xl bg-amber-50/80 px-3.5 py-2.5 text-xs leading-6 text-amber-950"
      >
        <AlertTriangle size={15} className="mt-0.5 shrink-0 text-amber-700" aria-hidden />
        <span>{en ? report.cautionEn : report.cautionAr}</span>
      </p>

      {/* Collapsed Mechanic Notes & Reference Numbers */}
      <div className="mt-3 border-t border-slate-100 pt-3">
        <button
          type="button"
          aria-expanded={showDetails}
          onClick={() => setShowDetails(!showDetails)}
          className="cb-pill inline-flex items-center gap-1.5 rounded-xl bg-slate-100/90 px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-amber-50 hover:text-amber-950"
        >
          <Wrench size={13} aria-hidden />
          {showDetails
            ? en
              ? 'Hide detailed group notes'
              : 'إخفاء تفاصيل وملاحظات الجروب'
            : en
              ? 'Show detailed notes & mentioned numbers'
              : 'عرض تفاصيل الملاحظات والأرقام المذكورة'}
          {showDetails ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
        </button>

        {showDetails && (
          <div className="cb-fade-up mt-3 space-y-2.5 rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4 text-xs">
            {report.partRefs.length > 0 && (
              <div className="space-y-1">
                <p className="font-extrabold text-slate-800">
                  {en ? 'Referenced Numbers / Specs:' : 'أرقام ومقاسات مذكورة:'}
                </p>
                {report.partRefs.map((ref, idx) => (
                  <p key={idx} className="rounded-lg bg-white px-3 py-1.5 font-mono text-slate-700">
                    <bdi>{ref}</bdi>
                  </p>
                ))}
              </div>
            )}
            <div className="space-y-1.5">
              <p className="font-extrabold text-slate-800">
                {en ? 'Notes per Option:' : 'ملاحظات كل بديل:'}
              </p>
              {report.alternatives.map((alt, idx) => (
                <p key={idx} className="rounded-lg bg-white px-3 py-2 leading-5 text-slate-700">
                  <strong className="text-slate-900">
                    <bdi dir="ltr">{alt.brand}</bdi> {alt.model}:
                  </strong>{' '}
                  {en ? alt.noteEn : alt.noteAr}
                </p>
              ))}
            </div>
          </div>
        )}
      </div>
    </article>
  );
}
