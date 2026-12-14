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
const base="http://127.0.0.1:"+port;
process.env.AUTH_URL=base;
const {default:next}=await import("next");
const app=next({dev:false,hostname:"127.0.0.1",port});
let guest;
try {
  await app.prepare();
  server.on("request",app.getRequestHandler());
  const health=await fetch(base+"/api/health");
  assert.equal(health.status,200);
  const {publishedCatalog}=await health.json();
  assert.ok(['empty','ready'].includes(publishedCatalog));
  assert.equal((await fetch(base+"/api/vehicles?brand=Toyota")).status,404);
  const suggestions=await fetch(base+'/api/suggest',{method:'POST',headers:{origin:base,'content-type':'application/json'},body:JSON.stringify({q:'Dashing'})});
  assert.equal(suggestions.status,200);
  if(publishedCatalog==='empty')assert.deepEqual((await suggestions.json()).items,[]);
  const search=(q,cookie="")=>fetch(base+"/api/search",{
    method:"POST",headers:{origin:base,cookie,"content-type":"application/json"},body:JSON.stringify({q})
  });
  const boot=await search("boot");
  assert.equal(boot.status,428);
  const cookie=boot.headers.getSetCookie()[0].split(";")[0];
  guest=cookie.split("=")[1].split(".")[0];
  for (const q of ["فلتر هوا VGV","C 32 061","oil filter Toyota Corolla 2020","WIX 51394XP","MG10604737","BKR6E","10344849","10073599","10209499"]) {
    const res=await search(q,cookie);
    assert.equal(res.status,200);
    const body=await res.json();
    assert.deepEqual(body.community,[]);
    if(publishedCatalog==='empty'){
      assert.equal(body.intent.catalogEmpty,true);
      assert.equal(body.remaining,3);
      assert.deepEqual(body.hits,[]);
    }
    assert.ok(!body.intent.vehicleInfo?.generations?.length);
    assert.ok(body.hits.every(h=>h.status==="published"&&!h.id.startsWith("research:")));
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
} finally {
  server.close();
  await app.close();
  if(guest) {
    await sql`DELETE FROM search_events WHERE guest_id=${guest}::uuid`;
    await sql`DELETE FROM guest_search_sessions WHERE id=${guest}::uuid`;
  }
}
