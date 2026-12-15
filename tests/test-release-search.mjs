// Run with npm run test:catalog on Neon staging. No real release is modified.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import postgres from 'postgres';
import {activeCatalog,publishedHits} from '../src/lib/search/release-search.ts';
import {parseSearch} from '../src/lib/search/intent.ts';

const url=process.env.DATABASE_URL_UNPOOLED||process.env.DATABASE_URL;
if(!/stag(ing|e)/i.test(process.env.NEON_BRANCH??'')||!url||!new URL(url).hostname.endsWith('.neon.tech'))
  throw Error('An isolated Neon staging connection is required');
const client=postgres(url,{ssl:'require',max:1,connect_timeout:12,onnotice:()=>{}});
try{
 await client.begin(async tx=>{
  await tx.unsafe('CREATE TEMP TABLE claims (LIKE carzbot_catalog.claims INCLUDING INDEXES) ON COMMIT DROP');
  await tx.unsafe('CREATE TEMP TABLE active_release (LIKE carzbot_catalog.active_release INCLUDING INDEXES) ON COMMIT DROP');
  const isolate=text=>text.replaceAll('carzbot_catalog.', 'pg_temp.');
  const query=(strings,...args)=>tx.unsafe(isolate(strings.reduce((s,t,i)=>s+(i?'$'+i:'')+t,'')),args);
  const ddl=readFileSync('db/sql/post/0012_catalog_search.sql','utf8');
  for(const statement of isolate(ddl).split(';').filter(s=>s.trim()))await tx.unsafe(statement);
  await tx.unsafe("INSERT INTO pg_temp.active_release VALUES (1,NULL)");
  assert.equal((await activeCatalog(query,false)).sha,null);
  await tx.unsafe("UPDATE pg_temp.active_release SET sha=repeat('a',64)");
  const rows=[];
  function insert(id,mpn,claim,{category='air_filter',release='a'}={}){
   const oe=!!claim.issuer;
   rows.push([release.repeat(64),String(rows.length),id,oe?'oe_reference':'fitment','Demo',mpn,category,
     'https://example.org/test',tx.json(claim),'test','',(claim.oe_number??mpn).replace(/[ -]/g,'')]);
  }
  const first={brand:'VGV',model:'U75 PLUS',engine_code:'HY4C20B',production_from:'2021-06',production_to:'2025-12'};
  const second={brand:'MG',model:'ONE',engine_code:'15C4E',production_from:'2022-01',production_to:'2025-12'};
  const ref={issuer:'Example',oe_number:'OE-100/01'};
  for(let i=0;i<70;i++)insert('a'+i,'A'+i,{...first,production_to:'2021-12'});
  insert('linked','ZZ-8899',first);
  insert('linked','ZZ-8899',second);
  insert('linked','ZZ-8899',ref);
  insert('other','YY-1234',{...ref,issuer:'EXAMPLE'});
  insert('foreign','ZZ-8898',{...ref,issuer:'Other'});
  insert('otherCategory','ZZ-8897',ref,{category:'oil_filter'});
  insert('inactive','ZZ-8896',first,{release:'b'});
  insert('inactive','ZZ-8896',ref,{release:'b'});
  insert('year','YY-4455',{...first,brand:'DemoMake',model:'Kestrel',model_year:2022});
  await tx`INSERT INTO pg_temp.claims VALUES ${tx(rows)}`;
  await tx.unsafe(`INSERT INTO pg_temp.claims
   SELECT repeat('a',64),'bulk-'||n,'bulk-'||n,'fitment','Demo','AA-'||n,'air_filter',
   'https://example.org/test','{"brand":"TestMake","model":"Bulk"}'::jsonb,'test','','AA'||n
   FROM generate_series(1,5200) AS n`);
  const catalog=await activeCatalog(query,false);
  assert.deepEqual(await activeCatalog(query,false,catalog.sha),{sha:catalog.sha,vehicles:[],registered:[]});
  assert.deepEqual((await activeCatalog(query,false,'b'.repeat(64))).vehicles.length,4);
  const run=q=>publishedHits(query,catalog,parseSearch(q,catalog.vehicles));
  assert.equal(catalog.vehicles.length,4);
  assert.equal((await run('air filter')).length,50);
  const found=await run('فلتر هوا في جي في يو 75 بلس 2022');
  assert.deepEqual(found.map(h=>h.id),['linked']);
  assert.deepEqual(found[0].related.map(x=>x.brand),['MG']);
  assert.deepEqual(found[0].shared.map(x=>x.id),['other']);
  assert.deepEqual(found[0].oeReferences.map(r=>r.number),['OE-100/01']);
  assert.equal(found[0].oeReferences[0].matched,false);
  const explicit=await run('OEM Example OE-100/01');
  assert.deepEqual(explicit.map(h=>h.id).sort(),['linked','other','otherCategory']);
  assert.ok(explicit.every(h=>h.oeReferences[0].matched));
  assert.deepEqual((await run('OEM Other OE-100/01')).map(h=>h.id),['foreign']);
  assert.deepEqual(await run('OEM Other ZZ-8898'),[]);
  assert.equal((await run('VGV U75+ 2022 and MG1 2025'))[0].applications.length,2);
  assert.deepEqual(await run('VGV U75 Plus 2022 vs MG One 2021'),[]);
  assert.deepEqual(await run('VGV U75 Plus 2022 15C4E'),[]);
  assert.deepEqual(await run('DemoMake Kestrel 2023'),[]);
  assert.equal((await run('DemoMake Kestrel 2022'))[0].id,'year');
  assert.equal((await run('ZZ-8899'))[0].id,'linked');
  assert.deepEqual((await run('air filter OE10001')).map(h=>h.id),['foreign','linked','other']);
  await tx.unsafe('UPDATE pg_temp.active_release SET sha=NULL');
  assert.equal((await activeCatalog(query,false,catalog.sha)).sha,null);
  assert.deepEqual(await run('ZZ-8899'),[]);
  console.log('PASS temporary PostgreSQL catalog, 5,279 claims, paging, aliases, years, engines, issuer and release isolation');
 });
 if(process.env.CARZBOT_VGV_TEST==='1'){
   const catalog=await activeCatalog(client,false);
   const rows=await client`SELECT product_id,mpn,claim->>'model' AS model FROM carzbot_catalog.claims
     WHERE sha=${catalog.sha} AND kind='fitment' AND claim->>'brand'='VGV'`;
   const ids=[...new Set(rows.map(r=>r.product_id))];
   const models=[...new Set(rows.map(r=>r.model))];
   assert.ok(ids.length>=57&&models.length>=5);
   const search=q=>publishedHits(client,catalog,parseSearch(q,catalog.vehicles));
   for(const model of models){
     const expected=new Set(rows.filter(r=>r.model===model).map(r=>r.product_id));
     assert.deepEqual(new Set((await search('VGV '+model)).map(h=>h.id)),expected,model);
   }
   for(const id of ids){
     const entries=rows.filter(r=>r.product_id===id);
     const hit=(await search(entries[0].mpn)).find(h=>h.id===id);
     assert.ok(hit,id);
     assert.deepEqual(new Set(hit.applications.filter(a=>a.brand==='VGV').map(a=>a.model)),new Set(entries.map(r=>r.model)),id);
   }
   for(const [query,expected] of [
     ['VGV U70 Pro 2025 oil filter vs Mitsubishi Lancer Shark 2014 4A92',['GB-1072']],
     ['فلتر زيت في جي في ٧٠ برو ٢٠٢٥ مع لانسر شارك ٢٠١٤',['GB-1072']],
     ['Lancer X 2009 4A92 vs VGV U70 Pro 2025 oil filter',[]],
     ['VGV U70 Pro 2025 vs Lancer X 2012 4B11 oil filter',[]],
     ['VGV U70 Pro 2023 vs Lancer Shark 2014 oil filter',[]],
     ['VGV U70 Pro 2025 oil filter vs Elantra HD 2010',[]],
     ['VGV U75 Plus front catalytic converter',['20009101','20123001']],
     ['علبة البيئة خلفي في جي في يو ٧٥ بلس',['20009105']],
     ['VGV U70 Pro GPR',[]],
     ['VGV U70 4J15T 2019 air filter',['MFA-C0030']],
     ['VGV U70 4J15T 2018 air filter',[]],
     ['VGV U70 TLE4G15D 2024 air filter',[]],
     ['VGV U70 Pro 2022 cabin filter',['CUK 18 012','WP10452']],
     ['VGV U70 Pro 2025 vs Jetour X70 Coupe 2021 air filter',[]],
     ['VGV U70 2020 vs Jetour X70 Coupe 2021 air filter',['MFA-C0030']],
     ['WIX 51334XP',['51334XP']],
     ['MASUMA MFA-C0030',['MFA-C0030']],
   ])assert.deepEqual((await search(query)).map(h=>h.mpn).sort(),expected,query);
   const [catalyst]=await search('20009101');
   assert.deepEqual(catalyst.manuals.map(m=>m.codes).flat().sort(),['YZ6480YFJB0Z','YZ6480YFJB1Z','YZ6480YFJB3Z','YZ6480YFJB4Z']);
   console.log('PASS VGV reverse lookups for',ids.length,'numbers and',models.length,'models');
 }
}finally{await client.end();}
