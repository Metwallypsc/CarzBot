import {serviceSpecs} from './service-specs';
import 'server-only';
import {attachDimensions,engineRecords,supplierReferences,technicalNames} from './technical';
import { sqlClient } from '@/db';
import {connectResults,sameProduct} from './connections';
import {addTrustarHits, trustarIdentifier, trustarListings} from './trustar';
import { discoverNames, oilLeads, vehicleInfo, localPhoto } from './discovery';
import {attachOffers} from './offers';
import {registry,enrichVehicle,identityKey} from './registry';
import { catalogNames, numberKey, parseIntent, parseSearch, type Intent, type RegionalReference } from './intent';
import {activeCatalog,catalogYears,publishedHits,type ActiveCatalog} from './release-search';
import { researchHits, type SearchHit } from './research-preview';
import { previewEnabled, previewVehicleNames, previewProducts } from './local-preview';
import { externalPartsProviders, searchExternalParts, type ExternalEvidence } from './external-parts';
import { communityGroups, type CommunityGroup } from './community';
import { familyVehicleNames, searchFamilies, searchOwnerReports } from './families';
import type { FamilyPart, OwnerReport } from './families/types';
export type SmartSearchResult={intent:Intent;hits:SearchHit[];externalEvidence:ExternalEvidence[];community:CommunityGroup[];familyParts:FamilyPart[];ownerReports:OwnerReport[]};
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
 const [catalog,models]=await Promise.all([catalogFor(context),registry()]);
 const registered=catalog.registered;
 const products=previewProducts(useLocal);
 const listings=trustarListings();
 const names=[...familyVehicleNames(),...technicalNames,...catalogNames(catalog.vehicles),...models.candidates(q),...discoverNames(q),...[...products,...listings].flatMap(p=>p.fitments.map(f=>({brand:String(f.brand),model:String(f.model)}))),...previewVehicleNames(useLocal),...registered.map(v=>({brand:String(v.brand),model:String(v.model)}))];
 const exact=trustarIdentifier(q);
 let intent=exact ? {...parseSearch('',[]),mode:'identifier' as const,exactNumber:numberKey(exact.mpn)} : parseSearch(q,names);
 if(modelId){const v=registered.find(v=>Number(v.id)===modelId);if(!v)throw new Error('Invalid vehicle');const selected=parseIntent(`${v.brand} ${v.model}`,names);if((intent.brand&&intent.brand!==selected.brand)||(intent.model&&intent.model!==selected.model))return {intent:{...intent,unresolvedVehicle:true},hits:[],externalEvidence:[],community:[],familyParts:[],ownerReports:[]};intent={...intent,brand:selected.brand,model:selected.model,unresolvedVehicle:!selected.model||intent.unresolvedVehicle};}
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
 if(intent.chooseFilter)return {intent,hits:[],community:[],externalEvidence:[],familyParts:[],ownerReports:[]};
 // Layer 2 guard: when a customer searches a part type (e.g. "fuel filter" / "فلتر بنزين" / "تربو") without naming any car or exact part number,
 // ask for their car brand & model instead of dumping every part in the entire system.
 if(intent.mode==='part'&&intent.category&&!intent.brand&&!intent.model&&!intent.exactNumber&&!intent.compareWith){
   return {intent:{...intent,needsVehicle:true},hits:[],community:[],externalEvidence:[],familyParts:[],ownerReports:[]};
 }
 const community=intent.mode==='unknown'||!/^VGV$/i.test(intent.brand??'')?[]:communityGroups(intent);  // separate private layer, VGV searches only
 if(intent.unresolvedVehicle||intent.mode==='unknown')return {intent,hits:[],externalEvidence:[],community,familyParts:[],ownerReports:[]};
 const familyParts=searchFamilies(intent,q);
 const ownerReports=searchOwnerReports(intent,q);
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
   return {intent,hits,externalEvidence:[],community:[],familyParts,ownerReports:[]};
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
 if(!engines.length&&!suppliers.length&&!combined.length&&!familyParts.length&&!ownerReports.length&&intent.engineHint&&!intent.engineCode&&!intent.compareWith){
   return {intent:{...intent,unresolvedVehicle:true,clarification:'engine'},hits:[],externalEvidence:[],community,familyParts:[],ownerReports:[]};
 }
 const externalEvidence=engines.length||suppliers.length||combined.length||familyParts.length||ownerReports.length||community.length||intent.compareWith?[]:await searchExternalParts(q,intent,externalPartsProviders);
 // Put dated applications ahead of model-only leads in a broad vehicle search.
 if(intent.mode==='vehicle'&&!intent.compareWith){
   const priority=(h:SearchHit)=>(h.applications.some(a=>a.model_year||a.production_from)?0:2)+(h.related?.length?0:1);
   combined.sort((a,b)=>priority(a)-priority(b));
 }
 if(context?.hasOffers!==false)await attachOffers(combined.filter(hit=>!hit.numberComparison));
 return {intent,hits:combined,externalEvidence,community,familyParts,ownerReports};
}
