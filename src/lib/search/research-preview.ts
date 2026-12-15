import { CATEGORY, canonicalBrand, canonicalModel, modelForMake, groupIncludes, numberKey, scopeMatches, type Intent, type Scope } from './intent';
export type ResearchProduct={aliases?:string[];identifier_type?:string;id:string;manufacturer?:string|null;supplier?:string|null;mpn:string;category:string;name_en?:string|null;identifier_label?:string|null;scope_evidence?:string|null;source:string;fitments:(Scope&{source:string;market?:string;position?:string|null;evidence_level?:string;source_page?:number})[];references:{issuer:string;oe_number:string;source:string}[]};
export type Offer={name:string;district:string;price:number;sponsored:boolean;available:boolean;phone:string|null;expiresAt:string};
export type Relationship = {brand:string;model:string;generation:string|null;engine:string|null;from:string|null;to:string|null;year:number|null;qualifier:string|null};
export type NumberLink={id:string;maker:string;mpn:string;number:string;issuer?:string;vehicles:string[]};
export type OEReference={issuer:string;number:string;matched:boolean;source:string;issuerSource?:string};
export type SearchHit={measurement?:import("./technical-types").Measurement;oeReferences?:OEReference[];manuals?:import("./intent").RegionalManual[];oilVehicles?:{brand:string;model:string;years:number[]}[];numberLinks?:NumberLink[];numberComparison?:NumberLink[];supplierSource?:string;related?:Relationship[];offers?:Offer[];otherVehicles?:string[];shared?:{id:string;maker:string;mpn:string;issuer:string;oe:string}[];id:string;name:string;description:string|null;manufacturer:string|null;supplier:string|null;identifierLabel:string;scopeEvidence:string|null;scopeWarning:string|null;mpn:string;category:string;status:'research'|'published';applications:(Scope&{requestedYear?:number|null;source?:string;market?:string;position?:string|null;evidence_level?:string;source_page?:number})[];referenceCount:number};
export const hiddenResearchCategory=(category:string)=>['airbag_cover','airbag_module','brake_pad','brake_disc','control_arm','fuel_pump','shock_absorber','tie_rod'].includes(category);
export function researchWarning(scope:string|null|undefined){
 switch(scope){
   case 'trustar_reference':return 'رقم من كتالوج المورد فقط. الموديل والسنة والمحرك غير مذكورين، والتوافق غير مؤكد.';
   case 'trustar_listing':return 'المورد ذكر الموديل بدون سنة أو محرك. اشتراك العربيات في الرقم لا يؤكد إن القطعة تركب عليها.';
   case 'trustar_year':return 'المورد ذكر الموديل والسنة فقط. راجع كود المحرك ورقم القطعة الأصلي قبل الاختيار.';
   case 'number_cross_reference_only':return 'مرجع رقم من كتالوج الشركة. مفيش تطبيق موثّق للعربية هنا، والرقم المشترك وحده مش ضمان للتركيب.';
   case 'dealer_part_number':return 'رقم في كتالوج إم جي مصر لسنة موديل محددة. المحرك والفئة غير مذكورين، فلا تعتمد عليه وحده للتركيب.';
   case 'regional_catalog_number':return 'رقم كتالوج إقليمي بدون سنة أو كود محرك. راجع نوع الفتيس والمقاس والسوق.';
   case 'supplier_listed_number':
   case 'supplier_title_reference':return 'رقم ورد في قائمة المورد فقط. سنة الموديل والمحرك ورقم المصنع غير مؤكدة.';
   case 'manufacturer_product_number':return 'اسم الموديل مذكور في نشرة الشركة. لا توجد سنة أو بيانات محرك لتأكيد التوافق.';
   case 'supplier_catalog_reference':return 'رقم مورد بدون سنة موديل أو كود محرك. التوافق غير مؤكد.';
   case 'MPN':return 'ملخص من الشركة المصنّعة بدون تاريخ إنتاج أو كود محرك. التوافق غير مؤكد.';
   default:return null;
 }
}
// Build the reverse index from rows belonging to this exact product. OE-only links
// and community observations never contribute vehicle applications to this list.
export function relatedApplications(rows:Scope[],intent:Intent):Relationship[]{
 if(!intent.model||intent.compareWith||intent.side)return [];
 const list=new Map<string,Relationship>();
 for(const a of rows){
   if(!a.brand||!a.model)continue;
   const brand=canonicalBrand(String(a.brand)),model=String(a.model);
   const key=modelForMake(brand,model);
   if(brand===intent.brand&&(key===intent.model||groupIncludes(a,intent.model)))continue;
   const row={brand,model,generation:a.generation??null,engine:a.engine_code?String(a.engine_code):null,
      from:a.production_from?String(a.production_from):null,to:a.production_to?String(a.production_to):null,
      year:a.model_year??null,qualifier:a.qualifier?String(a.qualifier):null};
   list.set(JSON.stringify(row),row);
 }
 const priority=(r:Relationship)=>(r.year||r.engine&&r.from?0:2)+(r.brand===intent.brand?1:0);
 return [...list.values()].sort((a,b)=>priority(a)-priority(b)||a.brand.localeCompare(b.brand)||a.model.localeCompare(b.model));
}
export function compareApplications(hits:SearchHit[],other:SearchHit[],intent:Intent):SearchHit[]{
 const byId=new Map(other.map(hit=>[hit.id,hit]));
 return hits.flatMap(hit=>{
   const match=byId.get(hit.id);
   if(!match||hit.category!==match.category||hit.scopeEvidence==='supplier_catalogue_listing')return [];
   // An Egyptian dealer can list one number against two explicit model years.
   // Keep this evidence separate from engine-specific catalog rows.
   if(hit.scopeEvidence==='dealer_part_number'&&match.scopeEvidence==='dealer_part_number'){
     const scoped=[hit,match].map(h=>h.applications.filter(f=>f.model_year&&f.market==='Egypt_listing'));
     if(scoped.some(list=>list.length!==1))return [];
     return [{...hit,applications:scoped.flat(),shared:[],otherVehicles:[],related:[]}];
   }
   const rows=[hit,match].map(h=>h.applications.filter(f=>f.engine_code&&f.production_from));
   if(rows.some(list=>!list.length))return [];
   return [{...hit,applications:rows.flatMap((list,i)=>list.map(a=>({...a,requestedYear:i?intent.compareWith?.year:intent.year}))),shared:[],otherVehicles:[],related:[]}];
 });
}
export function researchHits(products:ResearchProduct[],intent:Intent):SearchHit[]{
 if(intent.mode==='unknown'||intent.unresolvedVehicle)return [];
 if(intent.compareWith){
   const {compareWith,...first}=intent;
   return compareApplications(researchHits(products,first),researchHits(products,{...first,...compareWith}),intent).filter(hit=>hit.scopeEvidence!=='dealer_part_number'||(first.year&&compareWith.year));
 }
 return products.flatMap(p=>{
  if(!CATEGORY[p.category])return [];
  if(p.scope_evidence==='number_cross_reference_only'&&!intent.exactNumber)return [];
  if(intent.category&&p.category!==intent.category)return [];
  if(intent.exactNumber&&numberKey(p.mpn)!==intent.exactNumber&&numberKey((p.manufacturer??'')+p.mpn)!==intent.exactNumber&&!p.references.some(r=>numberKey(r.oe_number)===intent.exactNumber))return [];
  // No unverified safety-critical results in preview.
  if(hiddenResearchCategory(p.category))return [];
  const applications=p.fitments.filter(f=>scopeMatches(f,intent));
  if((intent.brand||intent.model||intent.year||intent.engineCode)&&!applications.length)return [];
  const scopeEvidence=p.scope_evidence??null;
  const scopeWarning=researchWarning(scopeEvidence)??(scopeEvidence==='edition_difference'?'إصدارات كتالوج NGK تذكر أرقامًا مختلفة لنفس المحرك. راجع الإصدار المناسب ورقم القطعة الأصلية قبل الاختيار.':scopeEvidence==='supplier_catalogue_listing'?'المصدر يدرج اسم الموديل فقط؛ السوق وسنة الصنع والمحرك غير محددة، ولا يثبت التوافق.':null);
  const otherVehicles=intent.model&&!intent.side?[...new Set(p.fitments
    .filter(f=>f.brand&&f.model&&(canonicalBrand(String(f.brand))!==intent.brand||scopeEvidence==='dealer_part_number'&&canonicalModel(String(f.model))!==intent.model?.replace(/^mg /,'')))
    .map(f=>String(f.brand)+' '+String(f.model)))]:[];
  const shared=relatedReferences(products,p).map(other=>{
    const ref=p.references.find(a=>other.references.some(b=>sameReference(a,b)))!;
    return {id:'research:'+other.id,maker:other.manufacturer??other.supplier??'',mpn:other.mpn,issuer:ref.issuer,oe:ref.oe_number};
  });
  const supplierSource=scopeEvidence?.startsWith('trustar_') ? (applications[0]?.source??p.source) : undefined;
  return [{supplierSource,shared,otherVehicles,related:relatedApplications(p.fitments,intent),id:`research:${p.id}`,name:CATEGORY[p.category].label,description:p.name_en??null,manufacturer:p.manufacturer??null,supplier:p.supplier??null,identifierLabel:scopeEvidence?.startsWith('supplier_')?'رقم المورد':scopeEvidence==='dealer_part_number'?'رقم كتالوج إم جي مصر':scopeEvidence==='regional_catalog_number'?'رقم الكتالوج الإقليمي':p.identifier_label==='Supplier catalog number'?'رقم الكتالوج لدى المورد':p.identifier_label??'المرجع الفني للمنتج',scopeEvidence,scopeWarning,mpn:p.mpn,category:p.category,status:'research' as const,applications,referenceCount:p.references.length}];
 });
}
type Ref=ResearchProduct['references'][number];
function sameReference(a:Ref,b:Ref){
 return !!a.issuer?.trim()&&!/^(?:unknown|unresolved|n\/a)$/i.test(a.issuer.trim())&&!!numberKey(a.oe_number)&&a.issuer.trim().toLowerCase()===b.issuer?.trim().toLowerCase()&&numberKey(a.oe_number)===numberKey(b.oe_number);
}
export function relatedReferences(products:ResearchProduct[],part:ResearchProduct){
 return products.filter(p=>p.id!==part.id&&p.category===part.category&&p.references.some(a=>part.references.some(b=>sameReference(a,b))));
}
