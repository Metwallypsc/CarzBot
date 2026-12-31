// Use the existing production build on a temporary loopback listener.
import assert from "node:assert/strict";
import { createServer } from "node:http";
import {readFileSync,readdirSync} from "node:fs";
import { once } from "node:events";
import { neon } from "@neondatabase/serverless";

if (process.env.CARZBOT_SMOKE_TEST !== "1" || process.env.NEON_BRANCH !== 'carzbot-staging' ||
    !/^ep-lingering-shadow-avl4gdw7(-pooler)?\.[\w.-]+\.neon\.tech$/.test(new URL(process.env.DATABASE_URL).hostname)) {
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
  for (const path of ['/','/search','/search?q=%20']) {
    const html=await (await fetch(base+path)).text();
    assert.match(html,/<h1\b/,'Empty searches should show the home heading');
    assert.match(html,/cb-hero/);
    assert.doesNotMatch(html,/vehiclesdb/i);
  }
  const vehicles=await fetch(base+'/api/vehicles?brand=MG');
  assert.equal(vehicles.status,200);
  assert.equal(vehicles.headers.get('x-attribution'),null);
  const mg=await vehicles.json();
  assert.ok(mg.every(m=>!m.providers.includes('vehiclesdb')));
  // Match the active, local directory rather than a retired provider snapshot.
  // A missing model or an alias masquerading as a sourced listing is a failure.
  const directory=await sql`SELECT v.brand_en,v.model_en FROM carzbot_v2.egypt_vehicles v
    JOIN carzbot_v2.families f ON v.family_slug=f.slug
    WHERE v.active AND f.active AND v.sold_in_egypt AND v.brand_en IN ('MG','Toyota')`;
  const names=brand=>directory.filter(v=>v.brand_en===brand).map(v=>v.model_en).sort();
  const sourced=rows=>rows.filter(v=>v.providers.includes('carzbot_v2') && v.hasCatalogListings).map(v=>v.model).sort();
  assert.ok(names('MG').length>=6);
  assert.deepEqual(sourced(mg),names('MG'));
  assert.equal((await fetch(base+'/api/vehicles?brand=MG&year=2025')).status,400);
  assert.equal((await fetch(base+'/api/vehicles?brand=MG&model=impossible-model')).status,404);
  const toyota=await (await fetch(base+'/api/vehicles?brand=Toyota&model=Corolla')).json();
  const toyotas=await (await fetch(base+'/api/vehicles?brand=Toyota')).json();
  assert.deepEqual(sourced(toyotas),names('Toyota'));
  assert.ok(toyotas.some(v=>v.model.includes('E120')) && toyotas.some(v=>v.model.includes('E210')));
  assert.ok(!toyota.photo && !toyota.years.some(y=>y.origin==='vPIC'));
  for(const path of ['register','verify','reset/request','reset/confirm']){
    const res=await fetch(base+'/api/account/'+path,{method:'POST',headers:{'content-type':'application/json',origin:'https://unrelated.invalid'},body:'{}'});
    assert.equal(res.status,403);
    const large=await fetch(base+'/api/account/'+path,{method:'POST',headers:{'content-type':'application/json',origin:base},body:JSON.stringify({email:'a'.repeat(5000)})});
    assert.ok([400,503].includes(large.status));
  }
  const suggestions=await fetch(base+'/api/suggest',{method:'POST',headers:{origin:base,'content-type':'application/json'},body:JSON.stringify({q:'MG'})});
  assert.equal(suggestions.status,200);
  const items=(await suggestions.json()).items;
  assert.ok(items.some(m=>/^MG\s?5$/i.test(m))&&items.includes('MG ZS'));
  console.log('PASS v2 directory, generation isolation, cross-origin protection and MG completions');
  const search=(q,cookie="")=>fetch(base+"/api/search",{
    method:"POST",headers:{origin:base,cookie,"content-type":"application/json"},body:JSON.stringify({q})
  });
  let cookie='',remaining=0;
  async function query(q){
    // Use each guest until the API reports no searches remaining.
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
    if(q==='MG')assert.ok(body.intent.vehicleOptions.some(m=>/^MG\s?5$/i.test(m)));
    if(q.includes('MG5')||q.includes('ام جي')){
      assert.equal(body.intent.model,'mg 5');
      assert.equal(body.intent.year,2022);
      assert.equal(body.intent.vehicleInfo.brand,'MG');
      assert.ok(!body.intent.vehicleInfo.providers?.includes('vehiclesdb'));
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
    const family=process.env.CARZBOT_VGV_TEST==='1';
    const vgv=await check('VGV U75 Plus 2022',['C 26 064','CUK 20 057',...(family?['W 719/45','DO57561']:[])]);
    if(family){
      const badges=await (await fetch(base+'/api/vehicles?brand=VGV')).json();
      const labels=badges.map(v=>v.model.toLowerCase());
      for(const name of ['u70','u70 pro','u70 plus','u70p plus','u70 pro plus','u75','u75 plus','vx7','tx7','bolden s6','bolden s7','bolden s9','bolden commercial','bolden passenger','bolden off-road','f16']){
        assert.equal(labels.filter(v=>v===name).length,1,name);
      }
      const coverage=vgv.intent.vehicleInfo.catalogYears;
      assert.ok(coverage.some(v=>v.year===2022&&v.products===4));
      assert.ok(!coverage.some(v=>v.year<2021||v.year>new Date().getUTCFullYear()));
      const menu=await query('VGV');
      assert.ok(menu.intent.vehicleOptions.length>=9);
      assert.ok(menu.intent.family.some(v=>v.model==='U75 PLUS'&&v.dated===7&&v.regional===28));
      assert.ok(menu.intent.family.some(v=>v.model==='TX7'&&!v.dated&&!v.regional));
      await check('VGV U70 Pro 2025 vs Lancer Shark 2014 4A92 oil filter',['GB-1072']);
      await check('فلتر زيت في جي في ٧٠ برو ٢٠٢٥ مع لانسر شارك ٢٠١٤',['GB-1072']);
      await check('VGV U70 Pro 2025 vs Lancer Shark 2014 4B11 oil filter',[]);
      await check('VGV U75 Plus 2025 HY4C20B 165 kW oil filter',['W 719/45','DO57561']);
      await check('فلتر زيت في جي في ٧٥ بلس ٢٠٢٥ ١٤٦ كيلو وات',['GB-1107']);
      await check('VGV U75 Plus 2022 HY4C20B 146kW oil filter',[]);
      await check('VGV U75 Plus 2025 138kW oil filter vs Changan CS55 Plus 2023',['W 610/1','WL10322']);
      for(const label of ['U70 Plus','U70Pro Plus','U70P Plus','U70 Pro+','يو ٧٠ برو +']){
        const result=await check('VGV '+label+' 2025',[]);
        assert.ok(!result.intent.regional);
        assert.ok(result.intent.vehicleInfo);
      }
      for(const q of ['VGV Bolden S7 2025','في جي في بولدن اس ٩ ٢٠٢٥','VGV F16 2024']){
        const pickup=await check(q,[]);
        assert.equal(pickup.intent.vehicleInfo.catalogYears.length,0);
      }
      const specs=await check('VGV U70 Pro 2024 fog light bulb vs VGV U75 Plus 2025',[]);
      assert.deepEqual(specs.intent.serviceSpecs.map(s=>s.value),['H7 · 55 W','H11 · 55 W']);
      assert.equal((await check('VGV U70 Pro Plus 2025 fog light bulb',[])).intent.serviceSpecs,undefined);
      await check('فلتر زيت في جي في ٧٠ برو ٢٠٢٥ زي لانسر شارك ٢٠١٤',['GB-1072']);
      await check('oil filter for VGV U75 Plus 2025 same as Changan CS55 Plus 2024',['W 610/1','WL10322']);
      assert.equal((await check('VGV U75 Plus 2020',[])).intent.regional,undefined);
      const oil=['W 811/80','51334XP','51334','51334MP','WL7171','WL11022'];
      await check('VGV U70 2020 oil filter 4J15T',oil);
      await check('VGV U70 Pro 2025 oil filter 115 kW',oil);
      await check('VGV U70 Pro 2025 oil filter 105 kW',['GB-1072']);
      await check('VGV U70 Pro 2025 cabin filter',['CUK 18 012','WP10452']);
      await check('VGV U70 2020 air filter vs Changan CS35 Plus 2020',['MFA-C0030']);
      await check('VGV U70 Pro 2025 air filter',[]);
      await check('WIX 51334XP',['51334XP']);
      await check('MASUMA MFA-C0030',['MFA-C0030']);
      await check('VGV U70 2020 oil filter TLE4G15D',[]);
      await check('فلتر زيت في جي في ٧٠ برو ٢٠٢٤',['GB-1072',...oil]);
      await check('VGV U75 Plus 2025 1.5T oil filter',['W 610/1','WL10322']);
      await check('VGV U75 Plus 2024 JL473ZQ7 oil filter',[]);
      await check('VGV U75 Plus 2025 HY4C20B oil filter',['W 719/45','GB-1107','DO57561']);
      await check('VGV U75 Plus 2025 1.5T vs Changan CS55 Plus 2024',['W 610/1','WL10322']);
      await check('VGV U75 Plus 2022 vs BAIC BJ40 2022 oil filter',['W 719/45','DO57561']);
      await check('VGV U70 Pro oil filter vs Kia Cerato 2016',['W 811/80']);
      await check('VGV U75 Plus 2022 vs VGV VX7 2023',['C 26 064','CUK 20 057','W 719/45','DO57561']);
      await check('VGV U75 Plus 2025 vs Haval H9 2025 oil filter',['GB-1107']);
      await check('VGV 80400349',['80400349']);
      await check('VGV U75 Plus front inner left brake pad',['10016071']);
      await check('VGV U70 Pro front brake pads',['20011970KIT']);
      await check('VGV U70 Pro 2024 105kw oil filter vs Lancer 2013 4A92',['GB-1072']);
      await check('VGV U75 Plus rear wiper',['20020024']);
      await check('VGV U70Pro fuel filter',['20009413']);
      const undated=async(q,numbers)=>{
        const result=await check(q,[]);
        assert.deepEqual(result.intent.regional?.map(r=>r.mpn).sort(),numbers.sort(),q);
      };
      await undated('تيل فرامل امامى شمال في جي في يو ٧٥ بلس ٢٠٢٥',['10016071']);
      await undated('VGV U70 Pro 2025 vs VGV U75 Plus 2024',['20020143','20020142','20020024','20009413','80300375','80300527','80300526','20009101','20009104','20009105']);
      await undated('VGV U75 Plus 2025 front catalytic converter',['20009101','20123001']);
      await undated('بوجيهات في جي في يو ٧٠ برو ٢٠٢٤',['80300466']);
      await undated('VGV U70 Pro 2024 rear pads',['20011982KIT']);
      await undated('VGV 75 Plus 2022 fuel filter',['20009413']);
      console.log('PASS VGV family, engine revisions, cross-brand comparisons, positions and undated regional references');
    }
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
    if(process.env.CARZBOT_EXPANDED_TEST==='1'){
      assert.equal(pair.intent.comparisonPhotos.length,2);
      assert.ok(pair.intent.comparisonPhotos.every(photo=>photo.author&&photo.source.startsWith('https://commons.wikimedia.org/')));
      const groups=await (await fetch(base+'/api/vehicles?groups=1')).json();
      for(const parent of ['SAIC','Hyundai Motor Group','Volkswagen Group','Toyota Group','Chery']){
        const group=groups.find(g=>g.parent===parent);
        assert.ok(group?.brands.filter(v=>v.listed>0).length>=2,parent);
      }
      assert.ok(groups.find(g=>g.parent==='BYD')?.brands.some(b=>b.brand==='BYD'&&b.listed>=3));
      await check('air filter Omoda 5 2024',['C 27 089']);
      await check('فلتر هوا اومودا ٥ ٢٠٢٤',['C 27 089']);
      await check('air filter Omoda E5 2024',[]);
      await check('air filter Omoda 5 2022',[]);
      await check('فلتر هوا شيري تيجو ٧ برو ٢٠٢٤',['C 27 089']);
      await check('air filter Chery Tiggo 7 Pro Max 2024',[]);
      assert.ok(toyota.years.some(y=>y.origin==='NRCan'&&y.year===2021&&y.powertrains.length));
      assert.ok(toyota.photo?.source.startsWith('https://commons.wikimedia.org/wiki/File:'));
      const elantra=await check('فلتر زيت هيونداي النترا MD 2015 G4FG',['W 811/80']);
      const links=elantra.hits[0].shared.map(r=>r.id+'|'+r.issuer);
      assert.equal(links.length,new Set(links).size);
      await check('فلتر زيت النترا 2015 ينفع يركب على كيا سيراتو 2016',['W 811/80']);
      await check('Honda Civic 2018 oil filter',['W 610/6']);
      await check('فلتر زيت بيجو 301 2015',['HU 716/2 x']);
      await check('what cars use the same oil filter as Toyota Corolla 2021?',['W 68/3']);
      await check('Toyota Corolla 2022 2ZR-FXE oil filter',['W 68/3']);
      await check('oil filter Toyota Corolla 2022 vs Lexus CT 2019',['W 68/3']);
      await check('5Q0 819 669',['CU 26 009','CUK 26 009']);
      await check('MANN FILTER W 811/80',['W 811/80']);
      await check('Can I use the oil filter from a Nissan Juke 2016 on a Renault Fluence 2015?',['W 79']);
      await check('VW Golf 7 air filter 2015 1.4 TSI',['C 27 009']);
      await check('cabin filter Golf 7 2017 vs Skoda Octavia A7 2016',['CU 26 009','CUK 26 009']);
      await check('هو فلتر الهوا بتاع جيتور داشينج موديل ٢٠٢٤ بيركب على ايه تاني؟',['C 32 061']);
      await check('Toyota Corolla 2025 vs MG5 2022',[]);
      await check('oil filter Toyota Corolla E18 2026',[]);
      console.log('PASS connected catalog, group directory, Canada, image credits and scoped bilingual questions');
    }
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
  const line=error.stack?.match(/test-production-privacy\.mjs:(\d+)/)?.[1];
  console.error('FAIL privacy check', error.name, 'at line', line ?? 'unknown');
} finally {
  server.close();
  await app.close();
  for(const guest of guests) {
    await sql`DELETE FROM search_events WHERE guest_id=${guest}::uuid`;
    await sql`DELETE FROM guest_search_sessions WHERE id=${guest}::uuid`;
  }
}
