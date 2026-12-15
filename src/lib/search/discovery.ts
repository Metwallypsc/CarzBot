import 'server-only';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import photos from './vehicle-photos.json';
import groups from './vehicle-groups.json';
import { previewEnabled } from './local-preview';
import { canonicalBrand, canonicalModel, matchesDisplacement, nameSelector, norm, type Intent, type VehicleName } from './intent';
import type { SearchHit } from './research-preview';
import type { VehicleInfo } from './vehicle-types';

// Node 22 ships SQLite. The application also supports a catalog-only startup without the local imports.
type Reader = {prepare(sql:string):{all(...args:(string|number|null)[]):unknown[]}; close():void};
type Builtin = {DatabaseSync:new (file:string,options:{readOnly:true})=>Reader};
export function readPreviewIndex<T>(file:'discovery.sqlite'|'generations.sqlite'|'trustar.sqlite',fallback:T,fn:(db:Reader)=>T):T {
  if(process.env.NODE_ENV!=='development'||!previewEnabled())return fallback;
  const path=file==='trustar.sqlite'?join(process.cwd(),'data_engine','raw','trustar','index.sqlite'):file==='discovery.sqlite'?join(process.cwd(),'data_engine','discovery.sqlite'):join(process.cwd(),'data_engine','generations.sqlite');
  if(!existsSync(path))return fallback;
  const sqlite=process.getBuiltinModule?.('node:sqlite') as Builtin|undefined;
  if(!sqlite)return fallback;
  const db=new sqlite.DatabaseSync(path,{readOnly:true});
  try{return fn(db);}finally{db.close();}
}
// SQLite yields null-prototype rows. Server-rendered search restores require plain objects.
const rows=<T extends object>(db:Reader,sql:string,...args:(string|number|null)[])=>(db.prepare(sql).all(...args) as T[]).map(row=>({...row}));
let directory:VehicleName[]|undefined;
export function modelDirectory(){
 if(!previewEnabled())return [];
 return directory??=readPreviewIndex('discovery.sqlite',[],db=>rows<VehicleName>(db,'SELECT brand,model FROM models ORDER BY brand,model_key'));
}
let selectNames:ReturnType<typeof nameSelector>|undefined;
export function discoverNames(q:string){
  if(!previewEnabled())return [];
  if(!selectNames){
    const models=modelDirectory();
    const generations=readPreviewIndex('generations.sqlite',[],db=>rows<VehicleName>(db,'SELECT DISTINCT brand,model FROM engines'));
    selectNames=nameSelector([...models,...generations]);
  }
  return selectNames(q);
}

const families=Object.entries(groups);
export function vehicleFamily(brand:string){
 const family=families.find(([,makes])=>makes.some(make=>norm(make)===norm(canonicalBrand(brand))));
 return {parent:family?.[0]??null,groupBrands:family?.[1]??[]};
}

export function localPhoto(make:string,model:string){
 return photos[norm(canonicalBrand(make)+' '+canonicalModel(model)).replaceAll(' ','-') as keyof typeof photos];
}

export function vehicleInfo(brand:string,model:string,year:number|null):VehicleInfo|null {

  const make=canonicalBrand(brand),key=make==='MG'&&/^[56]$/.test(model)?'mg '+model:canonicalModel(model);
  const {parent,groupBrands}=vehicleFamily(make);
  const info=readPreviewIndex<VehicleInfo|null>('discovery.sqlite',null,db=>{
    const entry=rows<VehicleName>(db,'SELECT model,brand FROM models WHERE brand=? AND model_key=?',make,key)[0];
    if(!entry)return null;
    const years=rows<VehicleInfo['years'][number]>(db,'SELECT year,origin,source FROM years WHERE brand=? AND model_key=? ORDER BY year DESC',make,key);
    const filterYears=rows<{year:number}>(db,'SELECT DISTINCT year FROM listings WHERE brand=? AND model_key=? ORDER BY year DESC',make,key).map(x=>x.year);
    const history=rows<NonNullable<VehicleInfo['history']>[number]>(db,'SELECT generation,start,end,kind,market,source FROM history WHERE brand=? AND model_key=? ORDER BY start DESC LIMIT 16',make,key);
    return {...entry,parent,years,filterYears,generations:[],history};
  });
  const generations=readPreviewIndex('generations.sqlite',[],db=>rows<VehicleInfo['generations'][number]>(db,
    `SELECT DISTINCT generation,start,end,label FROM engines WHERE brand=? AND model_key=?
      AND (? IS NULL OR (start<=? AND (end IS NULL OR end>=?))) ORDER BY start DESC,generation,label LIMIT 12`,
    make,key,year,year,year));
  const photo=localPhoto(make,key);
  if(!info&&!generations.length&&!photo&&!parent)return null;
  return {...(info??{brand:make,model:key.toUpperCase(),parent,years:[],filterYears:[]}),generations,photo,parent,groupBrands};
}

export function vehicleDirectory(brand:string){
  const make=canonicalBrand(brand);
  return readPreviewIndex('discovery.sqlite',[],db=>rows<{brand:string;model:string;parent:string|null}>(db,
    'SELECT brand,model,parent FROM models WHERE brand=? ORDER BY model_key LIMIT 250',make));
}

type FilterRow={id:string;maker:string;mpn:string;brand:string;model:string;year:number;engine:string;row_id:number};
type Side=Pick<Intent,'brand'|'model'|'year'|'engineCode'|'engineHint'>;
function oilRows(db:Reader,side:Side,number:string|null){
  if(side.engineCode)return [];
  const fields='SELECT f.id,f.maker,f.mpn,m.brand,m.model,l.year,l.engine,l.row_id FROM filters f JOIN listings l ON f.id=l.product JOIN models m USING(brand,model_key)';
  if(side.brand&&side.model&&side.year){
    return rows<FilterRow>(db,fields+` WHERE l.brand=? AND l.model_key=? AND l.year=? AND (? IS NULL OR f.number_key=?)
      ORDER BY f.id,l.engine,l.row_id`,side.brand,side.model,side.year,number,number).filter(row=>matchesDisplacement(row.engine,side.engineHint));
  }
  if(number&&!side.brand&&!side.model&&!side.year){
    return rows<FilterRow>(db,fields+' WHERE f.number_key=? ORDER BY l.year DESC,l.brand,l.model_key,l.engine,l.row_id LIMIT 24',number);
  }
  return [];
}
export function oilLeads(intent:Intent):SearchHit[]{
  if(!previewEnabled()||intent.unresolvedVehicle||intent.side||intent.compareWith?.side||intent.generation||intent.compareWith?.generation||
    (intent.category!=='oil_filter'&&(intent.category||!intent.exactNumber)))return [];
  return readPreviewIndex<SearchHit[]>('discovery.sqlite',[],db=>{
    const input=intent.exactNumber??'';
    const prefix=['WIX','MOBIL1','MICROGARD','KN'].find(p=>input.startsWith(p)&&input.length>p.length);
    const left=oilRows(db,intent,prefix?input.slice(prefix.length):intent.exactNumber)
      .filter(r=>!prefix||r.maker.toUpperCase().replace(/[^A-Z0-9]/g,'')===prefix);
    if(!left.length)return [];
    const right=intent.compareWith?oilRows(db,intent.compareWith,null):[];
    const source=rows<{value:string}>(db,"SELECT value FROM meta WHERE name='oilSource'")[0].value;
    const results:SearchHit[]=[];
    for(const id of new Set(left.map(r=>r.id))){
      const first=left.filter(r=>r.id===id),second=right.filter(r=>r.id===id);
      if(intent.compareWith&&!second.length)continue;
      const {maker,mpn}=first[0];
      // Keep discrete reported years. Filling gaps in a range would imply
      // evidence we do not have. These are community rows only.
      const oilVehicles=!intent.compareWith&&intent.brand&&intent.model?rows<VehicleName & {years:string}>(db,
        `SELECT m.brand,m.model,group_concat(DISTINCT l.year) AS years FROM listings l JOIN models m USING(brand,model_key)
         WHERE l.product=? AND NOT (l.brand=? AND l.model_key=?) GROUP BY m.brand,m.model
         ORDER BY m.brand=?,m.brand,m.model`,id,intent.brand,intent.model,intent.brand)
         .map(v=>({...v,years:v.years.split(',').map(Number).sort((a,b)=>b-a)})):[];
      results.push({id,name:'فلتر زيت',manufacturer:maker,mpn,description:null,status:'research',
        category:'oil_filter',supplier:null,identifierLabel:'رقم الفلتر',scopeEvidence:'community_oil',referenceCount:0,
        scopeWarning:'بيانات مجتمعية غير مؤكدة. راجع رقم القطعة الأصلي والمحرك وسوق العربية قبل الشراء.',
        applications:[...first,...second].map(r=>({brand:r.brand,model:r.model,qualifier:r.year+' · '+r.engine,source,sourceRow:r.row_id})),
        oilVehicles});
    }
    return results;
  });
}
