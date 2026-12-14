import 'server-only';
import {sqlClient} from '@/db';
import {activeCatalog,type ActiveCatalog} from './release-search';
import {translator} from '../translate';
import {modelDirectory} from './discovery';
import {CATEGORY,canonicalBrand,canonicalModel,knownBrands,knownModels,norm} from './intent';
import {trustarListings} from './trustar';
import {previewProducts} from './local-preview';
type Entry={label:string;terms:string[];priority:number};
let index:{sha:string|null;items:Entry[]}|undefined;
function entries(catalog:ActiveCatalog){
 if(index?.sha===catalog.sha)return index.items;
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
  const name=model.startsWith(brand+' ')?model:brand+' '+model;
  const short=brand==='MG'&&/^[56]$/.test(model)?'mg '+model:canonicalModel(model);
  const aliases=models.get(short)??[];
  const make=branded.get(canonicalBrand(brand))??[];
  add(name,[model,...aliases,...make.flatMap(b=>[b+' '+model,...aliases.map(a=>b+' '+a)])],priority);
 }
 for(const v of catalog.vehicles)vehicle(v.brand,v.model==='Dasheng / Dashing'?'Dashing':v.model,1);
 for(const p of [...previewProducts(),...trustarListings()])for(const f of p.fitments)vehicle(String(f.brand??''),String(f.model??''),1);
 for(const v of modelDirectory())vehicle(v.brand,v.model,2);
 index={sha:catalog.sha,items:[...items.values()]};
 return index.items;
}
// One edit, including a transposition. Never fuzzy-match numbers or silently rewrite input.
function near(a:string,b:string){
 if(a.length<4||Math.abs(a.length-b.length)>1||/\d| /.test(a+b))return false;
 let i=0;
 while(i<a.length&&a[i]===b[i])i++;
 if(a.length===b.length)return a.slice(i+1)===b.slice(i+1)||
   (a[i]===b[i+1]&&a[i+1]===b[i]&&a.slice(i+2)===b.slice(i+2));
 return a.length>b.length?a.slice(i+1)===b.slice(i):b.slice(i+1)===a.slice(i);
}
// Only cache non-personal completion terms. Searches always recheck the active
// release. Empty catalogs avoid a network round trip on each keystroke.
let emptyUntil=0;
let refreshing:Promise<Entry[]>|undefined;
async function suggestionDirectory(){
 if(index?.sha===null&&Date.now()<emptyUntil)return index.items;
 // A matching SHA returns only the release pointer. Reuse the entries built for it.
 return refreshing??=activeCatalog(sqlClient,false,index?.sha).then(catalog=>{
   if(!catalog.sha)emptyUntil=Date.now()+15000;
   return entries(catalog);
 }).finally(()=>{refreshing=undefined;});
}
export async function suggestions(raw:string,en=false){
 if(raw.trim().length<2)return [];
 const directory=await suggestionDirectory();
 const t=translator(en);
 const tokens=raw.trim().split(/\s+/);
 const original=norm(raw);
 const out=new Map<string,number>();
 for(let size=Math.min(4,tokens.length);size>0;size--){
  const tail=norm(tokens.slice(-size).join(' '));
  if(tail.length<2||/^\d+$/.test(tail))continue;
  const prefix=tokens.slice(0,-size);
  for(const entry of directory){
   const exact=entry.terms.some(t=>t.startsWith(tail));
   if(!exact&&(size!==1||entry.priority===2||!entry.terms.some(t=>near(tail,t))))continue;
   const label=[...prefix,entry.priority===0?t(entry.label):entry.label].join(' ');
   if(norm(label)===original||label.length>500)continue;
   const score=(4-size)*1000+(exact?0:250)+entry.priority*60+entry.label.length;
   if((out.get(label)??Infinity)>score)out.set(label,score);
  }
  if(out.size>=5)break;
 }
 return [...out].sort((a,b)=>a[1]-b[1]).slice(0,5).map(([label])=>label);
}
