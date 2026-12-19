import assert from 'node:assert/strict';
import { CATEGORY, knownBrands, knownModels, norm, parseSearch } from '../src/lib/search/intent.ts';
import { detectPlainSymptom, extractIsoVin, fuzzyCorrectQuery } from '../src/lib/search/fuzzy.ts';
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

// 4. Egypt EV & Hybrid database (OpenEV Data v1.24.0 + Verified MANN-FILTER / OEM catalogs)
const evCatalog = getEvCatalog();
assert.ok(evCatalog.models.length >= 30, 'Expected >= 30 Egypt EV/Hybrid models');
assert.ok(evCatalog.items.length >= 14, 'Expected >= 14 EV adapters/cables/filters');
assert.equal(evCatalog.metadata.license, 'CDLA-Permissive-2.0');

// VW ID.4 should surface EV profile + CCS2->GB/T DC adapter + Type2->GB/T AC adapter + Home charger + MEB cabin filter
const id4Intent = parseSearch('VW ID.4', sampleVehicles);
const id4Matches = searchEvGuide('VW ID.4', id4Intent);
assert.ok(id4Matches.some(m => m.id === 'ev-vehicle:vw-id4'));
assert.ok(id4Matches.some(m => m.id === 'ev:dc-adapter-ccs2-gbt'));
assert.ok(id4Matches.some(m => m.id === 'meb-cabin'));

// BYD Atto 3 cabin filter shares CUK 20 060 with BYD Dolphin
const attoCabinIntent = parseSearch('فلتر تكييف BYD Atto 3', sampleVehicles);
const attoCabin = searchEvGuide('فلتر تكييف BYD Atto 3', attoCabinIntent);
assert.ok(attoCabin.some(m => m.id === 'byd-atto-dolphin-cabin'));
assert.ok(attoCabin.find(m => m.id === 'byd-atto-dolphin-cabin').compatibleCars.some(c => c.model.includes('Dolphin')));

// Toyota Corolla Hybrid should surface TNGA cabin filter + G92DH HV battery cooling intake filter
const corollaHybIntent = parseSearch('فلتر بطارية تويوتا كورولا هايبرد', sampleVehicles);
const corollaHyb = searchEvGuide('فلتر بطارية تويوتا كورولا هايبرد', corollaHybIntent);
assert.ok(corollaHyb.some(m => m.id === 'toyota-hv-battery-filter'));

// Mechanic EV OEM part-number lookup (works directly from main search bar)
const mebOemIntent = parseSearch('1EA 819 669', sampleVehicles);
assert.equal(mebOemIntent.exactNumber, '1EA819669');
assert.ok(searchEvGuide('1EA 819 669', mebOemIntent).some(m => m.id === 'meb-cabin'));

const hvOemIntent = parseSearch('G92DH-02050', sampleVehicles);
assert.equal(hvOemIntent.exactNumber, 'G92DH02050');
assert.ok(searchEvGuide('G92DH-02050', hvOemIntent).some(m => m.id === 'toyota-hv-battery-filter'));

// Regular petrol car query must NOT trigger EV matches
const petrolIntent = parseSearch('فلتر زيت VGV U70 Pro', sampleVehicles);
assert.deepEqual(searchEvGuide('فلتر زيت VGV U70 Pro', petrolIntent), []);
console.log('PASS Egypt EV & Hybrid database (OpenEV Data v1.24.0), AC/DC adapters, mechanic EV OEM codes, and ICE isolation');
