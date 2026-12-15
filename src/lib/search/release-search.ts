import {CATEGORY, numberKey, canonicalBrand, groupIncludes, modelForMake, scopeMatches, type Intent, type RegionalReference, type Scope, type VehicleName} from './intent';
import {compareApplications,relatedApplications,type SearchHit} from './research-preview';

type Row=Record<string,unknown>;
export type CatalogSql=(strings:TemplateStringsArray,...values:unknown[])=>PromiseLike<Row[]>;
export type ActiveCatalog={sha:string|null;vehicles:VehicleName[];registered:(VehicleName&{id:number})[]};

// Fetch the names and release pointer in the same snapshot. Subsequent reads
// check the pointer again so a withdrawn release can never be queried by ID.
export async function activeCatalog(sql:CatalogSql, includeRegistered=true, cachedSha:string|null=null):Promise<ActiveCatalog>{
 const rows=await sql`WITH active AS (SELECT sha FROM carzbot_catalog.active_release WHERE slot=1)
 SELECT a.sha, NULL::integer AS id, f.brand, f.model, f.engines, f.first_month, f.dated, f.regional, f.windows FROM active a LEFT JOIN LATERAL (
   SELECT claim->>'brand' AS brand,claim->>'model' AS model,string_agg(DISTINCT claim->>'engine_code',';') AS engines,
     min(coalesce(claim->>'model_year',claim->>'production_from')) AS first_month,
     jsonb_agg(DISTINCT jsonb_build_array(product_id,coalesce(claim->>'model_year',claim->>'production_from'),coalesce(claim->>'model_year',claim->>'production_to')))
       FILTER (WHERE coalesce(claim->>'model_year',claim->>'production_from') IS NOT NULL AND (claim->>'evidence_level') IS DISTINCT FROM 'regional_model') AS windows,
     count(DISTINCT product_id) FILTER (WHERE coalesce(claim->>'model_year',claim->>'production_from') IS NOT NULL) AS dated,
     count(DISTINCT product_id) FILTER (WHERE claim->>'evidence_level'='regional_model') AS regional
   FROM carzbot_catalog.claims WHERE sha=a.sha AND kind='fitment' AND a.sha IS DISTINCT FROM ${cachedSha}::text GROUP BY 1,2
 ) f ON true
 UNION ALL SELECT NULL,m.id,c.name_ar,m.name_ar,NULL,NULL,NULL,NULL,NULL FROM car_models m JOIN car_makes c ON c.id=m.make_id WHERE ${includeRegistered}`;
 const catalog:ActiveCatalog={sha:null,vehicles:[],registered:[]};
 for(const row of rows){
   if(row.sha)catalog.sha=String(row.sha);
   if(!row.brand||!row.model)continue;
   const name={brand:String(row.brand),model:String(row.model)};
   if(row.id!=null)catalog.registered.push({...name,id:Number(row.id)});
   else catalog.vehicles.push({...name,windows:Array.isArray(row.windows)?row.windows:[],datedParts:Number(row.dated),regionalParts:Number(row.regional),firstListing:row.first_month?Number(String(row.first_month).slice(0,4)):undefined,engines:String(row.engines??'').split(/[;,/]+/).map(v=>v.trim()).filter(Boolean)});
 }
 return catalog;
}

// Count distinct products per calendar year across all engine variants.
// Neither a model-directory year nor an undated manual can create coverage.
export function catalogYears(vehicles:VehicleName[],target:VehicleName,through=new Date().getUTCFullYear()){
 const byYear=new Map<number,Set<string>>();
 const brand=canonicalBrand(target.brand),model=modelForMake(brand,target.model);
 for(const row of vehicles){
   if(canonicalBrand(row.brand)!==brand||
     (modelForMake(brand,row.model)!==model&&!groupIncludes(row,model)))continue;
   for(const [product,from,to] of row.windows??[]){
     if(!/^\d{4}/.test(from)||to&&!/^\d{4}/.test(to))continue;
     const first=Math.max(1900,Number(from.slice(0,4)));
     const last=to?Math.min(through,Number(to.slice(0,4))):through;
     for(let year=first;year<=last;year++){
       const products=byYear.get(year)??new Set<string>();
       products.add(product);
       byYear.set(year,products);
     }
   }
 }
 return [...byYear].map(([year,products])=>({year,products:products.size})).sort((a,b)=>b.year-a.year);
}

function applicationNames(vehicles:VehicleName[],intent:Intent){
 if(!intent.brand&&!intent.model)return null;
 const vehicleOnly={...intent,side:null,powerKw:null,positions:[],engineCode:null,engineHint:null,generation:null,year:null};
 return vehicles.filter(name=>scopeMatches(name,vehicleOnly)).map(({brand,model})=>({brand,model}));
}

// Page by product, never by claim. A product can have many applications and
// every row must be available when evaluating two independent vehicle scopes.
async function productPage(sql:CatalogSql,sha:string,intent:Intent,names:VehicleName[]|null,after:string){
 const number=intent.exactNumber;
 return sql`WITH active AS (
  SELECT sha FROM carzbot_catalog.active_release WHERE slot=1 AND sha=${sha}
 ), candidates AS (
  SELECT DISTINCT c.product_id FROM carzbot_catalog.claims c JOIN active USING(sha)
  WHERE c.product_id>${after} AND (${intent.category}::text IS NULL OR c.category=${intent.category})
   AND (${intent.oeIssuer??null}::text IS NULL OR
        (c.kind='oe_reference' AND upper(trim(c.claim->>'issuer'))=${intent.oeIssuer??null}
         AND upper(regexp_replace(c.number_key,'[^a-zA-Z0-9]','','g'))=${number}))
   AND (${number}::text IS NULL
        OR upper(regexp_replace(c.manufacturer||c.mpn,'[^a-zA-Z0-9]','','g'))=${number}
        OR upper(regexp_replace(c.mpn,'[^a-zA-Z0-9]','','g'))=${number}
        OR upper(regexp_replace(c.number_key,'[^a-zA-Z0-9]','','g'))=${number})
   AND (${names===null} OR c.product_id IN (
     SELECT f.product_id FROM jsonb_to_recordset(${JSON.stringify(names??[])}::text::jsonb) AS n(brand text,model text)
     JOIN carzbot_catalog.claims f ON f.claim->>'brand'=n.brand AND f.claim->>'model'=n.model
     JOIN active USING(sha) WHERE f.kind='fitment'
   ))
  ORDER BY c.product_id LIMIT 64
 )
 SELECT c.product_id,c.manufacturer,c.mpn,c.category,c.kind,c.claim,c.source
 FROM candidates JOIN carzbot_catalog.claims c USING(product_id) JOIN active USING(sha)
 ORDER BY c.product_id,c.id`;
}

function manual(scope:Scope,row:Row){
 if(scope.brand==='VGV'&&scope.evidence_level==='regional_model'&&scope.model_codes?.length&&
   /^https:\/\/vgvmotor\.ru\/upload\/docs\/[a-z0-9-]+\.pdf#page=\d+$/.test(String(row.source))){
   return {model:String(scope.model),codes:scope.model_codes,source:String(row.source)};
 }
}

function matches(rows:Row[],intent:Intent){
 const all=new Map<string,Scope[]>(), hits=new Map<string,SearchHit>();
 for(const row of rows){
   const id=String(row.product_id),category=String(row.category);
   let hit=hits.get(id);
   if(!hit){
     hit={id,name:CATEGORY[category]?.label??category,description:null,manufacturer:String(row.manufacturer),
       supplier:null,identifierLabel:'المرجع الفني للمنتج',scopeEvidence:null,scopeWarning:null,mpn:String(row.mpn),
       category,status:'published',applications:[],referenceCount:0};
     hits.set(id,hit);
     all.set(id,[]);
   }
   if(row.kind==='fitment'){
     const scope=row.claim as Scope;
     if(scope.evidence_level==='regional_model')hit.scopeEvidence='regional_model';
     const record=manual(scope,row);
     if(record)(hit.manuals??=[]).push(record);
     all.get(id)!.push(scope);
     if(scopeMatches(scope,intent))hit.applications.push({...scope,source:String(row.source)});
   }else if(row.kind==='oe_reference'){
     hit.referenceCount++;
     const raw=row.claim as {issuer?:string;oe_number?:string;issuer_source?:string};
     const issuer=raw.issuer?.trim(),number=raw.oe_number?.trim();
     if(!issuer||!number||/^(unknown|unresolved|n\/a)$/i.test(issuer))continue;
     const matched=numberKey(number)===intent.exactNumber&&(!intent.oeIssuer||issuer.toUpperCase()===intent.oeIssuer);
     const source=String(row.source);
     if(!/^https:\/\//i.test(source))continue;
     (hit.oeReferences??=[]).push({issuer,number,matched,source,
       issuerSource:raw.issuer_source?.startsWith('https://')?raw.issuer_source:undefined});
   }
 }
 const scoped=intent.brand||intent.model||intent.year||intent.engineCode||intent.engineHint||intent.generation||intent.powerKw!=null||intent.side||intent.positions?.length;
 return [...hits.values()].filter(h=>!scoped||h.applications.length)
   .map(hit=>({...hit,related:relatedApplications(all.get(hit.id)!,intent)}));
}

// Model-only entries are distinct from year-scoped search hits. Reuse the same
// release page and apply every constraint except year on both sides.
function regionalReferences(rows:Row[],intent:Intent){
 const {compareWith,...left}=intent;
 const refs=new Map<string,RegionalReference>();
 const targets=[left,...(compareWith?[{...left,...compareWith}]:[])];
 for(const row of rows){
   const scope=row.claim as Scope;
   if(row.kind!=='fitment'||scope.evidence_level!=='regional_model'||scope.brand!=='VGV')continue;
   const id=String(row.product_id);
   const ref:RegionalReference=refs.get(id)??{id,mpn:String(row.mpn),category:String(row.category),qualifier:String(scope.qualifier),models:[] as string[]};
   const record=manual(scope,row);
   if(record)(ref.manuals??=[]).push(record);
   ref.models.push(String(scope.model));
   refs.set(id,ref);
 }
 return [...refs.values()].filter(ref=>targets.every(target=>rows.some(row=>
    row.product_id===ref.id&&row.kind==='fitment'&&(row.claim as Scope).evidence_level==='regional_model'&&
    scopeMatches(row.claim as Scope,{...target,year:null}))));
}

export async function publishedHits(sql:CatalogSql,catalog:ActiveCatalog,intent:Intent,regional?:RegionalReference[]){
 if(!catalog.sha||intent.unresolvedVehicle||intent.mode==='unknown')return [];
 const {compareWith,...left}=intent;
 const names=applicationNames(catalog.vehicles,left);
 if(names?.length===0)return [];
 // Suppress undated suggestions before the earliest observed production
 // period. This boundary never adds a date to the regional reference.
 const showRegional=regional&&left.brand==='VGV'&&left.model&&(left.year||compareWith)&&
   [left,...(compareWith?[{...left,...compareWith}]:[])].every(target=>
     target.brand==='VGV'&&(!target.year||catalog.vehicles.some(v=>v.firstListing&&v.firstListing<=target.year!&&
       scopeMatches(v,{...target,year:null,positions:[],side:null,powerKw:null,engineCode:null,engineHint:null}))));
 const output:SearchHit[]=[];
 let cursor='';
 while(output.length<50){
   const rows=await productPage(sql,catalog.sha,left,names,cursor);
   if(regional&&showRegional){
     regional.push(...regionalReferences(rows,intent));
   }
   const first=matches(rows,left);
   output.push(...(compareWith?compareApplications(first,matches(rows,{...left,...compareWith}),intent):first));
   if(new Set(rows.map(r=>r.product_id)).size<64)break;
   cursor=String(rows.at(-1)!.product_id);
 }
 const hits=output.slice(0,50);
 if(!compareWith&&hits.some(h=>h.referenceCount)){
   const shared=await referenceLinks(sql,hits.filter(h=>h.referenceCount).map(h=>h.id),catalog.sha);
   for(const hit of hits){
     const linked=new Map<string,typeof shared[number]['link']>();
     for(const {owner,link} of shared){
       if(owner!==hit.id)continue;
       const key=link.id+'|'+link.issuer;
       const first=linked.get(key);
       if(!first)linked.set(key,{...link});
       else first.oe+=' · '+link.oe;
     }
     hit.shared=[...linked.values()];
   }
 }
 return hits;
}

export async function referenceLinks(sql:CatalogSql,ids:string[],sha:string|null=null){
 const rows=await sql`WITH active AS (
   SELECT sha FROM carzbot_catalog.active_release WHERE slot=1 AND (${sha}::text IS NULL OR sha=${sha})
 ), refs AS (
   SELECT DISTINCT c.product_id AS owner,lower(trim(c.claim->>'issuer')) AS issuer,c.number_key,c.category
   FROM carzbot_catalog.claims c JOIN active USING(sha)
   WHERE c.kind='oe_reference' AND c.product_id IN (SELECT jsonb_array_elements_text(${JSON.stringify(ids)}::text::jsonb))
     AND trim(c.number_key)<>'' AND lower(trim(c.claim->>'issuer')) NOT IN ('','unknown','unresolved','n/a')
 )
 SELECT r.owner,linked.* FROM refs r CROSS JOIN LATERAL (
   SELECT DISTINCT c.product_id,c.manufacturer,c.mpn,c.claim->>'issuer' AS issuer,c.claim->>'oe_number' AS oe
   FROM carzbot_catalog.claims c JOIN active USING(sha) WHERE c.kind='oe_reference'
     AND c.category=r.category AND lower(trim(c.claim->>'issuer'))=r.issuer
     AND c.number_key=r.number_key AND c.product_id<>r.owner ORDER BY c.product_id LIMIT 100
 ) linked ORDER BY r.owner,linked.product_id,linked.issuer,linked.oe`;
 return rows.map(r=>({owner:String(r.owner),link:{id:String(r.product_id),maker:String(r.manufacturer),
   mpn:String(r.mpn),issuer:String(r.issuer),oe:String(r.oe)}}));
}
