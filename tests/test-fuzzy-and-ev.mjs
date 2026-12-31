import assert from 'node:assert/strict';
import { CATEGORY, knownBrands, knownModels, norm, parseSearch } from '../src/lib/search/intent.ts';
import { detectPlainSymptom, extractIsoVin, fuzzyCorrectQuery } from '../src/lib/search/fuzzy.ts';
import { diagnoseSymptom } from '../src/lib/search/diagnostics.ts';
import { evVehicleNames, getEvCatalog, searchEvGuide } from '../src/lib/search/ev/index.ts';

// Build lexicon identically to smart-search.ts
const lexicon = new Set();
for (const [alias] of knownBrands) for (const w of alias.split(' ')) if (w.length >= 3) lexicon.add(w);
for (const [alias] of knownModels) for (const w of alias.split(' ')) if (w.length >= 3) lexicon.add(w);
for (const cat of Object.values(CATEGORY)) {
  for (const a of [cat.label, ...cat.aliases]) for (const w of norm(a).split(' ')) if (w.length >= 3) lexicon.add(w);
}
for (const w of ['فلتر', 'فلاتر', 'filter', 'تيل', 'فرامل', 'بوجيهات', 'مساعدين', 'طنابير', 'موبينة', 'تربو', 'كابل', 'شحن', 'ادابتور', 'شاحن', 'كهرباء', 'هايبرد']) {
  lexicon.add(norm(w));
}

const sampleVehicles = [
  ...evVehicleNames(),
  { brand: 'Hyundai', model: 'Elantra' },
  { brand: 'Toyota', model: 'Corolla' },
  { brand: 'Jetour', model: 'Dashing' },
  { brand: 'VGV', model: 'U70 Pro' },
  { brand: 'MG', model: 'MG5' },
  { brand: 'MG', model: 'RX5 Plus' },
];

// 1. Typo tolerance: extra letter, missing letter, swapped letter, Egyptian phonetic spelling
const typoCases = [
  ['فلتل زيت هيونداى الينترا', 'Hyundai', 'elantra', 'oil_filter'],
  ['فلتر زين تويوتاا كوروللا', 'Toyota', 'corolla', 'oil_filter'],
  ['air fliter Jetour Dashingg', 'Jetour', 'dashing', 'air_filter'],
  ['Hyndai Elntra oil filter', 'Hyundai', 'elantra', 'oil_filter'],
  ['Toyta Corola air filter', 'Toyota', 'corolla', 'air_filter'],
  ['بوجبهات في جي في يو 70 برو', 'VGV', 'u70 pro', 'spark_plug'],
  ['مساعيدين VGV U70 Pro', 'VGV', 'u70 pro', 'shock_absorber'],
  ['تيل فراملل VGV U70 Pro', 'VGV', 'u70 pro', 'brake_pad'],
  ['felter zet hyundai elantra', 'Hyundai', 'elantra', 'oil_filter'],
  ['felter takyeef toyota corolla', 'Toyota', 'corolla', 'cabin_filter'],
  ['faramel toyota corolla', 'Toyota', 'corolla', 'brake_pad'],
];

for (const [raw, expBrand, expModel, expCat] of typoCases) {
  const { corrected, changed } = fuzzyCorrectQuery(raw, lexicon);
  assert.equal(changed, true, `Expected typo correction for "${raw}"`);
  const parsed = parseSearch(corrected, sampleVehicles);
  assert.equal(parsed.brand, expBrand, `Brand mismatch for "${raw}" -> "${corrected}"`);
  assert.equal(parsed.model, expModel, `Model mismatch for "${raw}" -> "${corrected}"`);
  assert.equal(parsed.category, expCat, `Category mismatch for "${raw}" -> "${corrected}"`);
}
console.log('PASS typo-tolerant query recovery across Arabic & English extra/missing/swapped letters');

// 2. Safety boundaries: NEVER alter digits, model numbers, or protected trim tokens
for (const safe of ['MG RX5', 'VGV U75', '26300-35504', 'Omoda E5', 'Dodge Lancer Shark']) {
  const { corrected } = fuzzyCorrectQuery(safe, lexicon);
  assert.equal(corrected, norm(safe), `Safety token altered unexpectedly: "${safe}" -> "${corrected}"`);
}
console.log('PASS protected safety boundaries (digits, OEM numbers, and trim distinctions never altered)');

// 3. Plain-language non-technical symptom detection
assert.equal(detectPlainSymptom('الفرامل بتصفر لما أدوس')?.category, 'brake_pad');
assert.equal(detectPlainSymptom('التكييف مش بيسقع وريحته وحشة')?.category, 'cabin_filter');
assert.equal(detectPlainSymptom('العربية مش بتدور البطارية نامت')?.category, 'battery');
assert.equal(detectPlainSymptom('خبط في المطبات')?.category, 'shock_absorber');
assert.equal(detectPlainSymptom('تنتيش وتقطيع في السحب')?.category, 'spark_plug');
assert.equal(detectPlainSymptom('عايز شاحن منزلي للعربية الكهرباء')?.category, 'ev_home_charger');
assert.equal(detectPlainSymptom('أدابتور شحن سريع CCS2 to GBT')?.category, 'ev_dc_adapter');
assert.equal(detectPlainSymptom('فلتر تبريد بطارية الهايبرد')?.category, 'hv_battery_filter');
assert.equal(detectPlainSymptom('صوت ونة في العجل')?.category, 'wheel_bearing');
assert.equal(detectPlainSymptom('المساحات بتخطط')?.category, 'wiper');
assert.equal(extractIsoVin('JTDBU4EE9A9123456'), 'JTDBU4EE9A9123456');
assert.equal(extractIsoVin('26300-35504'), null);
assert.equal(extractIsoVin('1EA 819 669'), null);
console.log('PASS plain-language everyday symptom detection & ISO 3779 VIN auto-detection');

// 3b. Smart Diagnostic Symptom Layer (explains WHY + likely causes for everyday Arabic & English problems)
const khash = diagnoseSymptom('في صوت خشخشة فالعربية');
assert.ok(khash && khash.id === 'rattling_scraping', 'Expected rattling_scraping diagnosis for في صوت خشخشة فالعربية');
assert.ok(khash.causes.length >= 3, 'Expected multiple actionable causes for rattling/scraping noise');
assert.ok(khash.causes.some(c => c.category === 'brake_pad'), 'Expected brake_pad among causes');
assert.ok(khash.causes.some(c => c.category === 'wheel_bearing'), 'Expected wheel_bearing among causes');

assert.equal(diagnoseSymptom('صوت طقطقة مع اللفة')?.id, 'clicking_turning');
assert.equal(diagnoseSymptom('العربية بتسخن في الزحمة')?.id, 'overheating');
assert.equal(diagnoseSymptom('العربية بتنتش وسحبها ضعيف')?.id, 'misfire_hesitation');
assert.equal(diagnoseSymptom('رجة مع الفرامل')?.id, 'brake_vibration');
assert.equal(diagnoseSymptom('الفتيس بيهبد')?.id, 'transmission_shift');
assert.equal(diagnoseSymptom('في صوت خشخشة في VGV U70 Pro')?.id, 'rattling_scraping');
assert.equal(diagnoseSymptom('فلتر زيت VGV U70 Pro'), null, 'Direct part search must NOT trigger symptom diagnostic');
console.log('PASS Smart Diagnostic Symptom Layer (في صوت خشخشة فالعربية & 17+ Egyptian fault patterns)');

// 4. Egypt EV, PHEV & Hybrid database (OpenEV Data v1.24.0 + Verified EV/PHEV OEM catalogs)
const evCatalog = getEvCatalog();
assert.ok(evCatalog.models.length >= 48, `Expected >= 48 Egypt EV/PHEV/Hybrid models, got ${evCatalog.models.length}`);
assert.ok(evCatalog.items.length >= 38, `Expected >= 38 EV/PHEV adapters/batteries/filters/fluids, got ${evCatalog.items.length}`);
assert.equal(evCatalog.metadata.license, 'CDLA-Permissive-2.0');

// VW ID.4 should surface EV profile + CCS2->GB/T DC adapter + 12V EFB aux battery + G 052 527 A2 gear oil + MEB cabin filter
const id4Intent = parseSearch('VW ID.4', sampleVehicles);
const id4Matches = searchEvGuide('VW ID.4', id4Intent);
assert.ok(id4Matches.some(m => m.id === 'ev-vehicle:vw-id4'));
assert.ok(id4Matches.some(m => m.id === 'ev:dc-adapter-ccs2-gbt'));
assert.ok(id4Matches.some(m => m.id === 'ev:aux-12v-meb-vw-id'));
assert.ok(id4Matches.some(m => m.id === 'ev:gear-oil-vw-meb-g052527'));
assert.ok(id4Matches.some(m => m.id === 'meb-cabin'));

// BYD Atto 3 cabin filter shares CUK 20 060 with BYD Dolphin
const attoCabinIntent = parseSearch('فلتر تكييف BYD Atto 3', sampleVehicles);
const attoCabin = searchEvGuide('فلتر تكييف BYD Atto 3', attoCabinIntent);
assert.ok(attoCabin.some(m => m.id === 'byd-atto-dolphin-cabin'));
assert.ok(attoCabin.find(m => m.id === 'byd-atto-dolphin-cabin').compatibleCars.some(c => c.model.includes('Dolphin')));

// Withhold the unverified BYD oil-filter cross-reference.
const qinIntent = parseSearch('BYD Qin Plus DM-i', sampleVehicles);
const qinMatches = searchEvGuide('BYD Qin Plus DM-i', qinIntent);
assert.ok(qinMatches.some(m => m.id === 'ev-vehicle:byd-qin-plus-dmi'));
assert.ok(!qinMatches.some(m => m.id === 'phev:byd-dmi-oil-filter'));
assert.ok(!evCatalog.items.some(x => x.compatibleModels.includes('toyota-corolla-hybrid') && JSON.stringify(x).includes('1EA 698 151')));
assert.ok(qinMatches.some(m => m.id === 'byd-qin-destroyer-cabin'));
assert.ok(qinMatches.some(m => m.id === 'ev:v2l-discharge-adapter'));

// Tesla Model 3 battery query surfaces 12V 51R AGM vs 16V Li-Ion distinction
const teslaBatIntent = parseSearch('بطارية تسلا موديل 3', sampleVehicles);
const teslaBat = searchEvGuide('بطارية تسلا موديل 3', teslaBatIntent);
assert.ok(teslaBat.some(m => m.id === 'ev:aux-battery-tesla-12v-vs-16v'));

// Hyundai IONIQ 5 / Kia EV6 coolant query surfaces BSC-2 low-conductivity blue coolant
const ioniqCoolIntent = parseSearch('مياه تبريد هيونداي ايونيك 5', sampleVehicles);
const ioniqCool = searchEvGuide('مياه تبريد هيونداي ايونيك 5', ioniqCoolIntent);
assert.ok(ioniqCool.some(m => m.id === 'ev:coolant-bsc2-egmp'));

// Toyota Corolla Hybrid should surface TNGA cabin filter + G92DH HV battery cooling intake filter
const corollaHybIntent = parseSearch('فلتر بطارية تويوتا كورولا هايبرد', sampleVehicles);
const corollaHyb = searchEvGuide('فلتر بطارية تويوتا كورولا هايبرد', corollaHybIntent);
assert.ok(corollaHyb.some(m => m.id === 'toyota-hv-battery-filter'));

// Mechanic EV & PHEV OEM part-number lookups (directly from main search bar)
for (const [oem, expectedId] of [
  ['1EA 819 669', 'meb-cabin'],
  ['G92DH-02050', 'toyota-hv-battery-filter'],
  ['SA2E-8121211E', 'byd-song-seal-cabin'],
  ['UM022-CH270', 'ev:coolant-bsc2-egmp'],
  ['G 052 527 A2', 'ev:gear-oil-vw-meb-g052527'],
  ['CUK 28 013', 'mercedes-eqa-cabin'],
]) {
  const oemIntent = parseSearch(oem, sampleVehicles);
  assert.ok(oemIntent.exactNumber, `Expected exactNumber for ${oem}`);
  assert.ok(
    searchEvGuide(oem, oemIntent).some(m => m.id === expectedId),
    `Expected OEM ${oem} to match ${expectedId}`,
  );
}

// Regular petrol car queries (even for models that ALSO have a Hybrid/PHEV trim!) must NOT trigger EV matches
for (const petrolQuery of ['فلتر زيت VGV U70 Pro', 'فلتر زيت تويوتا كورولا 2022', 'فلتر زيت هيونداي توسان', 'فلتر زيت MG HS']) {
  const petrolIntent = parseSearch(petrolQuery, sampleVehicles);
  assert.deepEqual(searchEvGuide(petrolQuery, petrolIntent), [], `Petrol query "${petrolQuery}" must stay 100% isolated from EV matches`);
}
console.log('PASS Egypt EV, PHEV & Hybrid database (48 models, 38 catalog items: batteries, adapters, V2L, filters, PHEV oil, coolants) & ICE isolation');
