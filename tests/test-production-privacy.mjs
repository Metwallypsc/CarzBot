// Use the existing production build on a temporary loopback listener.
import assert from "node:assert/strict";
import { createServer } from "node:http";
import {readFileSync,readdirSync} from "node:fs";
import { once } from "node:events";
import { neon } from "@neondatabase/serverless";

if (process.env.CARZBOT_SMOKE_TEST !== "1" || !/stag(ing|e)/i.test(process.env.NEON_BRANCH)) {
  throw new Error("Only run on isolated staging");
}
for(const name of readdirSync(".next/server/app",{recursive:true}).filter(name=>name.endsWith(".nft.json"))){
  const trace=JSON.parse(readFileSync(".next/server/app/"+name,"utf8"));
  assert.ok(!trace.files.some(f=>f.replaceAll("\\","/").includes("/data_engine/")),"Private data in production trace "+name);
}
for(const name of readdirSync(".next/static",{recursive:true}).filter(n=>n.endsWith('.js'))){
 const text=readFileSync(".next/static/"+name,"utf8");
 assert.ok(!/vdb_sk_[A-Za-z0-9_-]{20,}/.test(text),'Server credential included in client bundle');
}
console.log("PASS production route traces exclude private research files");
process.env.NODE_ENV = "production";
process.env.CARZBOT_LOCAL_PREVIEW = "true"; // verify the production gate even if accidentally configured
const sql=neon(process.env.DATABASE_URL);
const server=createServer();
server.listen(0,"127.0.0.1");
await once(server,"listening");
const port=server.address().port;
// Use the same canonical host as Next's loopback URL and the Google callback.
const base="http://localhost:"+port;
process.env.AUTH_URL=base;
const {default:next}=await import("next");
const app=next({dev:false,hostname:"127.0.0.1",port});
const guests=[];
try {
  await app.prepare();
  server.on("request",app.getRequestHandler());
  const health=await fetch(base+"/api/health");
  assert.equal(health.status,200);
  const {publishedCatalog}=await health.json();
  assert.ok(['empty','ready'].includes(publishedCatalog));
  const authProviders=await (await fetch(base+'/api/auth/providers')).json();
  assert.ok(authProviders.credentials);
  if(process.env.GOOGLE_OAUTH_READY==='true'&&process.env.AUTH_GOOGLE_ID&&process.env.AUTH_GOOGLE_SECRET){
    assert.equal(authProviders.google.callbackUrl,base+'/api/auth/callback/google');
  }
  const vehicles=await fetch(base+'/api/vehicles?brand=MG');
  assert.equal(vehicles.status,200);
  const mg=await vehicles.json();
  for(const name of ['One','MG5','GT','RX9','ZS','Cyberster']){
    assert.ok(mg.some(v=>v.model.toLowerCase()===name.toLowerCase()&&v.providers.includes('mg_egypt')),name);
  }
  if(publishedCatalog==='empty')assert.ok(mg.every(m=>!m.hasCatalogListings));
  assert.equal((await fetch(base+'/api/vehicles?brand=MG&year=2025')).status,400);
  assert.equal((await fetch(base+'/api/vehicles?brand=MG&model=impossible-model')).status,404);
  const toyota=await (await fetch(base+'/api/vehicles?brand=Toyota&model=Corolla')).json();
  assert.ok(toyota.years.some(y=>y.year===2025&&y.origin==='vPIC'));
  for(const path of ['register','verify','reset/request','reset/confirm']){
    const res=await fetch(base+'/api/account/'+path,{method:'POST',headers:{'content-type':'application/json',origin:'https://unrelated.invalid'},body:'{}'});
    assert.equal(res.status,403);
    const large=await fetch(base+'/api/account/'+path,{method:'POST',headers:{'content-type':'application/json',origin:base},body:JSON.stringify({email:'a'.repeat(5000)})});
    assert.ok([400,503].includes(large.status));
  }
  const suggestions=await fetch(base+'/api/suggest',{method:'POST',headers:{origin:base,'content-type':'application/json'},body:JSON.stringify({q:'MG'})});
  assert.equal(suggestions.status,200);
  const items=(await suggestions.json()).items;
  assert.ok(items.includes('MG5')&&items.includes('MG ZS'),items.join(','));
  console.log('PASS model directory, source years, cross-origin protection and MG completions');
  const search=(q,cookie="")=>fetch(base+"/api/search",{
    method:"POST",headers:{origin:base,cookie,"content-type":"application/json"},body:JSON.stringify({q})
  });
  let cookie='',remaining=0;
  async function query(q){
    // Each simulated guest has the normal three-result budget.
    if(!remaining){
      const boot=await search('boot');
      assert.equal(boot.status,428);
      cookie=boot.headers.getSetCookie()[0].split(';')[0];
      guests.push(cookie.split('=')[1].split('.')[0]);
    }
    const res=await search(q,cookie);
    assert.equal(res.status,200,q);
    const body=await res.json();
    remaining=body.remaining;
    return body;
  }
  for (const q of ["MG","MG5 2022 air filter","فلتر هوا ام جي ٥ ٢٠٢٢","فلتر هوا VGV","C 32 061","oil filter Toyota Corolla 2020","WIX 51394XP","MG10604737","BKR6E","10344849","10073599","10209499"]) {
    const body=await query(q);
    assert.deepEqual(body.community,[]);
    if(q==='MG')assert.ok(body.intent.vehicleOptions.includes('MG5'));
    if(q.includes('MG5')||q.includes('ام جي')){
      assert.equal(body.intent.model,'mg 5');
      assert.equal(body.intent.year,2022);
      assert.ok(body.intent.vehicleInfo.providers.includes('mg_egypt'));
    }
    if(publishedCatalog==='empty'){
      assert.equal(body.intent.catalogEmpty,true);
      assert.equal(body.remaining,3);
      assert.deepEqual(body.hits,[]);
    }
    assert.ok(!body.intent.vehicleInfo?.generations?.length);
    assert.ok(body.hits.every(h=>h.status==="published"&&!h.id.startsWith("research:")));
  }
  if(process.env.CARZBOT_CATALOG_TEST==='1'){
    assert.equal(publishedCatalog,'ready');
    const check=async(q,expected)=>{
      const body=await query(q);
      assert.deepEqual(body.hits.map(h=>h.mpn).sort(),expected.sort(),q);
      return body;
    };
    const vgv=await check('VGV U75 Plus 2022',['C 26 064','CUK 20 057']);
    assert.ok(vgv.hits.find(h=>h.mpn==='C 26 064').related.some(v=>v.brand==='MG'&&v.from==='2021-12'));
    await check('VGV U75 2022',['CUK 20 057']);
    await check('VGV U75 Plus 2020',[]);
    await check('فلتر هوا في جي في يو ٧٥ بلس ٢٠٢٢',['C 26 064']);
    await check('فلتر هواء ام جي ٥ موتور ١٥٠٠ تيربو ٢٠٢٢',['C 27 083']);
    await check('MG5 1.5L air filter 2022',['C 28 093','C 27 083']);
    await check('MG5 15S4C air filter 2022',['C 28 093']);
    await check('10487777',['C 28 093']);
    await check('فلتر هوا جيتور اكس ٧٠ بلس ٢٠٢١',['C 32 061']);
    const pair=await check('VGV U75 Plus 2022 vs MG1 2025',['C 26 064']);
    assert.deepEqual(pair.hits[0].applications.map(a=>a.requestedYear),[2022,2025]);
    assert.equal((await check('VGV U75 Plus 2022 vs MG1 2020',[])).hits.length,0);
    const detail=await fetch(base+'/parts/mann%3Ac26064');
    assert.equal(detail.status,200);
    assert.ok((await detail.text()).includes('HY4C20B'));
    console.log('PASS staging catalog, Arabic, years, engine variants, OE lookup and VGV to MG comparison');
  }
  const supplier=await fetch(base+"/parts/research%3Atrustar%3A10073599");
  const supplierHtml=await supplier.text();
  assert.ok(!supplierHtml.includes("www.trustarauto.com"));
  assert.ok(supplier.status===404||supplierHtml.includes("NEXT_HTTP_ERROR_FALLBACK;404"));
  const detail=await fetch(base+"/parts/research%3Amann%3Ac26064");
  const html=await detail.text();
  assert.ok(!html.includes("HY4C20B"));
  assert.ok(detail.status===404||html.includes("NEXT_HTTP_ERROR_FALLBACK;404"));
  console.log("PASS production health, private community, research search and detail gates");
} catch(error){
  process.exitCode=1;
  console.error(error.message);
} finally {
  server.close();
  await app.close();
  for(const guest of guests) {
    await sql`DELETE FROM search_events WHERE guest_id=${guest}::uuid`;
    await sql`DELETE FROM guest_search_sessions WHERE id=${guest}::uuid`;
  }
}
