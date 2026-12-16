import {serviceSpecs} from '../src/lib/search/service-specs.ts';
import {trustedOrigin,authOrigin,localMail,googleConfigured,emailTransportConfigured} from '../src/lib/auth-config.ts';
import assert from "node:assert/strict";
import {parseSearch,scopeMatches} from "../src/lib/search/intent.ts";

const names = [{brand:"Jetour",model:"Dashing"},{brand:"VGV",model:"U75 PLUS"},{brand:"MG",model:"ONE"}];
const query = q => parseSearch(q,names);
const clarification = query("فلتر جيتور داشينج ٢٠٢٤");
assert.ok(clarification.chooseFilter);
assert.equal(clarification.year,2024);
assert.equal(clarification.model,"dashing");
assert.equal(query("air fliter Jetour Dashing 2024").category,"air_filter");
assert.equal(query("filter بنزين جيتور داشينج").category,"fuel_filter");
assert.equal(query("فلتر تكييف جيتور داشينج").category,"cabin_filter");
assert.equal(query("oil filter Jetour Dashing").category,"oil_filter");
const comparison = query("VGV U75 Plus 2022 vs MG1 2025");
assert.equal(comparison.year,2022);
assert.equal(comparison.compareWith?.year,2025);
assert.equal(scopeMatches({...names[1],model_year:2023},comparison),false);
assert.equal(scopeMatches(names[1],comparison),false);
assert.ok(scopeMatches({...names[1],model_year:2022},comparison));
console.log("PASS bilingual filter clarification, category, comparison and year isolation");
for (const full of ['VGV U75 PLUS','في جي في يو 75 بلس']) {
  const registry = [{brand:'VGV',model:full}, ...names];
  for (const q of ['VGV U75 Plus 2022','VGV U75+ 2022','في جي في يو 75 بلس ٢٠٢٢','VGV U75 Plus 2022 vs MG1 2025']) {
    const intent = parseSearch(q,registry);
    assert.equal(intent.model,'u75 plus',q);
    assert.ok(scopeMatches({...names[1],production_from:'2021-06'},intent),q);
    assert.ok(scopeMatches({...registry[0],production_from:'2021-06'},intent),q);
    assert.ok(!scopeMatches({brand:'VGV',model:'U75',production_from:'2021-06'},intent),q);
  }
}
console.log('PASS bilingual make-prefixed registry names without matching adjacent models');

const family=['One','MG5','ZS','RX9','GT','Cyberster','RX5 Plus','G50 Plus','MG6','MG 5'].map(model=>({brand:'MG',model}));
assert.equal(parseSearch('MG',family).vehicleOptions.length,9);
for(const q of ['MG5 2022 air filter','فلتر هوا ام جي ٥ ٢٠٢٢']){
  const result=parseSearch(q,family);
  assert.equal(result.model,'mg 5');
  assert.equal(result.year,2022);
  assert.equal(result.category,'air_filter');
  assert.ok(!scopeMatches({brand:'MG',model:'MG6',model_year:2022},result));
}
assert.ok(parseSearch('MG RX5',family).unresolvedVehicle);
console.log('PASS model list deduplication, MG variants and bilingual year handling');

const hosted={VERCEL:'1',VERCEL_ENV:'production',AUTH_URL:'https://carzbot.vercel.app',SMTP_HOST:'localhost'};
const proxied=(origin,host='carzbot.vercel.app')=>new Request('http://127.0.0.1:3000/api/suggest',{headers:{origin,host}});
assert.ok(trustedOrigin(proxied(hosted.AUTH_URL),hosted));
assert.ok(!trustedOrigin(proxied('https://foreign.invalid'),hosted));
assert.ok(!trustedOrigin(proxied('https://foreign.invalid','foreign.invalid'),hosted));
assert.ok(!trustedOrigin(proxied('http://carzbot.vercel.app'),hosted));
assert.equal(localMail(hosted),null);
assert.equal(authOrigin({...hosted,AUTH_URL:'http://localhost:3000'}),null);
assert.equal(authOrigin({...hosted,VERCEL_ENV:'preview',VERCEL_URL:'preview.invalid'}),null);
const prodBase={VERCEL:'1',VERCEL_ENV:'production',AUTH_URL:'https://carzbot.vercel.app',AUTH_SECRET:'x'.repeat(32)};
assert.equal(googleConfigured(prodBase),false);
assert.equal(googleConfigured({...prodBase,GOOGLE_OAUTH_READY:'true',AUTH_GOOGLE_ID:'cid',AUTH_GOOGLE_SECRET:'csec'}),true);
assert.equal(emailTransportConfigured(prodBase),false);
assert.equal(emailTransportConfigured({...prodBase,RESEND_API_KEY:'re_123',SIGNUP_FROM:'CarzBot <no-reply@carzbot.example>'}),true);
assert.equal(emailTransportConfigured({...prodBase,SMTP_HOST:'127.0.0.1',RESEND_API_KEY:'re_123',SIGNUP_FROM:'CarzBot <no-reply@carzbot.example>'}),false);
console.log('PASS canonical HTTPS proxy origin, foreign host rejection, Google OAuth and hosted mail config gates');
const mg5={brand:'MG',model:'MG5',production_from:'2020-11'};
for(const q of ['MG5 1.5L air filter 2022','فلتر هوا ام جي ٥ ٢٠٢٢ موتور ١٥٠٠','MG 5 air filter 1500cc 2022']){
 const intent=parseSearch(q,family);
 assert.equal(intent.model,'mg 5',q);
 assert.equal(intent.year,2022,q);
 assert.equal(intent.engineHint?.slice(0,3),'1.5',q);
 assert.ok(scopeMatches({...mg5,qualifier:'1.5L 88 kW'},intent),q);
}
assert.ok(scopeMatches({...mg5,qualifier:'1.5T 127 kW'},parseSearch('MG5 1.5L air filter',family)));
assert.ok(!scopeMatches({...mg5,qualifier:'1.5L 88 kW'},parseSearch('ام جي ٥ موتور ١٥٠٠ تيربو',family)));
assert.equal(parseSearch('MG5 2022',family).engineHint,null);
console.log('PASS displacement, aspiration and model year isolation');

{
const family=['U70','U70 Pro','U70 Pro Plus','U70P Plus','U70 Plus','U75','U75 Plus','VX7'].map(model=>({brand:'VGV',model}));
for(const [name,expected] of [['U70 Pro+','u70 pro plus'],['U70P+','u70p plus'],['يو ٧٠ برو +','u70 pro plus'],['٧٠ برو','u70 pro'],['U75+','u75 plus'],['في اكس ٧','vx7']]){
  const intent=parseSearch('فلتر زيت في جي في '+name+' ٢٠٢٥',family);
  assert.equal(intent.model,expected,name);
  assert.equal(intent.unresolvedVehicle,false,name);
}
const power=parseSearch('VGV U75 Plus 2025 165 kW vs VGV VX7 2023',family);
assert.equal(power.powerKw,165);
assert.equal(power.compareWith?.powerKw,null);
assert.equal(scopeMatches({...family[6],production_from:'2021-06',qualifier:'2.0 GDI 146 kW'},power),false);
assert.equal(scopeMatches({...family[6],production_from:'2021-06',qualifier:'2.0T GDI 165 kW'},power),true);
const pad=parseSearch('تيل امامى داخلى يمين VGV U75 Plus',family);
assert.equal(scopeMatches({...family[6],position:'front inner right'},pad),true);
assert.equal(scopeMatches({...family[6],position:'rear inner right'},pad),false);
assert.equal(scopeMatches({...family[6],position:'front outer right'},pad),false);
console.log('PASS VGV suffixes, independent power ratings and axle positions');
const moreVehicles=[...family,...names,{brand:'VGV',model:'TX7'},{brand:'Dodge',model:'Lancer'},{brand:'Mitsubishi',model:'Lancer'},{brand:'Hyundai',model:'Elantra'}];
for(const name of ['Lancer Shark','لانسر شارك','Lancer X','لانسر اكس']){
 const intent=parseSearch(name+' 2009 oil filter',moreVehicles);
 assert.equal(intent.generation,'CY');
 assert.ok(scopeMatches({brand:'Mitsubishi',model:'Lancer',generation:'CY',production_from:'2007-08'},intent));
 assert.ok(!scopeMatches({brand:'Mitsubishi',model:'Lancer',generation:'IX (CS)',production_from:'2003-09'},intent));
}
assert.equal(parseSearch('في جي في تي اكس ٧',moreVehicles).model,'tx7');
assert.ok(parseSearch('Lancer oil filter',moreVehicles).unresolvedVehicle);
assert.ok(parseSearch('Dodge Lancer Shark oil filter',moreVehicles).unresolvedVehicle);
assert.equal(parseSearch('Elantra HD oil filter',moreVehicles).generation,'HD');
assert.equal(parseSearch('حامل علبة البيئة في جي في ٧٥ بلس',moreVehicles).category,'catalyst_bracket');
console.log('PASS generation-specific comparisons, TX7 and catalyst categories');
const service=q=>serviceSpecs(parseSearch(q,moreVehicles));
assert.deepEqual(service('VGV U70 Pro headlight bulb vs VGV U75 Plus').map(x=>x.value),['H7 · 55 W','LED']);
assert.deepEqual(service('VGV U70 Pro front indicator bulb vs VGV U75 Plus').map(x=>x.value),['PY21W · 21 W','LED · 7 W']);
for(const [term,value] of [
 ['rear fog light bulb','LED · 3 W'],['لمبة المارشدير','LED · 3 W'],
 ['لمبة النمر','LED · 0.6 W'],['rear indicator','LED · 3 W'],['third brake light','LED · 2.4 W']
]){
 assert.deepEqual(service('VGV U70 Pro 2024 '+term).map(x=>x.value),[value],term);
 assert.deepEqual(service('VGV U70 Pro Plus 2024 '+term),[]);
}
assert.equal(service('بطارية الريموت في جي في يو ٧٠ برو')[0]?.value,'CR2032 · 3 V');
assert.deepEqual(service('VGV U70 Pro 2024 fog light bulb vs VGV U75 Plus 2025').map(e=>e.value),['H7 · 55 W','H11 · 55 W']);
assert.match(service('مقاس كاوتش في جي في ٧٠ بلس ٢٠٢٥')[0].value,/DCT · 235\/50 R19/);
assert.match(service('VGV U75 Plus 2024 gearbox')[0].value,/8AT/);
assert.match(service('VGV VX7 2022 tire pressure sensor')[0].value,/433 MHz/);
for(const q of ['VGV VX7 2026 tpms','VGV U70 Pro Plus 2024 tire size','VGV U70P Plus battery','VGV U75 Plus 2020','VGV U70 Pro 115 kW tire size','VGV U75 Plus 2025 battery','VGV U75 Plus 2025 transmission fluid','VGV U70 Pro 2025 vs MG One 2022 key fob battery']){
 assert.deepEqual(service(q),[],q);
}
assert.equal(parseSearch('فلتر زيت في جي في ٧٠ برو ٢٠٢٥ زي لانسر شارك ٢٠١٤',moreVehicles).compareWith?.generation,'CY');
assert.equal(parseSearch('فلتر التكييف بتاع الفي جي في يو ٧٥ بلس بيركب على ايه',moreVehicles).model,'u75 plus');
console.log('PASS service specifications, trim limits, diagnostic dates and informal questions');
}

const {catalogYears}=await import('../src/lib/search/release-search.ts');
const badge={brand:'VGV',model:'U70 Pro'};
const periods=[{...badge,windows:[
 ['same','2022-05','2023-01'],['same','2022-09','2023-08'],['other','2025',null],
 ['bad','2022','2021'],['invalid','unknown',null]
]}, {brand:'VGV',model:'U70 Pro Plus',windows:[['wrong','2024',null]]}];
assert.deepEqual(catalogYears(periods,badge,2026),[
 {year:2026,products:1},{year:2025,products:1},{year:2023,products:1},{year:2022,products:1}
]);
assert.deepEqual(catalogYears(periods,{brand:'VGV',model:'U70'},2026),[]);
console.log('PASS product counts exclude overlapping engines, year gaps and other trims');
for(const input of ['OEM Hyundai 26300-35504','رقم المصنع هيونداي 26300-35504']){
 const requested=parseSearch(input,names);
 assert.equal(requested.oeIssuer,'HYUNDAI');
 assert.equal(requested.exactNumber,'2630035504');
 assert.equal(requested.brand,null);
}
assert.equal(parseSearch('OEM VAG 06J 115 403 C',names).exactNumber,'06J115403C');
assert.equal(parseSearch('OEM HYUNDAI (CN) 26300-35504',names).oeIssuer,'HYUNDAI (CN)');
assert.equal(parseSearch('OEM HYUNDAI/KIA 26300-35504',names).oeIssuer,'HYUNDAI/KIA');
assert.equal(query('VGV 26300-35504').exactNumber,'2630035504');
assert.equal(query('VGV 26300-35504').unresolvedVehicle,false);
assert.equal(query('VGV U75 Plus 2025').oeIssuer,undefined);
console.log('PASS issuer-qualified numbers and scoped VGV lookups');

import {attachDimensions,engineRecords,supplierReferences,technicalNames} from '../src/lib/search/technical.ts';
const vgvQuery=q=>parseSearch(q,[...technicalNames,...['U70','U70 Pro','U75','U75 Plus','VX7','U70 Pro Plus'].map(model=>({brand:'VGV',model}))]);
const leads=q=>supplierReferences(vgvQuery(q)).map(r=>r.mpn);
assert.deepEqual(leads('مقاس فلتر الهوا في جي في يو ٧٠ برو ٢٠٢٥'),['20008334']);
assert.deepEqual(leads('VGV U70 air filter vs BAIC Ruixiang X5'),['ZA-7900U']);
assert.deepEqual(leads('VGV U70 Pro air filter vs BAIC Yinxiang X5'),['20008334']);
assert.deepEqual(leads('VGV U70 Pro air filter vs BAIC Ruixiang X5'),[]);
assert.deepEqual(leads('VGV U70 Pro Plus air filter'),[]);
assert.deepEqual(leads('VGV U75 Plus 2020 air filter'),[]);
assert.deepEqual(leads('VGV U75 Plus 1.5T air filter'),[]);
assert.deepEqual(leads('VGV U70 Pro 105kw cabin filter'),[]);
assert.deepEqual(leads('OEM WEICHAI 23887773'),[]);
assert.deepEqual(leads('ZA-7900U'),['ZA-7900U']);
assert.deepEqual(leads('20008334'),['20008334']);
assert.deepEqual(leads('VGV U75 Plus 2025 fuel filter'),[]);
assert.deepEqual(engineRecords(vgvQuery('VGV U75 Plus 2024 138kw engine')),[]);
assert.deepEqual(engineRecords(vgvQuery('VGV U75 Plus 2025 138kw engine')).map(r=>r.code),['JL473ZQ7']);
assert.deepEqual(engineRecords(vgvQuery('موتور في جي في يو ٧٠ برو')).map(r=>r.kw),[115,105]);
assert.ok(engineRecords(vgvQuery('VGV U75 Plus engine 2.0')).every(r=>r.cc===1967));
assert.equal(engineRecords(vgvQuery('VGV U75 Plus engine 2.0')).length,2);
assert.equal(vgvQuery('VGV U75 Plus engine air filter').category,'air_filter');
const cabin={id:'wix:wp10452',manufacturer:'WIX',category:'cabin_filter',mpn:'WP10452',status:'published'};
const samples=[cabin,{...cabin,manufacturer:'Other'},{...cabin,category:'air_filter'},{...cabin,status:'research'}];
attachDimensions(samples);
assert.deepEqual(cabin.measurement.mm,[185,199,20]);
assert.ok(samples.slice(1).every(h=>!h.measurement));
console.log('PASS dimensions, supplier boundaries, engine revisions and independent model names');

const regionalEngine=q=>engineRecords(parseSearch(q,['U70 Pro Plus','U70 Plus','Bolden S9','Bolden S6'].map(model=>({brand:'VGV',model}))));
assert.deepEqual(regionalEngine('VGV U70 Pro Plus 2025 engine').map(r=>[r.market,r.code,r.kw]),[['EG','',null]]);
assert.deepEqual(regionalEngine('VGV Bolden S9 engine 140 kW'),[]);
assert.deepEqual(regionalEngine('VGV Bolden S6 engine').map(r=>r.code),['WP2HQ190E61']);
assert.deepEqual(regionalEngine('VGV U70 Plus 2026 engine').map(r=>r.market),['RU']);

assert.equal(vgvQuery('VGV U70 Pro 1499 cc oil filter').engineHint,'1.5');
assert.equal(vgvQuery('VGV U70 Pro موتور 1499 cc oil filter').engineHint,'1.5');
assert.equal(vgvQuery('VGV U75 Plus 1967 cc turbo oil filter').engineHint,'2.0t');
assert.equal(vgvQuery('VGV U70 Pro 2024 oil filter').year,2024);
assert.equal(vgvQuery('VGV U70 Pro 2024 oil filter').engineHint,null);
const boldenSpec=serviceSpecs(parseSearch('VGV Bolden Off-Road 2025 tyre',[{brand:'VGV',model:'Bolden Off-Road'}]));
assert.equal(boldenSpec[0]?.model,'Bolden Off-Road');
const boldenS6Spec=serviceSpecs(parseSearch('VGV Bolden S6 2025 gearbox',[{brand:'VGV',model:'Bolden S6'}]));
assert.equal(boldenS6Spec[0]?.model,'Bolden S6');
console.log('PASS exact-cc displacement parsing and Bolden service spec labels');
