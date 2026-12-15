// No customer queries leave the application. Import validated identity data only.
import {readFileSync,existsSync,mkdirSync,writeFileSync,renameSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {parseEnv} from 'node:util';
import {neon} from '@neondatabase/serverless';
import {canonicalBrand,modelForMake,norm} from '../src/lib/search/intent.ts';

const args=new Set(process.argv.slice(2)), apply=args.has('--apply');
const env=process.env;
if(apply&&(!/stag(ing|e)/i.test(env.NEON_BRANCH??'')||!new URL(env.DATABASE_URL).hostname.endsWith('.neon.tech')))throw Error('Apply requires isolated staging');
const sql=apply?neon(env.DATABASE_URL):null;
const cache='data_engine/raw';
const hash=s=>createHash('sha256').update(s).digest('hex');
const wait=ms=>new Promise(r=>setTimeout(r,ms));

function identity(brand,model,source,model_year=null){
 for(const field of [brand,model]){
  if(typeof field!=='string'||!field.trim()||field.length>150||/[\x00-\x1f<>]/.test(field))throw Error('Invalid name');
 }
 const make=canonicalBrand(brand.trim());
 const model_key=modelForMake(make,model);
 if(!norm(make)||!model_key)return null;
 return {make_key:norm(make),model_key,brand:make,model:model.trim(),source_model:model.trim(),source,model_year};
}
async function boundedFetch(url,limit,headers={}){
 for(let attempt=0;attempt<3;attempt++){
  const res=await fetch(url,{headers,redirect:'error',signal:AbortSignal.timeout(25000)});
  if(!res.ok){
   await res.body?.cancel();
   if(res.status===429||res.status>=500){
    const hint=res.headers.get('retry-after');
    const seconds=hint===null?2**attempt:Number(hint);
    if(attempt<2&&Number.isFinite(seconds)&&seconds>=0&&seconds<=8){await wait(Math.max(1,seconds)*1000);continue}
   }
   throw Error('HTTP '+res.status);
  }
  if(Number(res.headers.get('content-length'))>limit)throw Error('Oversize');
  let size=0;const chunks=[];
  for await(const chunk of res.body){
    size+=chunk.length;if(size>limit)throw Error('Oversize');chunks.push(chunk);
  }
  return JSON.parse(Buffer.concat(chunks));
 }
}
async function cached(file,load,parse){
 if(args.has('--refresh')){
  try{
   const value=await load(),rows=parse(value);
   mkdirSync(file.slice(0,file.lastIndexOf('/')),{recursive:true});
   writeFileSync(file+'.tmp',JSON.stringify(value));renameSync(file+'.tmp',file);
   return rows;
  }catch(error){
   console.warn('Provider unavailable. Checking validated disk cache.',/^HTTP \d+$/.test(error.message)?error.message:error.name);
   if(!existsSync(file))throw Error('No cache');
  }
 }
 return parse(JSON.parse(readFileSync(file,'utf8')));
}
async function vehiclesdb(){
 const url='https://vehiclesdb.com/api/v1/catalog';
 const file=cache+'/vehiclesdb-api.json';
 const records=await cached(file,async()=>{
  const key=env.VEHICLESDB_API_KEY||(existsSync('.env.vehiclesdb.local')&&parseEnv(readFileSync('.env.vehiclesdb.local','utf8')).VEHICLESDB_API_KEY);
  if(!key||!key.startsWith('vdb_sk_'))throw Error('Missing key');
  return boundedFetch(url,40000000,{Authorization:'Bearer '+key});
 },d=>{
  if(d.attribution?.source!=='VehiclesDB'||!d.dataset_version||d.count!==d.makes.length||
     d.model_count!==d.makes.reduce((n,m)=>n+m.models.length,0))throw Error('Unexpected catalog');
  const rows=d.makes.flatMap(m=>m.models.filter(x=>x.kind==='car').map(x=>identity(m.name,x.name,url)));
  if(rows.length<1000)throw Error('Incomplete catalog');
  return rows;
 });
 const bytes=readFileSync(file), d=JSON.parse(bytes);
 const meta={url,version:d.dataset_version,attribution:d.attribution,count:records.length,sha256:hash(bytes)};
 writeFileSync(cache+'/vehiclesdb-meta.json.tmp',JSON.stringify(meta,null,2));
 renameSync(cache+'/vehiclesdb-meta.json.tmp',cache+'/vehiclesdb-meta.json');
 return records;
}
async function vpic(){
 const dir=cache+'/vpic';
 const makes=['Audi','Ford','Honda','Hyundai','Kia','Nissan','Toyota','Volkswagen'];
 const requests=makes.flatMap(make=>Array.from({length:9},(_,i)=>make+'-'+(2018+i)+'.json'));
 const rows=[];
 let fetched=0;
 for(const file of [...requests].sort()){
  const [,make,year]=file.match(/^(.+)-(20\d\d)\.json$/);
  const source='https://vpic.nhtsa.dot.gov/api/vehicles/GetModelsForMakeYear/make/'+encodeURIComponent(make)+'/modelyear/'+year+'?format=json';
  const path=dir+'/'+file;
  const parse=d=>{
    if(d.source!==source||d.make!==make||d.year!==Number(year)||!d.rows.length)throw Error('Invalid coverage');
    return d.rows.map(r=>{
      if(r.Make_Name.trim().toLowerCase()!==make.toLowerCase())throw Error('Wrong make');
      return identity(make,r.Model_Name,source,d.year);
    });
  };
  if(existsSync(path)&&(!args.has('--refresh')||!args.has('--all-years')&&file!=='Toyota-2025.json'))rows.push(...parse(JSON.parse(readFileSync(path,'utf8'))));
  else rows.push(...await cached(path,async()=>{
    if(fetched++)await wait(2000);
    const d=await boundedFetch(source,2000000);
    if(!d.Results?.length||d.Count!==d.Results.length)throw Error('Incomplete response');
    return {make,year:Number(year),source,rows:d.Results.filter(r=>r.Make_Name.trim().toLowerCase()===make.toLowerCase())};
  },parse));
 }
 return rows;
}
// Editorial identities from the manufacturer's Egyptian brochure directory.
// The page provides no application or model-year guarantee.
// Directory labels cannot confer part coverage on a different trim.
const vgvEgypt=()=>['U70 Pro','U70 Pro Plus','U70P Plus'].map(
 m=>identity('VGV',m,'https://eg.hatla2ee.com/en/car/info/vgv',2025));
// One indexed configuration, no inference about production, engines or fitment.
const vgvChina=()=>[identity('VGV','TX7','https://www.autohome.com.cn/price/bc/brandid_393')];
const vgvRussia=()=>[identity('VGV','U70 Plus','https://vgvmotor.ru/models/u70-plus/')];
const egypt=()=>['One','MG5','ZS','RX9','RX5 Plus','GT','Cyberster','G50 Plus'].map(
 m=>identity('MG',m,'https://www.mgmotor.com.eg/mg-brochures/'));

async function persist(provider,input){
 const records=new Map();
 for(const r of input){
  if(!r)continue;
  records.set(JSON.stringify([r.make_key,r.model_key,r.source,r.source_model]),r);
 }
 const rows=[...records.values()].sort((a,b)=>JSON.stringify(a).localeCompare(JSON.stringify(b),'en'));
 if(!rows.length)throw Error('No valid records');
 const revision=hash(JSON.stringify(rows));
 console.log(provider,rows.length,'observations',rows.filter(r=>r.make_key==='mg').length,'MG');
 if(!sql)return;
 const [prior]=await sql`SELECT revision,(SELECT count(*) FROM carzbot_catalog.vehicle_observations WHERE provider=${provider}) AS count
   FROM carzbot_catalog.vehicle_sources WHERE provider=${provider}`;
 if(prior&&rows.length<Number(prior.count)*0.9)throw Error('Review unexpected coverage loss before importing');
 if(prior?.revision===revision&&Number(prior.count)===rows.length){console.log('Unchanged');return}
 const ops=[
   sql`SELECT pg_advisory_xact_lock(20261215,13)`,
   sql`INSERT INTO carzbot_catalog.vehicle_sources(provider,revision) VALUES (${provider},${revision})
        ON CONFLICT(provider) DO UPDATE SET revision=excluded.revision,synced_at=now()`,
   sql`DELETE FROM carzbot_catalog.vehicle_observations WHERE provider=${provider}`
 ];
 for(let i=0;i<rows.length;i+=1000){
  const page=JSON.stringify(rows.slice(i,i+1000));
  ops.push(sql`WITH incoming AS (
    SELECT * FROM jsonb_to_recordset(${page}::text::jsonb)
    AS t(make_key text,model_key text,brand text,model text,source_model text,source text,model_year smallint,powertrains text[])
  ), models AS (
    INSERT INTO carzbot_catalog.vehicle_models(make_key,model_key,brand,model)
    SELECT DISTINCT ON(make_key,model_key) make_key,model_key,brand,model FROM incoming
    ORDER BY make_key,model_key,model ON CONFLICT DO NOTHING
  ) INSERT INTO carzbot_catalog.vehicle_observations(make_key,model_key,provider,source,source_model,model_year,powertrains)
    SELECT make_key,model_key,${provider},source,source_model,model_year,powertrains FROM incoming`);
 }
 await sql.transaction(ops);
}
// A model may appear in a manufacturer's active catalog before a vehicle
// directory lists it. Keep identity only, without inferring years or variants.
async function filterNames(maker,prefix){
 const rows=await sql`SELECT DISTINCT c.claim->>'brand' AS brand,c.claim->>'model' AS model,c.source
   FROM carzbot_catalog.claims c JOIN carzbot_catalog.active_release a USING(sha)
   WHERE a.slot=1 AND c.kind='fitment' AND c.manufacturer=${maker}
   AND c.source LIKE ${prefix+'%'}`;
 return rows.map(r=>identity(r.brand,r.model,r.source));
}
async function catalogNames(){
 const rows=await sql`SELECT DISTINCT c.claim->>'brand' AS brand,c.claim->>'model' AS model,c.source
   FROM carzbot_catalog.claims c JOIN carzbot_catalog.active_release a USING(sha)
   WHERE a.slot=1 AND c.kind='fitment' AND c.manufacturer='MANN-FILTER'
   AND c.source LIKE 'https://www.mann-filter.com/%'`;
 return rows.filter(r=>!r.model.includes('/')).map(r=>identity(r.brand,r.model,r.source));
}
// The source labels include trims. Only attach the exact name to an existing
// directory entry. A Canadian powertrain is never evidence of parts compatibility.
async function canada(){
 if(!sql)throw Error('Requires a staging directory');
 const names=await sql`SELECT make_key,model_key,brand,model FROM carzbot_catalog.vehicle_models`;
 const key=(b,m)=>norm(b)+'|'+norm(m);
 const models=new Map(names.map(v=>[key(v.brand,v.model),v]));
 const input=JSON.parse(readFileSync(cache+'/nrcan/observations.json','utf8'));
 return input.flatMap(([brand,model,year,url,powertrains])=>{
   const existing=models.get(key(brand,model));
   if(!existing)return [];
   if(!url.startsWith('https://open.canada.ca/data/dataset/98f1a129-f628-4ce4-b24d-6f16bf24dd64/resource/')||
       !Number.isInteger(year)||year<1995||year>2100||!powertrains.length||
       !powertrains.every(s=>/^\d+(?:\.\d+)? (?:L|kW)(?: \+ \d+ kW)?$/.test(s)))throw Error('Invalid NRCan record');
   return [{...existing,source_model:model,model_year:year,source:url+'#year='+year,powertrains}];
 });
}

async function importPhotos(){
 const data=JSON.parse(readFileSync('.local/data/photos-ready.json','utf8'));
 const rows=Object.entries(data).map(([key,v])=>{
   const [make_key,model_key]=key.split('|');
   if(!/^https:\/\/thumb\.wikimedia\.org\/wikipedia\/commons\/thumb\/[^?#]+\.jpe?g$/i.test(v.src)||
      !/^https:\/\/creativecommons\.org\/(licenses\/by(-sa)?|publicdomain\/zero)\//.test(v.licenseUrl)||
      !v.author||!v.license)throw Error('Invalid photo metadata');
   return {make_key,model_key,...v,license_url:v.licenseUrl};
 });
 console.log(rows.length,'licensed model photos in manifest');
 if(!sql)return;
 const ops=[sql`SELECT pg_advisory_xact_lock(20261215,13)`];
 for(let i=0;i<rows.length;i+=350){
   const page=JSON.stringify(rows.slice(i,i+350));
   ops.push(sql`INSERT INTO carzbot_catalog.model_photos
     (make_key,model_key,src,source,author,license,license_url,sha1)
     SELECT p.make_key,p.model_key,p.src,p.source,p.author,p.license,p.license_url,p.sha1
     FROM jsonb_to_recordset(${page}::text::jsonb) AS p(make_key text,model_key text,src text,source text,author text,license text,license_url text,sha1 text)
     JOIN carzbot_catalog.vehicle_models USING(make_key,model_key)
     ON CONFLICT (make_key,model_key) DO NOTHING RETURNING model_key`);
 }
 const results=await sql.transaction(ops);
 console.log(results.slice(1).reduce((n,a)=>n+a.length,0),'new images, existing credits preserved');
}
if(args.has('--photo-list')){
 if(!sql)throw Error('Directory export requires a staging connection');
 const names=await sql`SELECT make_key,model_key,brand,model FROM carzbot_catalog.vehicle_models ORDER BY make_key,model_key`;
 mkdirSync('.local/data',{recursive:true});
 writeFileSync('.local/data/models.json',JSON.stringify(names));
 console.log(names.length,'model names exported');
}else if(args.has('--photos'))await importPhotos();
const providers=args.has('--photo-list')||args.has('--photos')?{}:args.has('--vgv')?{vgv_egypt:vgvEgypt,vgv_ru:vgvRussia,vgv_cn:vgvChina,mann_filter:catalogNames,big_filter:()=>filterNames("BIG Filter","https://bigfilter.com/filters/"),wix:()=>filterNames("WIX","https://www.wixfilters.com/"),masuma:()=>filterNames("MASUMA","https://masuma.com/product_detail/")}:args.has('--canada')?{nrcan:canada}:args.has('--catalog-names')?{mann_filter:catalogNames}:{mg_egypt:egypt,vehiclesdb,vpic};
if((args.has('--catalog-names')||args.has('--vgv'))&&!apply)throw Error('Catalog identities require --apply on staging');
for(const [provider,read] of Object.entries(providers)){
 if(args.has('--vehiclesdb-only')&&provider!=='vehiclesdb')continue;
 try{await persist(provider,await read())}
 catch(error){console.error(provider,'sync failed, last committed data preserved',error.code??error.name);process.exitCode=1}
}
