import assert from 'node:assert/strict';
import { parseSearch } from '../src/lib/search/intent.ts';
import {
  familyVehicleNames,
  getFamily,
  getFamilyOwnerReports,
  getFamilyPartById,
  getPartCategoryPhoto,
  listFamilies,
  searchFamilies,
  searchOwnerReports,
} from '../src/lib/search/families/index.ts';

const ALLOWED_TIERS = new Set([
  'manufacturer_catalog',
  'shared_oe_cross_ref',
  'vgv_regional_oem',
  'manual_spec',
]);

const BANNED_HOSTS = [
  'aliexpress', 'taobao', '1688.com', 'ozon.', 'wildberries', 'joom.',
  'lazada', 'shopee', 'tokopedia', 'ebay.', 'avito.', 'drom.ru', 'farpost.',
  'bibinet.', 'yandex.', 'megamarket.', 'drive2.', 'scribd.', 'chinamobil.',
  'mercadolibre', 'vertexaisearch.cloud.google.com',
];

const families = listFamilies();
assert.ok(families.some(f => f.slug === 'vgv'), 'VGV family registered');

const vgv = getFamily('vgv');
assert.ok(vgv, 'VGV family loads');
assert.equal(vgv.models.length, 12, 'All 12 Sinotruk VGV models present');
assert.ok(vgv.parts.length >= 60, 'At least 60 audited VGV part groups');
assert.ok(vgv.family.stats.replacements >= 200, 'At least 200 verified aftermarket/OEM replacements');
assert.ok(vgv.family.stats.uniqueDonors >= 450, 'At least 450 verified cross-brand donor cars');
assert.ok((vgv.family.stats.donorsByRegion.European ?? 0) >= 40, 'European donors populated');
assert.ok((vgv.family.stats.donorsByRegion.American ?? 0) >= 4, 'American donors populated');
assert.ok((vgv.family.stats.donorsByRegion.Japanese_Korean ?? 0) >= 200, 'Japanese/Korean donors populated');
assert.ok((vgv.family.stats.donorsByRegion.Chinese ?? 0) >= 200, 'Chinese donors populated');

// ZERO duplicated car photos across VGV models
const seenModelPhotos = new Set();
for (const m of vgv.models) {
  if (m.photo) {
    assert.ok(!seenModelPhotos.has(m.photo.src), `Duplicate car photo ${m.photo.src} on ${m.slug}`);
    seenModelPhotos.add(m.photo.src);
  }
}

// ZERO-TOLERANCE DATA ACCURACY AUDIT: every part, replacement, donor, and URL
for (const p of vgv.parts) {
  assert.ok(getPartCategoryPhoto(p.photoCategory), `Missing photo for ${p.id} (${p.photoCategory})`);
  assert.ok(p.replacements.length > 0, `Empty part with 0 verified replacements: ${p.id}`);
  assert.ok(ALLOWED_TIERS.has(p.bestTier), `Unverified bestTier ${p.bestTier} on ${p.id}`);

  for (const r of p.replacements) {
    assert.ok(ALLOWED_TIERS.has(r.tier), `Unverified replacement tier ${r.tier} on ${p.id} (${r.brand} ${r.mpn})`);
    for (const bad of BANNED_HOSTS) {
      assert.ok(!r.sourceUrl.toLowerCase().includes(bad), `Banned host ${bad} on ${p.id}: ${r.sourceUrl}`);
    }
    // Safety-sensitive brake pads/discs must ONLY contain verified VGV OEM or manual specs
    if (p.category === 'brake_pad' || p.category === 'brake_disc') {
      assert.equal(r.tier, 'vgv_regional_oem', `Unverified brake aftermarket guess on ${p.id}: ${r.brand} ${r.mpn}`);
    }
  }

  for (const d of p.donors) {
    assert.ok(ALLOWED_TIERS.has(d.tier), `Unverified donor tier ${d.tier} on ${p.id}`);
    for (const bad of BANNED_HOSTS) {
      assert.ok(!d.sourceUrl.toLowerCase().includes(bad), `Banned donor host ${bad} on ${p.id}: ${d.sourceUrl}`);
    }
    const openP = (d.model.match(/\(/g) || []).length;
    const closeP = (d.model.match(/\)/g) || []).length;
    assert.equal(openP, closeP, `Unbalanced parens in donor model: ${d.brand} ${d.model}`);
    assert.ok(!/\bmodels\b|\bmultiple\b|\bselect\b|\blegacy\b/i.test(`${d.brand} ${d.model}`), `Generic donor label: ${d.brand} ${d.model}`);
  }
}

// STRICT MODEL ISOLATION & REGRESSION GUARDS (bugs caught in forensic audit must NEVER return!)
const u70Air = vgv.parts.find(p => p.id === 'vgv:filters-air-filter-u70-20008334');
assert.ok(u70Air && !u70Air.vgvModels.includes('u75-plus'), 'U75 Plus must NOT be listed on U70 air filter 20008334');

const u75Cabin = vgv.parts.find(p => p.id === 'vgv:filters-cabin-filter-u75-cuk20057');
assert.ok(u75Cabin && !u75Cabin.vgvModels.includes('u70-pro'), 'U70 Pro must NOT be listed on U75 cabin filter CUK 20 057');
assert.ok(!u75Cabin.replacements.some(r => /CU 20 057|LA 1134|LAK 1134/i.test(r.mpn)), 'False CU 20 057 / LA 1134 must stay removed');

const u70FrontPads = vgv.parts.find(p => p.id === 'vgv:brakes-brake-pad-u70-front');
assert.ok(u70FrontPads && !u70FrontPads.oemNumbers.some(o => /1001607|10015991/.test(o)), 'U75 Plus brake pads must NOT contaminate U70 front pads');

const txPlugs = vgv.parts.find(p => p.id === 'vgv:filters-drain-plug-transmission');
assert.ok(txPlugs && !txPlugs.oemNumbers.includes('80300526'), 'Engine oil drain plug 80300526 must NOT contaminate transmission plugs');

for (const p of vgv.parts) {
  if (p.engineCodes.length === 1 && p.engineCodes[0] === 'JL473ZQ7') {
    assert.ok(!p.vgvModels.includes('u70-pro') && !p.vgvModels.includes('u70-pro-plus'), `JL473ZQ7 part ${p.id} must NOT include U70 Pro / U70 Pro Plus (TLE4G15D)`);
  }
}

const names = [...familyVehicleNames(), { brand: 'Audi', model: 'Q5' }, { brand: 'Hyundai', model: 'Elantra' }, { brand: 'Volkswagen', model: 'Tiguan' }];
const run = q => searchFamilies(parseSearch(q, names), q);

// 1) Model + part queries (Arabic & English)
const u75Oil = run('VGV U75 Plus oil filter');
assert.ok(u75Oil.some(p => p.replacements.some(r => r.mpn === 'W 719/45')), 'U75 Plus oil filter includes MANN W 719/45');
assert.ok(u75Oil.some(p => p.donors.some(d => d.region === 'European' && /Audi|Volkswagen/i.test(d.brand))), 'U75 Plus oil filter includes European VAG donors');

const u70OilAr = run('فلتر زيت في جي في يو ٧٠ برو ٢٠٢٤');
assert.ok(u70OilAr.some(p => p.oemNumbers.includes('80300540')), 'Arabic U70 Pro oil filter resolves 80300540');
assert.ok(u70OilAr.some(p => p.donors.some(d => d.region === 'Japanese_Korean' && /Hyundai|Mitsubishi/i.test(d.brand))), 'U70 Pro oil filter includes Hyundai/Mitsubishi donors');

// 2) Bolden diesel coverage + verified Sakura/JS Asakashi/Sure Filter + earliest-year enforcement
const boldenFuel = run('VGV Bolden S6 2025 fuel filter');
assert.ok(boldenFuel.some(p => p.oemNumbers.includes('1010834170')), 'Bolden S6 diesel fuel filter includes 1010834170');
assert.ok(boldenFuel.some(p => p.replacements.some(r => r.mpn === 'EF-381040')), 'Bolden S6 diesel fuel filter includes verified Sakura EF-381040');
assert.equal(run('VGV Bolden S6 2020 fuel filter').length, 0, 'Bolden rejects pre-2024 years');

// 3) Exact OEM & aftermarket MPN lookups
const byOem = run('20011970KIT');
assert.ok(byOem.some(p => p.category === 'brake_pad' && p.safetySensitive), 'Exact OEM 20011970KIT returns safety-flagged brake pad');

const byMpn = run('W 719/45');
assert.ok(byMpn.some(p => p.category === 'oil_filter'), 'Exact MPN W 719/45 returns U75 Plus / VX7 oil filter');

// 4) Cross-brand comparison queries
const cmpVag = run('VGV U75 Plus vs Audi Q5');
assert.ok(cmpVag.length > 0 && cmpVag.every(p => p.donors.some(d => /Audi/i.test(d.brand))), 'VGV U75 Plus vs Audi Q5 isolates shared European Audi parts');

// 5) Unresolved vehicle safety guard & carless part query guard (Layer 2)
assert.equal(run('تيل فرامل VGV').length, 0, 'Unresolved VGV brake query stays empty until model is chosen');
for (const carless of ['فلتر بنزين', 'فلتر زيت', 'fuel filter', 'oil filter', 'تيل فرامل', 'بوجيهات']) {
  const parsed = parseSearch(carless, names);
  assert.equal(parsed.mode, 'part', `Carless part query "${carless}" parses as part mode`);
  assert.ok(parsed.category && !parsed.brand && !parsed.model && !parsed.hasUnknownTerms, `Carless part query "${carless}" triggers Layer 2 brand/model picker`);
  assert.equal(searchFamilies(parsed, carless).length, 0, `Carless part query "${carless}" NEVER dumps system-wide parts`);
}
const bareFilter = parseSearch('فلتر', names);
assert.equal(bareFilter.chooseFilter, true, 'Bare "فلتر" triggers Layer 1 filter picker');
assert.equal(searchFamilies(bareFilter, 'فلتر').length, 0, 'Bare "فلتر" returns zero system-wide parts');

// 6) Bidirectional cross-brand lookup: non-VGV car queries also find verified shared parts
const audiOil = run('Audi Q5 oil filter');
assert.ok(audiOil.some(p => p.replacements.some(r => r.mpn === 'W 719/45')), 'Audi Q5 oil filter finds shared W 719/45 replacement');

// 7) Direct ID lookup
const direct = getFamilyPartById(u75Oil[0].id);
assert.ok(direct && direct.part.id === u75Oil[0].id, 'Direct getFamilyPartById lookup works');

// 8) Egypt VGV Owner Reports layer (PII-free, separate from official catalog, covers shocks/turbo/brakes/coils/etc.)
const ownerList = getFamilyOwnerReports('vgv');
assert.ok(ownerList.length >= 20, 'At least 20 Egypt VGV owner report groups loaded');
for (const rep of ownerList) {
  assert.ok(getPartCategoryPhoto(rep.photoCategory), `Missing photo for owner report ${rep.id}`);
  assert.ok(rep.alternatives.length > 0, `Empty alternatives in ${rep.id}`);
  const blob = JSON.stringify(rep);
  assert.ok(!/\+20\d|01[0125]\d{8}|@/.test(blob), `Potential PII leak in ${rep.id}`);
}
const runOwner = q => searchOwnerReports(parseSearch(q, names), q);
assert.ok(runOwner('مساعدين VGV U70 Pro').some(r => r.category === 'shock_absorber'), 'مساعدين VGV U70 Pro returns Egypt owner shock report');
assert.ok(runOwner('تربو VGV U70 Pro').some(r => r.category === 'turbocharger'), 'تربو VGV U70 Pro returns Egypt owner turbo report');
const turboOfficial = run('تربو VGV U70 Pro');
assert.ok(turboOfficial.length >= 1 && turboOfficial.every(p => p.category === 'turbocharger'), 'تربو VGV U70 Pro must ONLY return turbocharger (never unrelated drive belts)');
assert.ok(turboOfficial.some(p => p.oemNumbers.includes('80300556')), 'تربو VGV U70 Pro resolves official VGV factory turbocharger 80300556');
assert.ok(runOwner('طنابير VGV U70 Pro').some(r => r.category === 'brake_disc'), 'طنابير VGV U70 Pro returns Tucson 2017 disc report');
assert.ok(runOwner('موبينة VGV U70 Pro').some(r => r.category === 'ignition_coil'), 'موبينة VGV U70 Pro returns Zotye/Lancer coil report');
assert.ok(runOwner('كبالن VGV U70 Pro').some(r => r.category === 'cv_joint'), 'كبالن VGV U70 Pro returns CV joint spline report');
assert.ok(runOwner('بطارية VGV U70 Pro').some(r => r.category === 'battery'), 'بطارية VGV U70 Pro returns 70Ah Egypt battery report');
for (const carlessPart of ['تربو', 'تيربو', 'مساعدين', 'موبينة', 'كبالن', 'اسكاترا', 'جلب مقصات']) {
  const parsed = parseSearch(carlessPart, names);
  assert.equal(parsed.mode, 'part', `Carless Arabic part "${carlessPart}" parses as part mode`);
  assert.ok(parsed.category && !parsed.brand && !parsed.model && !parsed.hasUnknownTerms, `"${carlessPart}" triggers Layer 2 car picker`);
  assert.equal(searchOwnerReports(parsed, carlessPart).length, 0, `"${carlessPart}" waits for car selection`);
}

console.log('PASS 100%-Verified VGV Family Database, Egypt Owner Reports layer, zero-PII & zero-marketplace audit');
