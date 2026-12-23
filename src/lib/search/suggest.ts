import 'server-only';
import {sqlClient} from '@/db';
import {activeCatalog,type ActiveCatalog} from './release-search';
import {registry,identityKey} from './registry';
import {vehicleLabel} from './vehicle-types';
import {translator} from '../translate';
import {modelDirectory} from './discovery';
import {CATEGORY,catalogNames,canonicalBrand,modelForMake,knownBrands,knownModels,norm} from './intent';
import {trustarListings} from './trustar';
import {previewProducts} from './local-preview';
import {familyVehicleNames} from './families';
import {evVehicleNames} from './ev';
import {damerauDistance} from './fuzzy';
import {typesenseSuggestV2} from './typesense-v2';
type Entry={label:string;terms:string[];priority:number};
type Registry=Awaited<ReturnType<typeof registry>>;
let index:{catalog:ActiveCatalog;directory:Registry;items:Entry[]}|undefined;
function entries(catalog:ActiveCatalog,directory:Registry){
 const seen=new Set<string>();
 const items=new Map<string,Entry>();
 function add(label:string,aliases:string[],priority:number){
  const k=norm(label);
  if(items.has(k)||!k)return;
  items.set(k,{label,terms:[...new Set([label,...aliases].map(norm).filter(t=>t.length>=2))],priority});
 }
 for(const cat of Object.values(CATEGORY))add(cat.label,cat.aliases,0);
 const branded=new Map<string,string[]>(),models=new Map<string,string[]>();
 for(const [term,b] of knownBrands)branded.set(b,[...(branded.get(b)??[]),term]);
 for(const [term,m] of knownModels)models.set(m,[...(models.get(m)??[]),term]);
 function vehicle(brand:string,model:string,priority:number){
  if(!brand||!model)return;
  const key=identityKey({brand,model});
  if(seen.has(key))return;
  seen.add(key);
  const name=vehicleLabel(brand,model);
  const short=modelForMake(brand,model);
  const aliases=models.get(short)??[];
  const make=branded.get(canonicalBrand(brand))??[];
  add(name,[model,short,...aliases,...make.flatMap(b=>[b+' '+model,...aliases.map(a=>b+' '+a)])],priority);
 }
 for(const v of familyVehicleNames())vehicle(v.brand,v.model,1);
 for(const v of evVehicleNames())vehicle(v.brand,v.model,1);
 add('أدابتور شحن سريع DC (CCS2 إلى GB/T)',['ادابتور شحن سريع','شحن سريع','ccs2 to gbt','dc adapter','تحويلة شحن سريع'],0);
 add('كابل شحن AC (Type 2 إلى GB/T)',['كابل شحن','وصلة شحن','type 2 to gbt','ev cable','تحويلة شحن'],0);
 add('شاحن منزلي للسيارات الكهربائية',['شاحن منزلي','شاحن بيت','home charger','wallbox'],0);
 add('فلتر تبريد بطارية الهايبرد',['فلتر بطارية الهايبرد','hv battery filter','hybrid battery filter'],0);
 for(const v of catalogNames(catalog.vehicles))vehicle(v.brand,v.model==='Dasheng / Dashing'?'Dashing':v.model,1);
 for(const p of [...previewProducts(catalog.sha===null&&process.env.VERCEL!=='1'),...trustarListings()])for(const f of p.fitments)vehicle(String(f.brand??''),String(f.model??''),1);
 for(const v of catalog.registered)vehicle(v.brand,v.model,1);
 for(const v of directory.models)vehicle(v.brand,v.model,v.providers.includes('mg_egypt')?2:3);
 for(const v of modelDirectory())vehicle(v.brand,v.model,2);
 index={catalog,directory,items:[...items.values()]};
 return index.items;
}
// Fast typo tolerance: handles extra/missing/wrong/transposed/repeated letters cleanly without touching digits.
// Also matches against the first word of multi-word phrases (e.g. "فلتل" -> "فلتر زيت", "تويوتاا" -> "تويوتا كورولا").
function near(a:string,b:string){
 if(a.length<3||/\d| /.test(a))return false;
 const target=b.includes(' ')?b.split(' ')[0]:b;
 if(!target||target.length<3||/\d/.test(target))return false;
 const sqA=a.replace(/(.)\1+/gu,'$1');
 const sqB=target.replace(/(.)\1+/gu,'$1');
 if(sqA.length>=3&&sqB.startsWith(sqA))return true;
 if(a.length<4||Math.abs(a.length-target.length)>2)return false;
 if(a.length<=5&&target[0]!==a[0]&&!(target[0]===a[1]&&target[1]===a[0]))return false;
 const maxDist=a.length>=7?2:1;
 return damerauDistance(a,target,maxDist)<=maxDist;
}
// Recheck publication and administrator edits before reusing the index.
let refreshing:Promise<Entry[]>|undefined;
async function suggestionDirectory(){
 return refreshing??=Promise.all([
   activeCatalog(sqlClient,true,index?.catalog.sha).catch(e=>{
     if(process.env.VERCEL==='1')throw e;
     return {sha:null,vehicles:[],registered:[]} as ActiveCatalog;
   }),
   registry()
 ]).then(([catalog,directory])=>{
   if(index?.catalog.sha===catalog.sha&&catalog.sha!==null){
     if(index.directory===directory&&JSON.stringify(index.catalog.registered)===JSON.stringify(catalog.registered))return index.items;
     catalog.vehicles=index.catalog.vehicles;
   }
   return entries(catalog,directory);
 }).finally(()=>{refreshing=undefined;});
}
// Fast Franco-Arabic prefix map for instant autocomplete as normal Egyptian users type in Latin characters
const FRANCO_SUGGEST_PREFIX: Readonly<Record<string, string>> = {
  felter: 'فلتر',
  flter: 'فلتر',
  zait: 'زيت',
  zeet: 'زيت',
  faramel: 'تيل فرامل',
  teel: 'تيل',
  bojyhat: 'بوجيهات',
  bogehat: 'بوجيهات',
  takyeef: 'تكييف',
  takyef: 'تكييف',
  takeef: 'تكييف',
  mosa3deen: 'مساعدين',
  mosa3din: 'مساعدين',
  batarya: 'بطارية',
  masahat: 'مساحات',
  kabl: 'كابل',
  sha7n: 'شحن',
  shahen: 'شاحن',
};

const SUGGEST_CACHE = new Map<string, { ts: number; items: string[] }>();
const SUGGEST_CACHE_TTL_MS = 60_000;

export async function suggestions(raw:string,en=false){
 if(raw.trim().length<2)return [];
 const cacheKey = `${en ? '1' : '0'}:${raw.trim().toLowerCase()}`;
 const cached = SUGGEST_CACHE.get(cacheKey);
 if (cached && Date.now() - cached.ts < SUGGEST_CACHE_TTL_MS) return cached.items;
 const directory=await suggestionDirectory();
 const t=translator(en);
 const rawTokens=raw.trim().split(/\s+/);
 const tokens=rawTokens.map(tok => FRANCO_SUGGEST_PREFIX[tok.toLowerCase()] ?? tok);
 const original=norm(raw);
 const out=new Map<string,number>();
 for(let size=Math.min(4,tokens.length);size>0;size--){
  const tail=norm(tokens.slice(-size).join(' '));
  if(tail.length<2||/^\d+$/.test(tail))continue;
  const prefix=tokens.slice(0,-size);
  for(const entry of directory){
   const exact=entry.terms.some(t=>t.startsWith(tail));
   if(!exact&&(size!==1||entry.priority>2||!entry.terms.some(t=>near(tail,t))))continue;
   const label=[...prefix,entry.priority===0?t(entry.label):entry.label].join(' ');
   if(norm(label)===original||label.length>500)continue;
   const score=(4-size)*1000+(exact?0:250)+entry.priority*60+entry.label.length;
   if((out.get(label)??Infinity)>score)out.set(label,score);
  }
  if(out.size>=5)break;
 }
 const baseResult = [...out].sort((a,b)=>a[1]-b[1]).slice(0,5).map(([label])=>label);
 let result = baseResult;
 if (baseResult.length < 5 && raw.trim().length >= 3) {
   const extra = await typesenseSuggestV2(raw.trim(), en, 5 - baseResult.length).catch(() => []);
   if (extra.length) {
     const seenNorm = new Set(baseResult.map(norm));
     result = [...baseResult];
     for (const item of extra) {
       if (!seenNorm.has(norm(item))) {
         seenNorm.add(norm(item));
         result.push(item);
       }
       if (result.length >= 5) break;
     }
   }
 }
 if (SUGGEST_CACHE.size > 250) SUGGEST_CACHE.clear();
 SUGGEST_CACHE.set(cacheKey, { ts: Date.now(), items: result });
 return result;
}
