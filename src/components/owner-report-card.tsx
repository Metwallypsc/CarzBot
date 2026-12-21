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
      {/* Compact header: Part Photo + Part Name + tiny community pill */}
      <div className="flex items-center gap-3.5 text-start">
        <PartVisual
          category={report.photoCategory}
          label={en ? report.nameEn : report.nameAr}
          size="sm"
        />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <h3 className="text-lg font-black text-slate-950">
              {en ? report.nameEn : report.nameAr}
            </h3>
            <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-bold text-amber-950">
              <Users size={11} aria-hidden />
              {en ? 'Owner report' : 'تجربة ملاك'}
            </span>
          </div>
        </div>
      </div>

      {/* Direct 3-column table: Brand | Model | Status */}
      <div className="mt-3.5 overflow-hidden rounded-2xl border border-amber-200/80 bg-white">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-start text-sm">
            <thead>
              <tr className="border-b border-amber-100 bg-amber-50/70 text-xs font-extrabold text-amber-950">
                <th scope="col" className="px-3.5 py-2 text-start">
                  {en ? 'Brand' : 'البراند'}
                </th>
                <th scope="col" className="px-3.5 py-2 text-start">
                  {en ? 'Model' : 'الموديل'}
                </th>
                <th scope="col" className="px-3.5 py-2 text-start">
                  {en ? 'Status' : 'الحالة'}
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
                  <td className="px-3.5 py-2 font-extrabold text-slate-900">
                    <bdi dir="ltr">{alt.brand}</bdi>
                  </td>
                  <td className="px-3.5 py-2 font-semibold text-slate-800">
                    <bdi>{alt.model}</bdi>
                    {alt.years && alt.years !== '—' && (
                      <span className="ms-1.5 text-xs font-normal text-slate-500">
                        (<bdi dir="ltr">{alt.years}</bdi>)
                      </span>
                    )}
                  </td>
                  <td className="px-3.5 py-2">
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

      {/* ONE clean dropdown for summary, caution, reference numbers & notes */}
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
              ? 'Hide notes'
              : 'إخفاء التفاصيل'
            : en
              ? 'More info & owner notes'
              : 'معلومات أكتر وملاحظات الملاك'}
          {showDetails ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
        </button>

        {showDetails && (
          <div className="cb-fade-up mt-3 space-y-2.5 rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4 text-xs">
            <p className="leading-5 text-slate-700">{en ? report.summaryEn : report.summaryAr}</p>
            <p
              role="note"
              className="flex items-start gap-2 rounded-xl bg-amber-50/90 px-3 py-2 leading-5 text-amber-950"
            >
              {report.safetySensitive ? (
                <ShieldAlert size={14} className="mt-0.5 shrink-0 text-red-700" aria-hidden />
              ) : (
                <AlertTriangle size={14} className="mt-0.5 shrink-0 text-amber-700" aria-hidden />
              )}
              <span>{en ? report.cautionEn : report.cautionAr}</span>
            </p>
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
