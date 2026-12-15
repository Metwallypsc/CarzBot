import {CATEGORY, canonicalBrand, numberKey, scopeMatches, type Intent} from './intent';
import {hiddenResearchCategory, type NumberLink, type ResearchProduct, type SearchHit} from './research-preview';

type Product = ResearchProduct;
const supplier=(part:Product)=>!!part.supplier;
function describe(part:Product, number:string, issuer?:string):NumberLink {
  const vehicles=[...new Set(part.fitments.map(f=>{
    const make=canonicalBrand(String(f.brand)),model=String(f.model);
    return model.toLowerCase().startsWith(make.toLowerCase()+' ')?model:make+' '+model;
  }))];
  return {id:'research:'+part.id,maker:part.manufacturer??part.supplier??'',mpn:part.mpn,number,issuer,vehicles};
}

// Join only one step. A printed supplier number is not an issuer-qualified OE
// reference. It may point to a record but cannot donate a vehicle, year or engine.
export function numberLinks(part:Product, products:Product[]):NumberLink[]{
  if(hiddenResearchCategory(part.category))return [];
  const links:NumberLink[]=[];
  for(const other of products){
    if(other.category!==part.category||other.id===part.id||(!supplier(other)&&!supplier(part)))continue;
    const a=numberKey(part.mpn),b=numberKey(other.mpn);
    if(!a||!b)continue;
    if(a===b){links.push(describe(other,part.mpn));continue;}
    const ref=(supplier(part)&&other.references.find(r=>numberKey(r.oe_number)===a))||
      (supplier(other)&&part.references.find(r=>numberKey(r.oe_number)===b));
    if(ref && ref.issuer && !/^(unknown|unresolved|n\/a)$/i.test(ref.issuer.trim()))
      links.push(describe(other,ref.oe_number,ref.issuer));
  }
  return links;
}

// Only use the same manufacturer, category and part number to locate
// independent references. Applications stay with their original record.
type Identity = Pick<Product,'category'|'manufacturer'|'mpn'>;
export function sameProduct(a:Identity,b:Identity){
  return !!a.manufacturer && a.manufacturer===b.manufacturer && a.category===b.category &&
    !!numberKey(a.mpn) && numberKey(a.mpn)===numberKey(b.mpn);
}

export function connectResults(hits:SearchHit[],products:Product[],intent:Intent){
  if(intent.unresolvedVehicle||intent.mode==='unknown'||(!intent.brand&&!intent.exactNumber)||intent.side||intent.compareWith?.side)return;
  const byId=new Map(products.map(p=>['research:'+p.id,p]));
  if(!intent.compareWith){
    for(const hit of hits){
      const p=hit.status==='published' ? products.find(candidate=>!candidate.supplier&&sameProduct(hit,candidate)) : byId.get(hit.id);
      if(!p)continue;
      const links=numberLinks(p,products);
      if(links.length)hit.numberLinks=links;
    }
    return;
  }
  // A supplier comparison is its own evidence card. It is never a technical
  // application or a fallback for an unavailable year, engine or generation.
  const {compareWith,...left}=intent;
  const right={...left,...compareWith};
  if([left,right].some(i=>i.year||i.engineHint||i.engineCode||i.generation)||left.brand===right.brand&&left.model===right.model)return;
  const seen=new Set<string>();
  for(const part of products){
    if(!CATEGORY[part.category]||!supplier(part)||hiddenResearchCategory(part.category)||intent.category&&part.category!==intent.category)continue;
    if(!part.fitments.some(f=>!f.production_from&&!f.model_year&&scopeMatches(f,left)))continue;
    const code=numberKey(part.mpn);
    const id=part.category+':'+code;
    if(!code||seen.has(id))continue;
    const second=products.find(p=>supplier(p)&&p.category===part.category&&numberKey(p.mpn)===code&&p.fitments.some(f=>!f.production_from&&!f.model_year&&scopeMatches(f,right)));
    if(!second)continue;
    seen.add(id);
    const links=[...new Set([part,second])].map(p=>describe(p,part.mpn));
    hits.push({id:'research:comparison:'+id,name:CATEGORY[part.category].label,category:part.category,
      description:null,manufacturer:null,supplier:null,identifierLabel:'رقم المورد',mpn:part.mpn,
      scopeEvidence:'supplier_number_comparison',scopeWarning:null,status:'research',numberComparison:links,
      applications:[],referenceCount:0});
  }
}
