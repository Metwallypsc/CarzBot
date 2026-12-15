"use client";
import {ReferenceList} from './oe-reference-list';
import {TechnicalComparison} from './technical-comparison';
import {RegionalParts,ServiceSpecs} from './regional-parts';
import {CommunityConnections,ConnectedCars,NumberConnections,otherCarNames} from './part-connections';
import {YearPicker,changeQueryYear,removeQueryYear} from './vehicle-year';
import {RelatedVehicles,vehicleLabel} from './related-vehicles';
import {useEnglish,useText} from "@/components/language";
import { LocalOffers } from './local-offers';
import {FilterGuide,FilterIllustration} from './filter-guide';
import { PartPhoto } from './part-photo';
import { ModelPhoto, VehicleContext, VehicleChoices } from './vehicle-context';
import Link from 'next/link';
import { useRef, useState } from 'react';
import {ArrowDown} from 'lucide-react';
import { CATEGORY, applicationPower, type Intent } from '@/lib/search/intent';
import type { SearchHit } from '@/lib/search/research-preview';
import type { ExternalEvidence } from '@/lib/search/external-parts';
import type { CommunityGroup } from '@/lib/search/community';
import { ResultFeedback, type Vote } from '@/components/result-feedback';

export type ModelOption = { id: number; label: string };

import { SearchEntry } from './search-entry';

type CachedSearch = { votes?: Record<string, Vote>; query: string; hits: SearchHit[]; intent: Intent | null; remaining: number | null; externalEvidence: ExternalEvidence[]; community: CommunityGroup[]; eventId: string | null };

function Chip({ children }: { children: React.ReactNode }) {
  return <span className="rounded-full bg-slate-100 px-3 py-1.5 text-sm text-slate-800" dir="auto">{children}</span>;
}

function ResultSkeleton() {
  const t=useText();

  return (
    <div role="status" aria-live="polite" className="mt-8 space-y-3">
      <p className="text-center text-sm text-slate-500">{t("بنراجع القطع وتطبيقاتها…")}</p>
      {[0, 1].map(i => <div key={i} className="h-28 animate-pulse rounded-2xl border border-slate-100 bg-slate-50" />)}
    </div>
  );
}

function CatalogCard({ hit, eventId, initialVote,compare,year,comparison }: {comparison?:Intent["compareWith"];year?:number|null;compare?:(name:string,year:number)=>void; initialVote?: Vote; hit: SearchHit; eventId: string | null }) {
  const t=useText();

  const en=useEnglish();
  if(hit.numberComparison)return (
    <article className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-6">
      <h3 className="text-lg font-bold">{t(hit.name)} · <bdi>{hit.mpn}</bdi></h3>
      <NumberConnections links={hit.numberComparison} comparison/>
      {eventId&&<ResultFeedback initialVote={initialVote} key={eventId+hit.id} eventId={eventId} resultId={hit.id}/>}
    </article>
  );
  if(hit.scopeEvidence==='community_oil'){
    const evidence=Array.from(new Set(hit.applications.map(a=>[a.brand,a.model,'·',a.qualifier].join(' '))));
    return (
      <article className="rounded-2xl border border-sky-200 bg-white p-4 shadow-sm sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-bold">{t(hit.name)} · <bdi>{hit.manufacturer} {hit.mpn}</bdi></h3>
          <span className="rounded-full bg-sky-50 px-3 py-1 text-xs text-sky-900">{t("بيانات مجتمع غير مؤكدة")}</span>
        </div>
        <ul className="mt-3 space-y-1 text-sm text-slate-700">{evidence.map(e=><li dir="ltr" className="rounded-lg bg-slate-50 px-3 py-2 text-start" key={e}>{e}</li>)}</ul>
        <p className="mt-3 text-xs leading-6 text-amber-900">{t(hit.scopeWarning??'')} <a className="underline" href={hit.applications[0].source} target="_blank" rel="noreferrer">OilSpec Commons</a></p>
        {eventId&&<ResultFeedback initialVote={initialVote} key={eventId+hit.id} eventId={eventId} resultId={hit.id}/>}
      </article>
    );
  }
  const vehicles = Array.from(new Set(hit.applications.map(a => vehicleLabel(String(a.brand??''),String(a.model??'')).trim()).filter(Boolean)));
  const badge = hit.supplierSource ? (hit.applications.length ? (en?'Supplier listing · unconfirmed':'قائمة مورد · غير مؤكدة') : (en?'Number only · no vehicle listed':'رقم فقط · بدون موديل')) : hit.scopeEvidence==='supplier_listed_number'||hit.scopeEvidence==='supplier_title_reference'?t("رقم مورد · بدون سنة أو محرك"):hit.scopeEvidence==='manufacturer_product_number'?t("نشرة الشركة · موديل فقط"):hit.scopeEvidence==='dealer_part_number'?t("كتالوج إم جي مصر · المحرك غير محدد"):hit.scopeEvidence==='regional_catalog_number'?t("كتالوج إقليمي · غير مؤكد"):hit.scopeEvidence==='supplier_catalog_reference'?t("قائمة مورد · غير مؤكدة"):hit.scopeEvidence === 'supplier_catalogue_listing' ? t("قائمة مورد بحثية — غير مؤكدة") : hit.status === 'research' ? t("مرجع بحثي — التوافق غير مؤكد") : (en?'Catalog listing · Fit unconfirmed':'مرجع كتالوج · التركيب غير مؤكد');
  return (
    <article id={'result-'+hit.id} tabIndex={-1} className="min-w-0 cb-result scroll-mt-6 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-2 motion-safe:duration-300 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex items-center gap-3">
          {hit.category.endsWith('_filter')&&<div className="h-14 w-20 rounded-xl bg-slate-50" title={en?'Filter type illustration':'رسم توضيحي لنوع الفلتر'}><FilterIllustration category={hit.category}/></div>}
          <h3 className="text-xl font-extrabold text-slate-950"><Link href={`/parts/${encodeURIComponent(hit.id)}`} className="hover:underline">{t(hit.name)}</Link></h3>
        </div>
        <span className={`rounded-full px-2.5 py-1 text-xs ${hit.status === 'research' ? 'bg-amber-50 text-amber-900' : 'bg-teal-50 text-teal-900'}`}>{badge}</span>
      </div>
      {hit.supplierSource ? <div className="mt-3 flex flex-wrap items-center gap-3 text-sm font-semibold">
        <bdi dir="ltr" className="rounded-lg bg-teal-50 px-3 py-1.5 text-teal-950">{hit.mpn}</bdi>
        <a href={hit.supplierSource} target="_blank" rel="noopener noreferrer" className="text-teal-800 underline underline-offset-4">
          <bdi>{hit.supplier}</bdi> · {en?'View source':'راجع المصدر'} ↗
        </a>
      </div> : (hit.manufacturer || hit.supplier) && (
        <p className="mt-1 text-sm font-semibold text-teal-800">
          {hit.manufacturer?<bdi>{hit.manufacturer}</bdi>:<>{t("المورد المذكور في المصدر:")} {hit.supplier}</>}
        </p>
      )}
      {comparison&&<p className="mt-2 flex flex-wrap items-center gap-2 text-sm font-bold text-teal-950">{en?'Shared part number':'رقم القطعة المشترك'} <bdi dir="ltr" className="rounded-lg bg-teal-900 px-3 py-1 text-white">{hit.mpn}</bdi></p>}
      {hit.applications.some(a=>a.market==='RU'||a.market==='CN')&&<p className="mt-2 text-xs font-semibold text-slate-700">
       {hit.applications.some(a=>a.market==='RU')?(en?'Russian catalog · Check the power rating':'كتالوج روسيا · راجع قدرة المحرك'):(en?'Chinese catalog · Check the engine variant':'كتالوج الصين · راجع نسخة المحرك')}
      </p>}
      {hit.status==='published'&&!comparison&&<p className="mt-2"><bdi dir="ltr" className="inline-block rounded-lg bg-teal-900 px-3 py-1 text-sm font-bold text-white">{hit.mpn}</bdi></p>}
      <PartPhoto maker={hit.manufacturer} mpn={hit.mpn}/>
      {hit.status==='published'&&<ReferenceList hit={hit}/>}
      {hit.status==='published'&&!hit.applications.length&&<p className="mt-2 text-sm text-amber-900">{en?'Number reference only. No vehicle application on file.':'مرجع رقم فقط. مفيش موديل مؤكد للمنتج ده.'}</p>}
      {hit.description && <p className="mt-1 text-sm text-slate-500" dir="ltr">{hit.description}</p>}
      {vehicles.length > 0 && !year && !comparison && (
        <div className="mt-3">
          <p className="mb-1 text-xs text-slate-500">{t("مذكورة في المصدر مع:")}</p>
          <div className="flex flex-wrap gap-1.5">{vehicles.slice(0,8).map(v => <span key={v} className="rounded-md bg-slate-50 px-2 py-1 text-xs text-slate-700" dir="auto">{v}</span>)}{vehicles.length>8&&<span>+{vehicles.length-8}</span>}</div>
        </div>
      )}
      {hit.applications.length>0&&!hit.applications.every(a=>a.engine_code&&a.production_from)&&<div className="mt-3 flex flex-wrap gap-2 text-xs" aria-label={t("حدود الدليل")}>
       {[[t("المحرك"),hit.applications.every(a=>a.engine_code)],[t("السنة"),hit.applications.every(a=>a.production_from||a.model_year)],[t("السوق المصري"),hit.applications.every(a=>a.market==='Egypt_listing')]].map(([field,known])=>
         <span key={String(field)} className={known?'rounded-lg bg-teal-50 px-2.5 py-1.5 text-teal-900':'rounded-lg bg-slate-100 px-2.5 py-1.5 text-slate-600'}>{field} {known?t("مذكور"):t("غير محدد")}</span>)}
      </div>}
      {year&&!comparison&&hit.applications.some(a=>String(a.model).includes(' / '))&&<p className="mt-2 text-xs leading-5 text-slate-600">
        {en?'Catalog model heading':'اسم الموديل في الكتالوج'} · <bdi>{vehicles.join(' · ')}</bdi>
      </p>}
      {hit.applications.some(a=>a.model_year)&&<div className="mt-3 flex flex-wrap gap-2 text-sm">
        {hit.applications.filter(a=>a.model_year).map((a,i)=><span key={i} className="rounded-lg bg-teal-50 px-3 py-2 text-teal-950">
          <bdi>{String(a.brand)} {String(a.model)}</bdi> {t("· موديل")} {a.model_year} {!!a.qualifier&&<bdi>{String(a.qualifier)}</bdi>}
        </span>)}
      </div>}
      {hit.applications.some(a=>a.engine_code||a.production_from) && (
        <div data-applications className="mt-3 space-y-1 text-xs text-slate-700">
          {hit.applications.filter(a=>a.engine_code||a.production_from).slice(0,comparison?50:6).map((a,index)=>(
            <p key={index} className="flex flex-wrap gap-x-3 gap-y-1 rounded-lg bg-slate-50 px-3 py-2">
              {(year||vehicles.length>1||comparison) && <bdi className="font-bold text-slate-950">{vehicleLabel(String(a.brand),String(a.model))} {a.requestedYear??(!comparison?year:null)}</bdi>}
              {a.generation&&<span>{t("الجيل")} <bdi dir="ltr">{a.generation}</bdi></span>}
              {!!a.qualifier && <bdi dir="ltr">{String(a.qualifier)}</bdi>}
              {!!a.engine_code && <span>{t("المحرك")} <bdi dir="ltr" className="font-semibold">{String(a.engine_code)}</bdi></span>}
              {!!a.production_from && <span>{t("إنتاج من")} <bdi dir="ltr" className="whitespace-nowrap">{String(a.production_from)}</bdi>{a.production_to ? <> {t("إلى")} <bdi dir="ltr" className="whitespace-nowrap">{String(a.production_to)}</bdi></> : t(" · النهاية غير محددة")}</span>}
            </p>
          ))}
        </div>
      )}
      {hit.applications.filter(a=>a.qualifier&&!a.engine_code&&!a.production_from).map((a,i)=><p key={i} className="mt-2 text-xs text-slate-600"><bdi>{String(a.model)} · {String(a.qualifier)}</bdi></p>)}
      {!comparison&&year&&hit.applications.some(a=>a.production_from&&!a.production_to&&!a.model_year)&&<p className="mt-2 text-xs leading-5 text-amber-900">
        {en?'The catalog gives a start date only. It does not confirm the exact model year':'الكتالوج بيذكر بداية الإنتاج فقط، ومش بيأكد سنة الموديل'} <bdi>{year}</bdi>.
      </p>}
      {comparison&&hit.applications.some(a=>a.production_from&&!a.production_to)&&<p className="mt-2 text-xs leading-5 text-amber-900">{en?'Years above are your selections. An open production period does not confirm a specific model year.':'السنين المعروضة هي اختيارك. تاريخ بداية الإنتاج لوحده مش تأكيد لسنة الموديل.'}</p>}
      {!!hit.related?.length&&<RelatedVehicles rows={hit.related} mpn={hit.mpn} supplierListing={!!hit.supplierSource} compare={hit.supplierSource?undefined:compare}/>}

      {hit.numberLinks&&<NumberConnections links={hit.numberLinks}/>}
      {!!hit.shared?.length && (
        <details className="mt-3 rounded-xl bg-teal-50 p-3 text-sm text-teal-950">
          <summary className="cursor-pointer font-bold">{t("منتجات بمرجع مشترك · البديل غير مؤكد")} ({new Set(hit.shared.map(r=>r.id)).size})</summary>
          {hit.shared.map(r=><p key={r.id+r.issuer} className="mt-1 break-words"><Link href={`/parts/${encodeURIComponent(r.id)}`} className="underline"><bdi>{r.maker} {r.mpn}</bdi></Link> · <bdi>{r.issuer} {r.oe}</bdi>{r.id.startsWith('research:')&&<span className="text-amber-900">{en?' · Research only':' · مرجع بحثي'}</span>}</p>)}
        </details>
      )}
      {hit.scopeWarning && <p className="mt-3 rounded-lg bg-amber-50 p-3 text-xs leading-6 text-amber-900" role="note">{t(hit.scopeWarning??'')}</p>}
      {!hit.supplierSource&&hit.status!=='published'&&<details className="mt-3 text-xs text-slate-500">
        <summary className="cursor-pointer">{t(hit.identifierLabel)}</summary>
        {comparison?<p className="mt-1">{en?'Both applications list the same manufacturer and part number. Open the details for the source records.':'المصدر بيذكر نفس الشركة ونفس رقم القطعة للعربيتين. افتح التفاصيل لمراجعة السجلات.'}</p>:<p className="mt-1 text-start" dir="ltr">{hit.mpn}</p>}
      </details>}
      {!hit.supplierSource && hit.status === 'research' && !hit.related?.length && <p className="mt-2 text-xs text-slate-500">{t("راجع المحرك وسوق السيارة في المصدر قبل أي قرار تركيب.")}</p>}
      <Link className="mt-4 inline-flex rounded-lg border border-slate-200 px-4 py-2 text-sm font-bold text-[#123e3a] hover:bg-slate-50" href={`/parts/${encodeURIComponent(hit.id)}`}>{t("التفاصيل والقطع المرتبطة")}</Link>
      {!!hit.offers?.length&&<LocalOffers offers={hit.offers}/>}
      {eventId && <ResultFeedback initialVote={initialVote} key={`${eventId}:${hit.id}`} eventId={eventId} resultId={hit.id} />}
    </article>
  );
}

function CommunityCard({ group, eventId, initialVote }: { initialVote?: Vote; group: CommunityGroup; eventId: string | null }) {
  const t=useText();

  return (
    <article className="min-w-0 rounded-2xl border border-sky-200 bg-sky-50/40 p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <h3 className="text-lg font-bold text-slate-950">{t(group.label)}</h3>
        <span className="rounded-full bg-sky-100 px-2.5 py-1 text-xs text-sky-900">{t("تقارير مجتمع — غير مؤكدة")}</span>
      </div>
      <p className="mt-2 text-sm text-slate-700">{group.reportCount} {group.reportCount === 1 ? t("تقرير") : t("تقارير")} {t("من مجموعة ملّاك.")} {t(group.vehicleScope)}.</p>
      <ul className="mt-3 flex flex-wrap gap-1.5" aria-label={t("أنواع التقارير")}>
        {group.evidence.map(e => <li key={e.type} className="rounded-md bg-white px-2 py-1 text-xs text-slate-700">{t(e.label)} · {e.count}</li>)}
      </ul>
      {group.safetySensitive ? (
        <p className="mt-3 rounded-lg bg-red-50 p-3 text-xs leading-6 text-red-900" role="note">{t("قطعة مرتبطة بالأمان. تفاصيل القطع المقترحة من الأعضاء غير معروضة لأنها غير موثقة، ولا تعتمد عليها في التركيب. راجع الكتالوج المعتمد أو فني مختص.")}</p>
      ) : group.candidates.length > 0 && (
        <div className="mt-3">
          <p className="mb-1 text-xs text-slate-500">{t("قطع/عربيات ذكرها الأعضاء (كلام أعضاء، مش توافق مؤكد):")}</p>
          <ul className="space-y-1 text-sm text-slate-800">{group.candidates.map(c => <li key={`${c.brand}${c.model}`} dir="auto">{c.brand} {c.model} <span className="text-xs text-slate-500">— {c.types.map(t).join(' · ')}</span></li>)}</ul>
        </div>
      )}
      {group.hasConflict && <p className="mt-3 rounded-lg bg-amber-50 p-3 text-xs leading-6 text-amber-900" role="note">{t("فيه تقارير متعارضة أو مشاكل مُبلَّغ عنها. التقارير دي ليست توصية تركيب.")}</p>}
      {eventId && <ResultFeedback initialVote={initialVote} key={`${eventId}:${group.id}`} eventId={eventId} resultId={group.id} />}
    </article>
  );
}

export function PartsSearch({ home = false, initialModelId, initialQuery = '', restored = null }: { restored?: CachedSearch | null; home?: boolean; models?: ModelOption[]; initialModelId?: number; initialQuery?: string }) {
  const t=useText();

  const en=useEnglish();
  const cached = restored;
  const pending = useRef<{ text: string; requestId: string } | null>(null);
  const [q, setQ] = useState(initialQuery);
  const [term, setTerm] = useState('');
  const [hits, setHits] = useState<SearchHit[]>([]);
  const [community, setCommunity] = useState<CommunityGroup[]>([]);
  const [eventId, setEventId] = useState<string | null>(null);
  const [externalEvidence, setExternalEvidence] = useState<ExternalEvidence[]>([]);
  const [intent, setIntent] = useState<Intent | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [remaining, setRemaining] = useState<number | null>(null);
  const [locked, setLocked] = useState(false);
  const [clarification, setClarification] = useState('');
  const [selectedPart,setSelectedPart]=useState('');
  const [connectedCar,setConnectedCar]=useState('');
  const [engineChoice, setEngineChoice] = useState('');
  const [cacheDismissed, setCacheDismissed] = useState(false);

  const showCached = !!cached && !cacheDismissed && !term && cached.query === initialQuery && q === initialQuery;
  const allHits = showCached ? cached.hits : hits;
  const [chosenCode,chosenPower]=engineChoice.split(' ');
  const engineHits = engineChoice ? allHits.flatMap(hit => {
    const applications = hit.applications.filter(a => String(a.engine_code ?? '').split(/[;,/\s]+/).includes(chosenCode)&&(!chosenPower||applicationPower(a.qualifier)===Number(chosenPower)));
    return applications.length ? [{...hit, applications}] : [];
  }) : allHits;
  const displayIntent = showCached ? cached.intent : intent;
  const modelRefs=engineChoice?[]:displayIntent?.regional??[];
  const parts=[...new Set([...engineHits.map(hit=>hit.category),...modelRefs.map(r=>r.category)])];
  const scopedHits=selectedPart?engineHits.filter(hit=>hit.category===selectedPart):engineHits;
  const displayHits=connectedCar?scopedHits.filter(h=>otherCarNames(h).includes(connectedCar)).map(h=>({
    ...h,related:h.related?.filter(r=>vehicleLabel(r.brand,r.model)===connectedCar)
  })):scopedHits;
  const displayEvidence = showCached ? cached.externalEvidence : externalEvidence;
  const displayCommunity = showCached ? cached.community : community;
  const displayTerm = showCached ? cached.query : term;
  const displayEventId = showCached ? cached.eventId : eventId;
  const effectiveRemaining = remaining ?? (showCached ? cached.remaining : null);
  const isLocked = locked || effectiveRemaining === 0;

  async function run(queryOverride?: string) {
    const text = (queryOverride ?? q).trim();
    if (!text || busy || locked || effectiveRemaining === 0) return;
    if (queryOverride !== undefined) setQ(queryOverride);
    setCacheDismissed(true); setBusy(true); setError(''); setTerm(''); setHits([]); setCommunity([]); setEventId(null);
    setExternalEvidence([]); setIntent(null); setClarification(''); setEngineChoice(''); setConnectedCar(''); setSelectedPart('');
    try {
      if (pending.current?.text !== text) pending.current = { text, requestId: crypto.randomUUID() };
      const requestId = pending.current.requestId;
      const send = () => fetch('/api/search', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ q: text, requestId, ...(initialModelId ? { modelId: initialModelId } : {}) }) });
      let response = await send();
      if (response.status === 428) response = await send();
      const data = await response.json();
      if (typeof data.remaining === 'number') setRemaining(data.remaining);
      if (response.status === 401) { setLocked(true); return; }
      if (!response.ok) { setError(data.error ?? t("تعذّر البحث حاليًا.")); return; }
      const next: CachedSearch = {
        query: text,
        hits: data.hits ?? [],
        externalEvidence: data.externalEvidence ?? [],
        community: data.community ?? [],
        intent: data.intent ?? null,
        remaining: typeof data.remaining === 'number' ? data.remaining : null,
        eventId: typeof data.eventId === 'string' ? data.eventId : null,
      };
      setHits(next.hits); setExternalEvidence(next.externalEvidence); setCommunity(next.community); setIntent(next.intent); setEventId(next.eventId); setTerm(text);
      pending.current = null;
      if (!initialModelId) window.history.replaceState(null, '', `/search?q=${encodeURIComponent(text)}`);
    } catch (e) {
      console.error('Search request failed', e);
      setError(t("تعذّر الاتصال. حاول مرة أخرى."));
    } finally {
      setBusy(false);
    }
  }

  const engineOptions = [...new Set(allHits.flatMap(hit => hit.applications.flatMap(a => String(a.engine_code ?? '').split(/[;,/\s]+/)).filter(Boolean)))];
  const references=displayHits.filter(h=>h.scopeEvidence==='regional_model').map(h=>({
    id:h.id,mpn:h.mpn,category:h.category,manuals:h.manuals,qualifier:String(h.applications[0]?.qualifier??''),
    models:[...new Set([...h.applications,...(h.related??[])].map(a=>String(a.model)))],
    eventId:displayEventId,vote:showCached?cached.votes?.[h.id]:undefined
  }));
  const regional=engineChoice?[]:connectedCar?references:[...references,...modelRefs.filter(r=>!selectedPart||selectedPart===r.category)];
  const undatedOnly=regional.length>0&&displayHits.length===references.length;
  const specs=engineChoice||connectedCar||selectedPart?[]:displayIntent?.serviceSpecs??[];
  const leads=engineChoice||connectedCar?[]:(displayIntent?.supplierReferences??[]).filter(r=>!selectedPart||r.category===selectedPart);
  const engines=connectedCar||selectedPart?[]:(displayIntent?.engineRecords??[]).filter(r=>!chosenCode||r.code===chosenCode&&(!chosenPower||r.kw===Number(chosenPower)));
  const noResults = !engines.length && !leads.length && !specs.length && !regional.length && !displayIntent?.chooseFilter && (displayIntent?.requestedYears?.length??0)<2 && !displayHits.length && !displayCommunity.length && !displayEvidence.length && !isLocked && !displayIntent?.clarification;
  const chips = displayIntent ? [!displayIntent.vehicleInfo&&!displayIntent.compareWith&&displayIntent.brand, !displayIntent.vehicleInfo&&!displayIntent.compareWith&&displayIntent.model ? displayIntent.model.replace(/\b[a-z]/g, c => c.toUpperCase()) : null, !displayIntent.vehicleInfo&&!displayIntent.compareWith&&displayIntent.year, displayIntent.generation, displayIntent.engineHint,displayIntent.side==='left'?t("شمال"):displayIntent.side==='right'?t("يمين"):null, displayIntent.category ? t(CATEGORY[displayIntent.category]?.label??displayIntent.category) : null].filter(Boolean) : [];

  const refinement=[!displayIntent?.engineCode&&chosenCode,!displayIntent?.powerKw&&chosenPower&&chosenPower+' kW'].filter(Boolean).join(' ');
  const yearTerm=[displayTerm,refinement,selectedPart&&CATEGORY[selectedPart]?.label].filter(Boolean).join(' ');
  const variants=new Map<string,string>();
  if(displayIntent?.brand==='VGV'&&displayIntent.model&&!displayIntent.compareWith){
    for(const a of allHits.flatMap(hit=>hit.applications)){
      const code=String(a.engine_code??'');
      const kw=applicationPower(a.qualifier);
      const litres=String(a.qualifier).match(/\d+\.\d/)?.[0];
      if(!code||!kw)continue;
      variants.set(code+' '+kw+' kW',[code,litres&&litres+' L',kw+' kW'].filter(Boolean).join(' · '));
    }
  }
  const shortcuts=displayIntent?.vehicleInfo&&displayIntent.year
    ?displayHits.filter(h=>h.status==='published'&&h.category.endsWith('_filter')&&h.mpn&&h.applications.length)
    :[];
  const quick=shortcuts.length?shortcuts.slice(0,4):
    displayHits.length===1&&displayIntent?.vehicleInfo&&displayIntent.year
    ?displayHits.filter(h=>h.category.endsWith('_filter')&&h.mpn&&h.applications.length&&!h.numberComparison&&h.scopeEvidence!=='community_oil'):[];
  const vehicleSearch=displayIntent?.vehicleInfo&&displayIntent.category&&!displayIntent.unresolvedVehicle&&
    !displayIntent.engineHint&&!displayIntent.powerKw&&!displayIntent.engineCode&&!displayIntent.generation&&!displayIntent.exactNumber&&!displayIntent.side
    ?[vehicleLabel(displayIntent.vehicleInfo.brand,displayIntent.vehicleInfo.model),displayIntent.year].filter(Boolean).join(' '):null;

  return (
    <section className={`mx-auto w-full min-w-0 max-w-[850px] px-5 ${home && !displayTerm && !busy ? 'cb-hero pt-[clamp(55px,13vh,145px)] pb-20' : 'py-4 sm:py-8'}`}>
      {home && !displayTerm && !busy && (
        <div className="mb-9 text-center motion-safe:animate-in motion-safe:fade-in motion-safe:duration-500">
          <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-teal-100 bg-white px-3.5 py-1.5 text-xs font-bold text-teal-800"><span className="h-2 w-2 rounded-full bg-teal-600 ring-4 ring-teal-50"/>{t("بحث ومقارنة قطع الغيار")}</div>
          <h1 className="text-[clamp(2.1rem,5.4vw,4.2rem)] font-black leading-tight tracking-tight text-slate-950">{t("ابحث عن قطعة")} <span className="text-[#17695f]">{t("عربيتك")}</span></h1>
          <p className="mt-4 text-base leading-8 text-slate-500">{t("اكتب اسم القطعة وموديل العربية وسنة الصنع، أو ابحث برقم القطعة.")}</p>
        </div>
      )}
      <SearchEntry value={q} change={setQ} run={()=>void run()} disabled={busy||isLocked} busy={busy} home={home&&!displayTerm&&!busy}/>

      {effectiveRemaining !== null && !isLocked && <p className="mt-3 text-center text-xs text-slate-500">{t("المتبقي:")} {effectiveRemaining} {t("من 3 عمليات بحث مجانية")}</p>}
      {isLocked && (
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4">
          <p className="text-sm">{t("سجّل الدخول لإكمال البحث.")}</p>
          <Link className="rounded-xl bg-slate-950 px-5 py-2 text-sm text-white" href={q.trim() ? `/login?q=${encodeURIComponent(q.trim())}` : "/login"}>{t("تسجيل الدخول")}</Link>
        </div>
      )}
      {error && (
        <div role="alert" className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          <p>{t(error)}</p>
          <button type="button" onClick={() => void run(q)} className="rounded-lg border border-red-300 bg-white px-3 py-1.5 font-bold">{t("حاول تاني")}</button>
        </div>
      )}
      {busy && <ResultSkeleton />}

      {displayTerm && (
        <section className="mt-6 space-y-4" aria-live="polite">
          <h2 className="flex items-center gap-3 text-xl font-extrabold">{t("نتائج البحث")}{!!displayHits.length&&<span className="rounded-full bg-teal-50 px-3 py-1 text-sm font-semibold text-teal-900">{displayHits.length}</span>}</h2>
          {displayTerm!==q.trim() && <p className="break-words text-sm text-slate-600">{displayTerm}</p>}
          {chips.length > 0 && !(quick.length&&chips.length===1&&displayIntent?.category) && <div className="flex flex-wrap gap-2" aria-label={t("ما فهمناه من البحث")}>{chips.map((x, i) => <Chip key={i}>{x}</Chip>)}</div>}
          {variants.size>1&&(
            <div className="rounded-xl border bg-white p-4 text-sm">
             <p className="font-bold">{en?'Which engine do you have?':'موتور عربيتك إيه؟'}</p>
             <p className="my-2 text-xs leading-6 text-slate-600">{en?'Match the code and power rating. A single engine code can have multiple versions.':'اختار الكود والقدرة مع بعض. نفس الكود ممكن يكون ليه أكتر من نسخة.'}</p>
             <div className="flex flex-wrap gap-2">
              {['',...variants.keys()].map(code=><button key={code} type="button" aria-pressed={engineChoice===code} className="min-h-11 rounded-xl border px-3 font-bold text-teal-950 aria-pressed:bg-teal-900 aria-pressed:text-white"
                onClick={()=>{setEngineChoice(code);setSelectedPart('');setConnectedCar('');}}>
                {code?<bdi dir="ltr">{variants.get(code)}</bdi>:en?'All':'الكل'}
              </button>)}
             </div>
            </div>
          )}
          {quick.length>0&&<div className="overflow-hidden rounded-2xl border border-teal-200 bg-white">
            <div className="divide-y divide-teal-100">
              {quick.map(hit=>{
                const variants=Array.from(new Set(hit.applications.map(a=>[a.qualifier,a.engine_code].filter(Boolean).join(' · ')).filter(Boolean)));
                const options=hit.related?.filter(r=>r.brand!==displayIntent?.brand&&r.engine&&r.from)??[];
                const sameYear=options.filter(r=>Number(r.from?.slice(0,4))<=Number(displayIntent?.year)&&(!r.to||Number(r.to.slice(0,4))>=Number(displayIntent?.year)));
                const linked=sameYear.find(r=>hit.applications.some(a=>a.engine_code===r.engine))??sameYear[0]??options[0];
                return <button type="button" key={hit.id} className="flex w-full items-center gap-3 p-3 text-start transition hover:bg-teal-50 focus-visible:bg-teal-50"
                  onClick={()=>{
                    const card=document.getElementById('result-'+hit.id);
                    card?.focus({preventScroll:true});
                    card?.scrollIntoView({block:'start'});
                  }}>
                  <span className="h-11 w-14 shrink-0 sm:h-14 sm:w-20"><FilterIllustration category={hit.category}/></span>
                  <span className="min-w-0 flex-1 space-y-1">
                    <span className="block text-xs font-semibold text-slate-600">{t(hit.name)} · <bdi>{hit.manufacturer||hit.supplier}</bdi></span>
                    <bdi dir="ltr" className="block break-words text-lg font-extrabold leading-6 text-teal-950">{hit.mpn}</bdi>
                    {variants.length>0&&<span className="block break-words text-xs leading-5 text-slate-700">{variants.length===1?<bdi dir="ltr">{variants[0]}</bdi>:en?variants.length+' engine variants':variants.length+' اختيارات للمحرك'}</span>}
                    {linked&&<span className="block text-xs leading-5 text-teal-800">{en?'Also listed for ':'مذكور كمان مع '}<bdi>{vehicleLabel(linked.brand,linked.model)}</bdi> {en?'from':'من'} <bdi dir="ltr" className="whitespace-nowrap">{linked.from}</bdi>{linked.to&&<> {en?'to':'إلى'} <bdi dir="ltr" className="whitespace-nowrap">{linked.to}</bdi></>}</span>}
                  </span>
                  <span className="flex shrink-0 flex-col items-center gap-1 text-xs font-bold text-teal-900"><ArrowDown size={17}/>{en?'Details':'التفاصيل'}</span>
                </button>;
              })}
            </div>
            <p className="border-t border-teal-100 bg-teal-50 px-3 py-2 text-xs leading-5 text-teal-950">
              {en?'Fit unconfirmed. Check engine and dates.':'التركيب مش مؤكد. راجع المحرك وتاريخ الإنتاج.'}
            </p>
          </div>}

          <TechnicalComparison key={[displayTerm,engineChoice,selectedPart,connectedCar].join('|')} hits={displayHits} leads={leads} engines={engines} expanded={!!(displayIntent?.category||displayIntent?.exactNumber||selectedPart||!displayHits.length)}/>
          {displayIntent?.vehicleInfo && <VehicleContext vehicle={displayIntent.vehicleInfo} year={displayIntent.year} oil={displayIntent.category==='oil_filter'} requested={displayIntent.requestedYears} onYear={isLocked?undefined:year=>void run(changeQueryYear(yearTerm,year))}/>}
          {displayIntent?.compareWith && (
            <div className="rounded-xl bg-teal-50 p-4 text-sm text-teal-950">
              <h3 className="font-bold">{en?'Compare vehicles':'مقارنة العربيات'}</h3>
              <div className="my-3 grid gap-3 md:grid-cols-2">
               {[displayIntent,displayIntent.compareWith].map((v,i)=>{
                const name=vehicleLabel(v.brand??'',(v.model??'').replace(/[a-z0-9]+/gi,word=>
                  word.length<3||/\d|^(?:viii|vii|iii|iv)$/.test(word)?word.toUpperCase():word[0].toUpperCase()+word.slice(1)));
                const photo=displayIntent.comparisonPhotos?.[i];
                return <div key={i} className="flex min-w-0 items-center gap-3 rounded-xl bg-white p-3">
                  {photo&&<div className="w-[41%] max-w-36 shrink-0 break-words"><ModelPhoto photo={photo} label={name}/></div>}
                  <div className="min-w-0 flex-1 space-y-2">
                    <p className="text-base font-extrabold"><bdi>{name}</bdi></p>
                    <YearPicker value={v.year} vehicle={name} onChange={isLocked?undefined:y=>void run(changeQueryYear(displayTerm,y,i))}/>
                  </div>
                </div>;
               })}
              </div>
              {!specs.length&&<p className="mt-1">{t("بنعرض الرقم المشترك بشروط كل مصدر. قوائم الوكيل مرتبطة بسنة الموديل، وبيانات المجتمع منفصلة. ده مش ضمان إن القطعة تركب على النسخة المصرية.")}</p>}
            </div>
          )}
          {displayIntent?.chooseFilter && !isLocked && <FilterGuide choose={part=>{
            const next=displayTerm.replace(/(^|\s)(?:فلتر|فيلتر|الفلتر|فلاتر|الفلاتر|filters?|fliter|filtre)(?=\s|$|[?؟،,])/iu,(_,prefix)=>prefix+part);
            if(displayIntent.model&&next!==displayTerm)void run(next);
            else {
              setQ(next+' ');setTerm('');setCacheDismissed(true);
              document.querySelector<HTMLInputElement>('input[role="combobox"]')?.focus();
            }
          }}/>}
          {displayIntent?.unresolvedVehicle && !displayIntent.chooseFilter && displayIntent.clarification && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-4" role="group" aria-label={t("تحديد العربية")}>
              <p className="font-bold">{displayIntent.clarification === 'engine' ? t("حدد المحرك أو كود المحرك") : displayIntent.clarification === 'variant' ? t("حدد جيل العربية") : t("حدد موديل العربية")}</p>
              {displayIntent.vehicleOptions.length > 0 ? (
                <VehicleChoices family={displayIntent.family} term={displayTerm} options={displayIntent.vehicleOptions} brand={displayIntent.brand} locked={isLocked} search={query=>void run(query)} />
              ) : (
                <form className="mt-3 flex flex-wrap gap-2" onSubmit={e => { e.preventDefault(); if (clarification.trim()) {
                    const base=displayIntent.clarification==='engine'?q.replace(/(?:^|\s)[0-9٠-٩][.,٫][0-9٠-٩](?:\s*(?:turbo|t|l|لتر|تيربو))?(?=\s|$)/i,''):q;
                    void run(base+' '+clarification.trim());
                  } }}>
                  <label className="sr-only" htmlFor="vehicle-clarification">{t("الموديل أو المحرك")}</label>
                  <input id="vehicle-clarification" value={clarification} onChange={e => setClarification(e.target.value)} placeholder={t("جيل الموديل أو كود المحرك")} className="min-w-0 flex-1 rounded-lg border bg-white px-3 py-2 text-sm" />
                  <button type="submit" disabled={!clarification.trim() || busy || isLocked} className="rounded-lg bg-[#123e3a] px-4 py-2 text-sm font-bold text-white disabled:opacity-60">{t("تحديث البحث")}</button>
                </form>
              )}
            </div>
          )}

          {allHits.length > 0 && !(displayIntent?.brand==='VGV'&&displayIntent.model) && engineOptions.length > 1 && !displayIntent?.compareWith && !displayIntent?.engineCode && (
            <div className="flex flex-wrap items-end gap-3 rounded-xl border bg-slate-50 p-4">
              <div className="min-w-48 flex-1">
                <label htmlFor="engine-choice" className="mb-1 block text-sm font-bold">{t("تصفية حسب كود المحرك")}</label>
                <select id="engine-choice" value={engineChoice} onChange={e => {setEngineChoice(e.target.value);setConnectedCar('');setSelectedPart('');}} className="w-full rounded-lg border bg-white px-3 py-2">
                  <option value="">{t("كل المحركات المذكورة")}</option>
                  {engineOptions.map(code => <option key={code} value={code}>{code}</option>)}
                </select>
              </div>
            </div>
          )}

          {displayIntent?.mode==='vehicle'&&parts.length>1&&<div className="flex flex-wrap items-center gap-2" role="group" aria-label={en?'Filter by part':'تصفية حسب القطعة'}>
            {['',...parts].map(key=><button key={key} type="button" aria-pressed={selectedPart===key}
              onClick={()=>{setSelectedPart(key);setConnectedCar('');}}
              className="flex min-h-11 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-sm font-bold text-teal-950 hover:border-teal-600 aria-pressed:border-teal-800 aria-pressed:bg-teal-50">
              {key.endsWith('_filter')&&<span className="block h-7 w-10"><FilterIllustration category={key}/></span>}
              {key?t(CATEGORY[key]?.label??key):en?'All parts':'كل القطع'}
            </button>)}
          </div>}
          {displayIntent?.model&&!displayIntent.compareWith&&
            <ConnectedCars key={displayTerm+engineChoice+selectedPart} hits={scopedHits} selected={connectedCar} select={setConnectedCar}/>}
          {noResults && displayIntent?.catalogEmpty && (
            <div role="status" className="rounded-2xl border border-teal-100 bg-teal-50 p-5 text-teal-950">
              <h3 className="font-bold">{en?'The parts catalog is awaiting publication':'كتالوج قطع الغيار لسه ما اتنشرش'}</h3>
              <p className="mt-2 text-sm">{en?'We saved your search to help prioritize missing parts. This search did not use a free search.':'سجلنا بحثك عشان نعرف إيه القطع المطلوبة، ومخصمناش حاجة من رصيد البحث المجاني.'}</p>
            </div>
          )}
          {noResults && !displayIntent?.catalogEmpty && !(displayIntent?.category==='oil_filter'&&!displayIntent.year&&displayIntent.vehicleInfo?.filterYears.length) && (
            <div className="rounded-2xl border p-7">
              <h3 className="font-bold">{displayIntent?.compareWith ? t("مفيش مرجع مشترك بالشروط دي في البيانات الحالية") : displayIntent?.unresolvedVehicle ? t("محتاجين تحدد موديل العربية بشكل أدق") : t("لم نجد قطعة موثقة للبحث ده")}</h3>
              {vehicleSearch&&<button type="button" className="mt-3 rounded-lg bg-teal-900 px-4 py-2 text-sm font-bold text-white" onClick={()=>void run(vehicleSearch)}>
                {en?'Search all parts for':'ابحث عن كل قطع'} <bdi>{vehicleSearch}</bdi>
              </button>}
              {displayIntent?.undatedCount ? <div className="mt-3 space-y-3 text-sm leading-6">
                <p>{en?'Some listings name this model without a year. They cannot confirm your selected year.':'في مصادر بتذكر الموديل من غير سنة، فمش ممكن نأكد السنة اللي اخترتها.'}</p>
                <button className="rounded-lg bg-teal-900 px-4 py-2 font-bold text-white" onClick={()=>void run(removeQueryYear(displayTerm))}>
                  {en?'Search without year':'ابحث بدون سنة'} · {displayIntent.undatedCount} {en?'undated':'بدون سنة'}
                </button>
              </div> : <p className="mt-2 text-sm leading-7 text-slate-600">{displayIntent?.unresolvedVehicle ? t("اكتب اسم الماركة والموديل وسنة واحدة.") : t("جرّب كتابة اسم القطعة والموديل بشكل مختلف. ممكن تكون بيانات العربية لسه ناقصة عندنا.")}</p>}
            </div>
          )}

          {displayHits.length > 0 && !displayIntent?.model && <p className="text-sm text-slate-600">{t("حدّد عربيتك وسنة الصنع للتحقق من التطبيق المناسب. النتائج العامة ليست توصية بالتوافق.")}</p>}
          {specs.length>0&&<ServiceSpecs key={displayTerm} entries={specs} expanded={!!displayIntent?.category||!displayHits.length}/>}
          {undatedOnly&&<p className="text-sm text-slate-700">{displayIntent?.year||displayIntent?.compareWith?.year?(en?'No application confirms the selected year.':'مفيش تطبيق موثّق للسنة المختارة.'):(en?'Only model-level references are available.':'المتاح أرقام للموديل بس.')}</p>}
          {regional.length>0&&(undatedOnly||regional.length<4?
            <RegionalParts key={displayTerm+selectedPart} entries={regional} yearSelected={!!(displayIntent?.year||displayIntent?.compareWith?.year)}/>:
            <details key={displayTerm+selectedPart} className="rounded-xl border border-amber-200 bg-amber-50/50">
              <summary className="cursor-pointer p-4 text-sm font-bold text-amber-950">
                {en?'VGV Russia · View references without a year':'كتالوج VGV روسيا · أرقام من غير سنة موديل'} ({regional.length})
              </summary>
              <RegionalParts entries={regional} yearSelected={!!displayIntent?.year}/>
            </details>)}
          {displayHits.filter(h=>h.scopeEvidence!=='community_oil'&&h.scopeEvidence!=='regional_model').map(hit => <CatalogCard key={hit.id} hit={hit} year={displayIntent?.year} comparison={displayIntent?.compareWith}
            compare={!isLocked&&displayIntent?.model&&!displayIntent.compareWith&&!displayIntent.exactNumber&&!!displayIntent.year?(name,year)=>{
              const part=displayIntent.category?'':CATEGORY[hit.category]?.aliases.find(a=>/^[a-z ]+$/i.test(a))??'';
              const primary=[part,displayTerm,refinement].filter(Boolean).join(' ');
              void run(primary+' vs '+name+' '+year);
            }:undefined}
            initialVote={showCached ? cached.votes?.[hit.id] : undefined} eventId={displayEventId} />)}

          {displayHits.some(h=>h.scopeEvidence==='community_oil')&&(
            <section className="space-y-3" aria-label={t("بيانات فلاتر غير موثقة")}>
              <h3 className="font-bold">{t("أرقام من")} <bdi>OilSpec Commons</bdi></h3>
              <p className="text-sm text-slate-600">{t("دي بيانات مجتمع حسب السنة ووصف المحرك. السوق المصري غير مؤكد ومشاركة الرقم مش توصية تركيب.")}</p>
              <CommunityConnections key={displayTerm} hits={displayHits.filter(h=>h.scopeEvidence==='community_oil')}/>
              {displayHits.filter(h=>h.scopeEvidence==='community_oil').map(hit=><CatalogCard key={hit.id} hit={hit} initialVote={showCached?cached.votes?.[hit.id]:undefined} eventId={displayEventId}/>)}
            </section>
          )}

          {!connectedCar && !selectedPart && displayCommunity.length > 0 && (
            <section className="space-y-3" aria-label={t("تقارير مجتمع غير موثقة")}>
              <h3 className="pt-2 font-bold text-slate-900">{t("من خبرة ملّاك العربيات")} <span className="text-xs font-normal text-slate-500">{t("— مصدر منفصل وغير موثق")}</span></h3>
              <p className="text-xs leading-6 text-slate-500">{t("دي ملخصات لتقارير أعضاء في مجموعة ملّاك. مش بيانات كتالوج ومش توافق مؤكد.")}</p>
              {displayCommunity.map(g => <CommunityCard key={g.id} group={g} initialVote={showCached ? cached.votes?.[g.id] : undefined} eventId={displayEventId} />)}
            </section>
          )}

          {displayEvidence.length > 0 && (
            <section className="rounded-2xl border border-amber-200 bg-amber-50 p-5" aria-label={t("مصادر خارجية غير متحققة")}>
              <h3 className="font-bold">{t("إشارات من مصادر خارجية — تحتاج إلى مراجعة")}</h3>
              <p className="mt-2 text-sm leading-6 text-amber-900">{t("هذه ليست سجلات توافق معتمدة ولا توصيات تركيب، ولا تدخل في كتالوج CarzBot المنشور.")}</p>
              {displayEvidence.map(item => (
                <article key={item.key} className="mt-4 border-t border-amber-200 pt-4">
                  <p className="font-semibold">{item.name}</p>
                  <p className="mt-1 text-sm">{item.category}{item.manufacturer ? ` · ${item.manufacturer}` : ''}</p>
                  {item.identifier && <p dir="ltr" className="mt-1 text-sm">{item.identifier}</p>}
                  {item.provenance.map(source => <a key={`${source.providerId}:${source.recordId}`} href={source.sourceUrl} target="_blank" rel="noopener noreferrer" className="mt-2 block break-all text-xs underline">{source.providerId} {t("· المصدر")}</a>)}
                </article>
              ))}
            </section>
          )}
        </section>
      )}
    </section>
  );
}
