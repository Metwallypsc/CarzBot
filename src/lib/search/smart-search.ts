import {serviceSpecs} from './service-specs';
import 'server-only';
import {attachDimensions,engineRecords,supplierReferences,technicalNames} from './technical';
import { sqlClient } from '@/db';
import {connectResults,sameProduct} from './connections';
import {addTrustarHits, trustarIdentifier, trustarListings} from './trustar';
import { discoverNames, oilLeads, vehicleInfo, localPhoto } from './discovery';
import {attachOffers} from './offers';
import {registry,enrichVehicle,identityKey} from './registry';
import { catalogNames, CATEGORY, knownBrands, knownModels, norm, numberKey, parseIntent, parseSearch, type Intent, type RegionalReference, type VehicleName } from './intent';
import { detectPlainSymptom, extractIsoVin, fuzzyCorrectQuery } from './fuzzy';
import { diagnoseSymptomDynamic } from './diagnostics-live';
import { lookupVin } from './automotive-dataset';
import { evVehicleNames, searchEvGuide, type EvSearchMatch } from './ev';
import {activeCatalog,catalogYears,publishedHits,type ActiveCatalog} from './release-search';
import { researchHits, type SearchHit } from './research-preview';
import { previewEnabled, previewVehicleNames, previewProducts } from './local-preview';
import { externalPartsProviders, searchExternalParts, type ExternalEvidence } from './external-parts';
import { communityGroups, type CommunityGroup } from './community';
import { familyVehicleNames, isOutsideMasterFamilyProductionYear, searchFamilies, searchOwnerReports } from './families';
import { loadDynamicV2VehicleNames, searchTypesenseV2 } from './typesense-v2';
import { bridgeUnderstandSlang } from '@/lib/oracle-bridge';
import type { FamilyPart, OwnerReport } from './families/types';
export type SmartSearchResult={intent:Intent;hits:SearchHit[];externalEvidence:ExternalEvidence[];community:CommunityGroup[];familyParts:FamilyPart[];ownerReports:OwnerReport[];evMatches:EvSearchMatch[]};

const EV_GUIDE_CATEGORIES = new Set(['ev_dc_adapter', 'ev_ac_cable', 'ev_home_charger', 'hv_battery_filter']);

let baseLexicon: Set<string> | undefined;
function buildLexicon(names: VehicleName[]): Set<string> {
  if (!baseLexicon) {
    baseLexicon = new Set<string>();
    for (const [alias] of knownBrands) {
      for (const w of alias.split(' ')) if (w.length >= 3) baseLexicon.add(w);
    }
    for (const [alias] of knownModels) {
      for (const w of alias.split(' ')) if (w.length >= 3) baseLexicon.add(w);
    }
    for (const cat of Object.values(CATEGORY)) {
      for (const a of [cat.label, ...cat.aliases]) {
        for (const w of norm(a).split(' ')) if (w.length >= 3) baseLexicon.add(w);
      }
    }
    for (const w of ['فلتر', 'فلاتر', 'filter', 'filters', 'تيل', 'فرامل', 'بوجيهات', 'مساعدين', 'طنابير', 'موبينة', 'تربو', 'كابل', 'شحن', 'ادابتور', 'شاحن', 'كهرباء', 'هايبرد']) {
      baseLexicon.add(norm(w));
    }
  }
  const lex = new Set(baseLexicon);
  for (const v of names.slice(0, 800)) {
    for (const w of norm(`${v.brand} ${v.model}`).split(' ')) {
      if (w.length >= 4 && !/\d/.test(w)) lex.add(w);
    }
  }
  return lex;
}
// Only immutable vehicle labels are reused, keyed by the release observed
// in this request. Never cache search results, quotas, offers or actor data.
type SearchContext={sha:string|null;registered:ActiveCatalog['registered'];hasOffers:boolean;localFallback?:boolean};
let directory:Pick<ActiveCatalog,'sha'|'vehicles'>|undefined;
async function catalogFor(context?:SearchContext):Promise<ActiveCatalog>{
 if(!context)return activeCatalog(sqlClient);
 if(!context.sha)return {sha:null,vehicles:[],registered:context.registered};
 if(directory?.sha!==context.sha)directory=await activeCatalog(sqlClient,false);
 return {...directory,registered:context.registered};
}
export async function smartSearch(q:string, modelId:number|null, context?:SearchContext):Promise<SmartSearchResult>{
 const useLocal=!!context?.localFallback&&process.env.VERCEL!=='1';
 const [catalog,models,v2DynamicNames]=await Promise.all([catalogFor(context),registry(),useLocal?Promise.resolve([]):loadDynamicV2VehicleNames()]);
 const registered=catalog.registered;
 const products=previewProducts(useLocal);
 const listings=trustarListings();
 const names=[...evVehicleNames(),...familyVehicleNames(),...v2DynamicNames,...technicalNames,...catalogNames(catalog.vehicles),...models.candidates(q),...discoverNames(q),...[...products,...listings].flatMap(p=>p.fitments.map(f=>({brand:String(f.brand),model:String(f.model)}))),...previewVehicleNames(useLocal),...registered.map(v=>({brand:String(v.brand),model:String(v.model)}))];
 const exact=trustarIdentifier(q);
 // Seamless 17-character ISO 3779 VIN auto-detection right inside the ONE main search bar (great for mechanics & owners!)
 const pastedVin = !exact && !modelId ? extractIsoVin(q) : null;
 if (pastedVin) {
   const decoded = await lookupVin(pastedVin, { lang: 'ar', includeFluids: false, includeMaintenance: false }).catch(() => null);
   if (decoded) {
     const vinDecoded = {
       vin: decoded.vin,
       make: decoded.vehicle.make,
       model: decoded.vehicle.model,
       year: decoded.vehicle.year,
       originCountry: decoded.vehicle.originCountry,
       engine: decoded.vehicle.engine,
       fuelType: decoded.vehicle.fuelType,
       transmission: decoded.vehicle.transmission,
       bodyStyle: decoded.vehicle.bodyStyle,
       source: decoded.source,
       carzbotSearchQuery: decoded.carzbotSearchQuery,
       carzbotFamilySlug: decoded.carzbotFamilySlug,
     };
     const derivedQuery = [decoded.vehicle.make, decoded.vehicle.model, decoded.vehicle.year].filter(Boolean).join(' ').trim();
     const derivedIntent: Intent = {
       ...(derivedQuery ? parseSearch(derivedQuery, [...names, ...models.candidates(derivedQuery)]) : parseSearch('', [])),
       mode: 'vehicle',
       unresolvedVehicle: false,
       clarification: null,
       vinDecoded,
     };
     if (derivedIntent.brand && derivedIntent.model) {
       const details = vehicleInfo(derivedIntent.brand, derivedIntent.model, derivedIntent.year);
       derivedIntent.vehicleInfo = enrichVehicle(
         details ?? { brand: derivedIntent.brand, model: derivedIntent.model.toUpperCase(), parent: null, years: [], filterYears: [], generations: [] },
         models.find({ brand: derivedIntent.brand, model: derivedIntent.model }),
       );
       derivedIntent.vehicleInfo.catalogYears = catalogYears(catalog.vehicles, { brand: derivedIntent.brand, model: derivedIntent.model });
     }
     const vinEv = derivedQuery ? searchEvGuide(derivedQuery, derivedIntent) : [];
     const vinFamily = derivedIntent.brand ? searchFamilies(derivedIntent, derivedQuery) : [];
     const vinReports = derivedIntent.brand ? searchOwnerReports(derivedIntent, derivedQuery) : [];
     const vinHits = derivedIntent.brand && derivedIntent.model && !useLocal
       ? await publishedHits(sqlClient, catalog, derivedIntent, [])
       : [];
     attachDimensions(vinHits);
     return {
       intent: derivedIntent,
       hits: vinHits,
       externalEvidence: [],
       community: [],
       familyParts: vinFamily,
       ownerReports: vinReports,
       evMatches: vinEv,
     };
   }
 }
 let effectiveQuery = q;
 let intent=exact ? {...parseSearch('',[]),mode:'identifier' as const,exactNumber:numberKey(exact.mpn)} : parseSearch(q,names);

 // Fast, safe typo recovery (handles accidental extra/missing/swapped letters without touching digits or trim boundaries).
 // Also runs when a known brand is paired with an unrecognized/misspelled model (e.g. "air fliter Jetour Dashingg", "Toyota Corollla").
 if (!exact && !intent.compareWith && (!intent.clarification || intent.hasUnknownTerms) && (intent.mode === 'unknown' || intent.unresolvedVehicle)) {
   const { corrected, changed } = fuzzyCorrectQuery(q, buildLexicon(names));
   if (changed) {
     const retryNames = [...names, ...models.candidates(corrected)];
     const retried = parseSearch(corrected, retryNames);
     if (
       retried.chooseFilter ||
       (retried.mode !== 'unknown' && !retried.unresolvedVehicle) ||
       (retried.brand && retried.model && !intent.model) ||
       (retried.brand && retried.clarification === 'model' && !intent.brand)
     ) {
       effectiveQuery = corrected;
       intent = { ...retried, correctedFrom: q, correctedTo: corrected };
     }
   }
 }

 // Smart Diagnostic Symptom Layer: reads dynamic rules from Neon `carzbot_v2.diagnostic_rules` (with static fallback) to explain WHY a symptom happens.
 if (!exact && !intent.exactNumber && !intent.compareWith) {
   const diagnostic = await diagnoseSymptomDynamic(effectiveQuery);
   if (diagnostic && (!intent.category || intent.mode === 'unknown' || intent.unresolvedVehicle)) {
     const primary = diagnostic.causes[0];
     const symptomHint = { labelAr: primary.titleAr, labelEn: primary.titleEn, category: primary.category };
     if (intent.brand && intent.model) {
       intent = { ...intent, mode: 'part', category: primary.category, unresolvedVehicle: false, clarification: null, symptomHint, diagnostic };
     } else {
       intent = { ...intent, mode: 'part', category: primary.category, unresolvedVehicle: false, needsVehicle: false, clarification: null, symptomHint, diagnostic };
       return { intent, hits: [], externalEvidence: [], community: [], familyParts: [], ownerReports: [], evMatches: [] };
     }
   } else if (
     !useLocal &&
     !diagnostic &&
     !intent.category &&
     !intent.chooseFilter &&
     !intent.clarification &&
     (intent.mode === 'unknown' || intent.unresolvedVehicle) &&
     effectiveQuery.trim().length >= 10 &&
     /\s/.test(effectiveQuery.trim())
   ) {
     // Stage 4 Online AWS Bedrock Egyptian Slang Fallback (<10% of queries, 24h cached in Oracle Redis, NEVER invents part numbers!)
     const ai = await bridgeUnderstandSlang(effectiveQuery).catch(() => null);
     if (ai && ai.advice.causes.length) {
       const primary = ai.advice.causes[0];
       const symptomHint = { labelAr: primary.titleAr, labelEn: primary.titleEn, category: primary.category };
       const aiBrand = intent.brand ?? ai.brand;
       const aiModel = intent.model ?? ai.model;
       const aiYear = intent.year ?? ai.year;
       if (aiBrand && aiModel) {
         intent = {
           ...intent,
           mode: 'part',
           brand: aiBrand,
           model: aiModel,
           year: aiYear,
           category: primary.category,
           unresolvedVehicle: false,
           clarification: null,
           symptomHint,
           diagnostic: ai.advice,
         };
       } else {
         intent = {
           ...intent,
           mode: 'part',
           category: primary.category,
           unresolvedVehicle: false,
           needsVehicle: false,
           clarification: null,
           symptomHint,
           diagnostic: ai.advice,
         };
         return { intent, hits: [], externalEvidence: [], community: [], familyParts: [], ownerReports: [], evMatches: [] };
       }
     }
   }
 }

 // Non-technical plain-language symptom detection (e.g. "شاحن منزلي", "أدابتور شحن سريع", or single-part symptoms).
 if (!exact && !intent.category && !intent.exactNumber && !intent.compareWith) {
   const symptom = detectPlainSymptom(effectiveQuery);
   if (symptom) {
     const symptomHint = { labelAr: symptom.labelAr, labelEn: symptom.labelEn, category: symptom.category };
     if (intent.brand && intent.model && !intent.unresolvedVehicle) {
       intent = { ...intent, mode: 'part', category: symptom.category, symptomHint };
     } else if (symptom.isEvGuide) {
       intent = { ...intent, mode: 'part', category: symptom.category, unresolvedVehicle: false, symptomHint };
     } else {
       intent = { ...intent, mode: 'part', category: symptom.category, unresolvedVehicle: false, needsVehicle: true, symptomHint };
     }
   }
 }

 if(modelId){const v=registered.find(v=>Number(v.id)===modelId);if(!v)throw new Error('Invalid vehicle');const selected=parseIntent(`${v.brand} ${v.model}`,names);if((intent.brand&&intent.brand!==selected.brand)||(intent.model&&intent.model!==selected.model))return {intent:{...intent,unresolvedVehicle:true},hits:[],externalEvidence:[],community:[],familyParts:[],ownerReports:[],evMatches:[]};intent={...intent,brand:selected.brand,model:selected.model,unresolvedVehicle:!selected.model||intent.unresolvedVehicle};}
 if(intent.model&&intent.brand&&!intent.compareWith&&(!intent.unresolvedVehicle||(intent.requestedYears?.length??0)>1)){
   const details=vehicleInfo(intent.brand,intent.model,intent.year);
   intent.vehicleInfo=enrichVehicle(details??{brand:intent.brand,model:intent.model.toUpperCase(),parent:null,years:[],filterYears:[],generations:[]},models.find({brand:intent.brand,model:intent.model}));
   intent.vehicleInfo.catalogYears=catalogYears(catalog.vehicles,{brand:intent.brand,model:intent.model});
 }
 if(intent.compareWith&&intent.brand&&intent.model&&!intent.unresolvedVehicle){
   intent.comparisonPhotos=[{brand:intent.brand,model:intent.model},intent.compareWith].map(v=>
     localPhoto(v.brand,v.model)??models.find(v)?.photo??null);
 }
 if(intent.brand==='VGV'&&intent.clarification==='model'&&!intent.model){
   const labels=new Map(catalog.vehicles.filter(v=>v.brand==='VGV').map(v=>[identityKey(v),v]));
   intent.family=intent.vehicleOptions.map(model=>{
     const row=labels.get(identityKey({brand:'VGV',model}));
     return {model,dated:row?.datedParts??0,regional:row?.regionalParts??0};
   });
 }
 if(!catalog.vehicles.length&&!previewEnabled()&&!useLocal)intent.catalogEmpty=true;
 if(intent.chooseFilter)return {intent,hits:[],community:[],externalEvidence:[],familyParts:[],ownerReports:[],evMatches:[]};
 // Egypt EV & Hybrid Guide lookup (handles EV cars, AC/DC charging adapters, home chargers, EV cabin & HV battery filters)
 const evMatches = searchEvGuide(effectiveQuery, intent);
 if (evMatches.length) intent.catalogEmpty = false;
 // Layer 2 guard: when a customer searches a regular part type (e.g. "fuel filter" / "فلتر بنزين" / "تربو") without naming any car or exact part number,
 // ask for their car brand & model instead of dumping every part in the entire system (unless it's a direct EV adapter/charger guide with evMatches).
 if(intent.mode==='part'&&intent.category&&!intent.brand&&!intent.model&&!intent.exactNumber&&!intent.compareWith&&!(EV_GUIDE_CATEGORIES.has(intent.category)&&evMatches.length)){
   return {intent:{...intent,needsVehicle:true},hits:[],community:[],externalEvidence:[],familyParts:[],ownerReports:[],evMatches:[]};
 }
 const community=intent.mode==='unknown'||!/^VGV$/i.test(intent.brand??'')?[]:communityGroups(intent);  // separate private layer, VGV searches only
 if((intent.unresolvedVehicle||intent.mode==='unknown')&&!evMatches.length)return {intent,hits:[],externalEvidence:[],community,familyParts:[],ownerReports:[],evMatches:[]};
 const localFamilyParts=searchFamilies(intent,effectiveQuery);
 const outOfProductionYear=isOutsideMasterFamilyProductionYear(intent);
 const existingFamilyIds=new Set(localFamilyParts.filter(p=>!p.id.startsWith('vgv:catalog-')).map(p=>p.id));
 const liveV2Parts=(useLocal||outOfProductionYear)?[]:await searchTypesenseV2(intent,effectiveQuery,existingFamilyIds,6);
 const liveById=new Map(liveV2Parts.map(p=>[p.id,p]));
 const enrichedLocal=localFamilyParts.map(p=>p.id.startsWith('vgv:catalog-')&&liveById.has(p.id)?{...p,nameAr:liveById.get(p.id)!.nameAr}:p);
 const enrichedIds=new Set(enrichedLocal.map(p=>p.id));
 const familyParts=[...enrichedLocal,...liveV2Parts.filter(p=>!enrichedIds.has(p.id))];
 const ownerReports=searchOwnerReports(intent,effectiveQuery);
 if(familyParts.length||ownerReports.length)intent.catalogEmpty=false;
 const suppliers=supplierReferences(intent);
 if(suppliers.length)intent.supplierReferences=suppliers;
 const engines=engineRecords(intent);
 if(engines.length)intent.engineRecords=engines;
 const specs=serviceSpecs(intent);
 if(specs.length)intent.serviceSpecs=specs;
 const regional:RegionalReference[]=[];
 const hits=useLocal?[]:await publishedHits(sqlClient,catalog,intent,regional);
 // Additional providers only match the number. Keep an explicit issuer constraint intact.
 attachDimensions(hits);
 if(intent.oeIssuer){
   if(context?.hasOffers!==false)await attachOffers(hits);
   return {intent,hits,externalEvidence:[],community:[],familyParts,ownerReports:[],evMatches:[]};
 }
 if(regional.length)intent.regional=regional;
 const combined=[...hits];
 for(const candidate of researchHits(products,intent)){
   const published=hits.find(hit=>sameProduct(hit,candidate));
   if(!published){combined.push(candidate);continue;}
   // Preserve independent OE references in local preview only. Never merge
   // preview fitments, years or engine evidence into the published product.
   for(const link of candidate.shared??[]){
     const links=published.shared??=[];
     if(!links.some(r=>r.maker===link.maker&&numberKey(r.mpn)===numberKey(link.mpn)))links.push(link);
   }
 }
 // An exact published number supersedes duplicate preview leads, never their evidence.
 for(const lead of oilLeads(intent)){
   if(!combined.some(hit=>sameProduct(hit,lead)))combined.push(lead);
 }
 addTrustarHits(combined,listings,intent,exact);
 connectResults(combined,[...products,...listings,...(exact&&!exact.fitments.length?[exact]:[])],intent);
 // Offer an explicit broader query when the only evidence lacks a year.
 // Do not return those records as hits for the requested year.
 if(!combined.length&&intent.year&&intent.brand&&intent.model&&intent.category&&!intent.compareWith&&!intent.exactNumber){
   const broader=researchHits([...products,...listings],{...intent,year:null});
   intent.undatedCount=broader.filter(h=>h.applications.some(a=>!a.production_from&&!a.model_year)).length;
 }
 if(!combined.length&&intent.compareWith&&(intent.year||intent.compareWith.year)){
   const undated:SearchHit[]=[];
   connectResults(undated,[...products,...listings],{...intent,year:null,compareWith:{...intent.compareWith,year:null}});
   intent.undatedCount=undated.length;
 }
 if(!engines.length&&!suppliers.length&&!combined.length&&!familyParts.length&&!ownerReports.length&&!evMatches.length&&intent.engineHint&&!intent.engineCode&&!intent.compareWith){
   return {intent:{...intent,unresolvedVehicle:true,clarification:'engine'},hits:[],externalEvidence:[],community,familyParts:[],ownerReports:[],evMatches:[]};
 }
 const externalEvidence=engines.length||suppliers.length||combined.length||familyParts.length||ownerReports.length||evMatches.length||community.length||intent.compareWith?[]:await searchExternalParts(effectiveQuery,intent,externalPartsProviders);
 // Put dated applications ahead of model-only leads in a broad vehicle search.
 if(intent.mode==='vehicle'&&!intent.compareWith){
   const priority=(h:SearchHit)=>(h.applications.some(a=>a.model_year||a.production_from)?0:2)+(h.related?.length?0:1);
   combined.sort((a,b)=>priority(a)-priority(b));
 }
 if(context?.hasOffers!==false)await attachOffers(combined.filter(hit=>!hit.numberComparison));
 return {intent,hits:combined,externalEvidence,community,familyParts,ownerReports,evMatches};
}
